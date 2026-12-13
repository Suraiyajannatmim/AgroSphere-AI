"""Password accounts with optional SMTP email or Twilio verification flows."""
import base64
import binascii
import io
import json
import os
import warnings
import re
import secrets
from datetime import timedelta
from typing import Annotated, Literal

import httpx
from cryptography.fernet import Fernet, InvalidToken
from PIL import Image, ImageOps
from fastapi import APIRouter, Depends, HTTPException, Request, Response
from fastapi.responses import HTMLResponse
from pydantic import BaseModel, ConfigDict, Field, SecretStr, field_validator, model_validator
from sqlalchemy import delete, select, update
from sqlalchemy.exc import IntegrityError, SQLAlchemyError
from sqlalchemy.orm import Session

from . import public_demo_enabled
from .db import EmailVerification, SignupIdentity, User, fixture_contact, get_db
from .email_otp import clock, smtp_ready, start_email, consume_email
from .local_signup_inbox import enabled as local_inbox_allowed
from .market_auth import AuthLimiter, _DUMMY_HASH, hash_password, issue_session, limit_auth, normalize_email, verify_password

router = APIRouter(prefix='/api/v1/auth', tags=['authentication'])
send_limit = AuthLimiter(window=600, ip_limit=12, identity_limit=3, by_destination=True)
check_limit = AuthLimiter(window=600, ip_limit=40, identity_limit=10, by_destination=True)
BANGLA_DIGITS = str.maketrans('০১২৩৪৫৬৭৮৯', '0123456789')
VERIFICATION_ID_PATTERN = r'^(?:VE|EM|DM)[a-fA-F0-9]{32}$'
ProfilePhoto = Annotated[SecretStr, Field(min_length=4, max_length=1398104)]


def normalize_national_id(value: SecretStr) -> SecretStr:
    digits = value.get_secret_value().translate(BANGLA_DIGITS)
    if not re.fullmatch(r'(?:[0-9]{10}|[0-9]{13}|[0-9]{17})', digits):
        raise ValueError('Enter exactly 10, 13, or 17 digits for the national ID')
    return SecretStr(digits)


def demo_login_enabled() -> bool:
    default = '1' if public_demo_enabled() or not os.getenv('HOSTING_TIER') else '0'
    return os.getenv('ENABLE_DEMO_LOGIN', default) == '1'


class Contact(BaseModel):
    model_config = ConfigDict(extra='forbid')
    contact: str = Field(min_length=3, max_length=254)

    @field_validator('contact')
    @classmethod
    def normalize(cls, value: str) -> str:
        if '@' in value:
            return normalize_email(value)
        phone = value.translate(BANGLA_DIGITS)
        if not re.fullmatch(r'\+8801[0-9]{9}', phone):
            raise ValueError('Enter a Bangladesh mobile number with exactly 14 characters, including +, such as +8801712345678')
        return phone


class Start(Contact):
    purpose: Literal['login', 'signup']


class ProfileInput(BaseModel):
    model_config = ConfigDict(extra='forbid', hide_input_in_errors=True)
    name: str = Field(min_length=1, max_length=120)
    age: int = Field(ge=1, le=120)
    role: Literal['farmer', 'customer']

    national_id: SecretStr
    address: str = Field(min_length=5, max_length=500)
    gender: Literal['male', 'female', 'skip']
    photo_base64: ProfilePhoto | None = None
    password: SecretStr = Field(min_length=10, max_length=128)
    confirm_password: SecretStr = Field(min_length=10, max_length=128)

    @model_validator(mode='before')
    @classmethod
    def accept_legacy_address(cls, values):
        if isinstance(values, dict):
            values = dict(values)
            permanent = values.pop('permanent_address', None)
            present = values.pop('present_address', None)
            values.pop('ward_number', None)
            if 'address' not in values and (permanent or present):
                values['address'] = permanent or present
        return values

    @field_validator('name', 'address', mode='before')
    @classmethod
    def trim_text(cls, value):
        return value.strip() if isinstance(value, str) else value

    @field_validator('national_id')
    @classmethod
    def format_nid(cls, value: SecretStr) -> SecretStr:
        return normalize_national_id(value)

    @model_validator(mode='after')
    def matching_passwords(self):
        if self.password != self.confirm_password:
            raise ValueError('Passwords must match')
        return self


class PasswordSignup(Contact):
    profile: ProfileInput
    verification_id: str | None = Field(default=None, pattern=VERIFICATION_ID_PATTERN)
    code: str | None = Field(default=None, pattern=r'^[0-9]{4,10}$')


class ContactPassword(Contact):
    password: SecretStr = Field(min_length=1, max_length=1024)


def identity_cipher() -> Fernet:
    try:
        return Fernet(os.environ['SIGNUP_DATA_KEY'].encode('ascii'))
    except (KeyError, ValueError, UnicodeError):
        raise HTTPException(503, 'Private signup storage is not configured on this server') from None


def signup_key_available() -> bool:
    try:
        identity_cipher()
    except HTTPException:
        return False
    return True


def hosted_password_accounts_enabled() -> bool:
    return os.getenv('ENABLE_HOSTED_ACCOUNTS') == '1' and signup_key_available()


def open_identity(encrypted: bytes) -> bytes:
    try:
        return identity_cipher().decrypt(encrypted)
    except InvalidToken:
        raise HTTPException(503, 'Private account data is temporarily unavailable') from None


def passport_photo(value: SecretStr) -> bytes:
    try:
        data = base64.b64decode(value.get_secret_value(), validate=True)
        if len(data) > 1024 * 1024:
            raise ValueError('Photo too large')
        with warnings.catch_warnings():
            warnings.simplefilter('error', Image.DecompressionBombWarning)
            with Image.open(io.BytesIO(data)) as image:
                if image.format not in {'JPEG', 'PNG', 'WEBP'} or getattr(image, 'n_frames', 1) != 1 or image.width * image.height > 8_000_000:
                    raise ValueError('Unsupported photo')
                image.load()
                clean = ImageOps.exif_transpose(image).convert('RGB')
                clean.thumbnail((512, 512))
                # Create a fresh image to discard source EXIF, ICC, and other metadata.
                output = io.BytesIO()
                plain = Image.new('RGB', clean.size)
                plain.paste(clean)
                plain.save(output, 'JPEG', quality=85)
                return output.getvalue()
    except (ValueError, binascii.Error, OSError, SyntaxError, Image.DecompressionBombError, Image.DecompressionBombWarning):
        raise HTTPException(422, 'Use a valid JPG, PNG, or WebP portrait photo up to 1 MB') from None


class Verify(Start):
    verification_id: str = Field(pattern=VERIFICATION_ID_PATTERN)
    code: str = Field(pattern=r'^[0-9]{4,10}$')
    profile: ProfileInput | None = None


def provider_settings():
    service = os.getenv('TWILIO_VERIFY_SERVICE_SID', '').strip()
    key = os.getenv('TWILIO_API_KEY_SID', '').strip()
    secret = os.getenv('TWILIO_API_KEY_SECRET', '').strip()
    if key and secret:
        return service, key, secret
    return (service, os.getenv('TWILIO_ACCOUNT_SID', '').strip(),
            os.getenv('TWILIO_AUTH_TOKEN', '').strip())


def verify_request(endpoint: str, data: dict[str, str]) -> dict:
    service, username, secret = provider_settings()
    if not service or not username or not secret:
        raise HTTPException(503, 'Email and SMS verification is not configured on this server')
    try:
        response = httpx.post(
            f'https://verify.twilio.com/v2/Services/{service}/{endpoint}',
            auth=(username, secret),
            data=data,
            timeout=10,
        )
        if response.status_code == 429:
            raise HTTPException(429, 'Too many code attempts. Please wait and try again.')
        if endpoint == 'VerificationCheck' and response.status_code in (400, 404):
            raise HTTPException(401, 'The code is invalid or expired')
        response.raise_for_status()
        result = response.json()
        if not isinstance(result, dict):
            raise ValueError('Invalid verification provider response')
        return result
    except (httpx.HTTPError, ValueError):
        raise HTTPException(503, 'Could not reach the verification provider. Try again later.') from None


def lookup(db: Session, contact: str) -> User | None:
    column = User.email if '@' in contact else User.phone
    return db.scalar(select(User).where(column == contact))


def otp_account(db: Session, account: User | None) -> bool:
    if not account or not account.is_active or account.role == 'admin':
        return False
    if not account.password_hash:
        return True
    identity = db.get(SignupIdentity, account.id)
    return bool(identity and identity.contact_verified)


def email_provider() -> str:
    return os.getenv('AUTH_EMAIL_PROVIDER', 'smtp').strip().lower()


def local_inbox_ready(request: Request) -> bool:
    return email_provider() == 'local_inbox' and local_inbox_allowed(request) and signup_key_available()


def available_channels(request: Request) -> dict[str, bool]:
    twilio = all(provider_settings())
    provider = email_provider()
    if provider == 'smtp':
        email = smtp_ready()
    elif provider == 'local_inbox':
        email = local_inbox_ready(request)
    else:
        email = provider == 'twilio' and twilio
    return {
        'email': email,
        'sms': provider != 'local_inbox' and twilio and os.getenv('ENABLE_SMS_VERIFICATION', '1') == '1',
    }


def remember_twilio_challenge(db: Session, sid: str, body: Start) -> None:
    now = clock()
    row = db.get(EmailVerification, sid)
    if row is None:
        try:
            db.execute(delete(EmailVerification).where(
                EmailVerification.expires_at < (now - timedelta(days=1)).isoformat()))
            # Twilio owns the code. The local record binds the challenge to our operation.
            db.add(EmailVerification(id=sid, contact=body.contact, purpose=body.purpose, code_digest='',
                                     expires_at=(now + timedelta(minutes=10)).isoformat()))
            db.commit()
            return
        except IntegrityError:
            db.rollback()
            row = db.get(EmailVerification, sid)
        except SQLAlchemyError:
            db.rollback()
            raise HTTPException(503, 'Could not save the verification request. Please request a new code.') from None
    if (not row or row.contact != body.contact or row.purpose != body.purpose
            or row.consumed or row.expires_at <= now.isoformat()):
        raise HTTPException(503, 'Could not start a new verification. Please try again later.')


def register_profile(db: Session, contact: str, profile: ProfileInput, cipher: Fernet, photo: bytes,
                     *, contact_verified: bool) -> dict:
    try:
        account = User(name=profile.name, age=profile.age, role=profile.role, is_demo=fixture_contact(contact),
                       email=contact if '@' in contact else None,
                       phone=contact if '@' not in contact else None,
                       password_hash=hash_password(profile.password.get_secret_value()))
        db.add(account)
        db.flush()
        details = {
            'national_id': profile.national_id.get_secret_value(),
            'address': profile.address,
        }
        db.add(SignupIdentity(user_id=account.id, gender=profile.gender, contact_verified=contact_verified,
                              encrypted_details=cipher.encrypt(json.dumps(details).encode('utf-8')),
                              encrypted_photo=cipher.encrypt(photo) if photo else b''))
        session = issue_session(db, account, contact)
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(409, 'An account already uses this contact') from None
    return session


@router.post('/signup')
def password_signup(body: PasswordSignup, request: Request, response: Response, db: Session = Depends(get_db)):
    response.headers['Cache-Control'] = 'no-store'
    if body.verification_id is not None or body.code is not None:
        if body.verification_id is None or body.code is None:
            raise HTTPException(422, 'Provide both a verification ID and a code')
        return verify(Verify(contact=body.contact, purpose='signup', profile=body.profile,
                             verification_id=body.verification_id, code=body.code), request, response, db)
    limit_auth(request, body.contact)
    cipher = identity_cipher()
    if lookup(db, body.contact):
        raise HTTPException(409, 'An account already uses this contact')
    photo = passport_photo(body.profile.photo_base64) if body.profile.photo_base64 else b''
    return register_profile(db, body.contact, body.profile, cipher, photo, contact_verified=False)


@router.post('/password')
def password_login(body: ContactPassword, request: Request, response: Response, db: Session = Depends(get_db)):
    response.headers['Cache-Control'] = 'no-store'
    limit_auth(request, body.contact)
    account = lookup(db, body.contact)
    valid = verify_password(body.password.get_secret_value(), account.password_hash if account and account.password_hash else _DUMMY_HASH)
    if not valid or not account or not account.password_hash or not account.is_active:
        raise HTTPException(401, 'Invalid contact or password')
    result = issue_session(db, account, body.contact)
    db.commit()
    return result


@router.get('/options')
def auth_options(request: Request, response: Response):
    response.headers['Cache-Control'] = 'no-store'
    password_login = not public_demo_enabled() or hosted_password_accounts_enabled()
    channels = available_channels(request) if password_login else {'email': False, 'sms': False}
    otp = any(channels.values())
    return {'demo': demo_login_enabled(), 'otp': otp, 'signup': password_login and signup_key_available(),
            'password_login': password_login, 'channels': channels,
            'demo_email_inbox': local_inbox_ready(request),
            'default_channel': 'email' if channels['email'] and (email_provider() != 'twilio' or not channels['sms']) else 'phone'}


@router.get('/demo-inbox', response_class=HTMLResponse, include_in_schema=False)
def demo_inbox(request: Request, challenge: str = '', locale: Literal['en', 'bn'] = 'en', db: Session = Depends(get_db)):
    if not local_inbox_ready(request) or not re.fullmatch(r'DM[0-9a-f]{32}', challenge):
        raise HTTPException(404)
    row = db.get(EmailVerification, challenge)
    code = request.app.state.local_signup_inbox.code_for(challenge)
    if (not code or not row or row.purpose != 'signup' or not row.contact.endswith('.test')
            or row.consumed or row.attempts >= 5 or row.expires_at <= clock().isoformat()):
        raise HTTPException(404, 'No active test message. Request another code from signup.')
    title = 'পরীক্ষামূলক ইনবক্স' if locale == 'bn' else 'Local test inbox'
    instruction = ('কোডটি কপি করে অ্যাকাউন্ট খোলার পাতায় ফিরে যান। কোনো বাইরের ইমেইল পাঠানো হয়নি।'
                   if locale == 'bn' else 'Copy the code and return to signup. No external email was sent.')
    return HTMLResponse(
        f'<!doctype html><html lang="{locale}"><head><meta charset="utf-8">'
        '<meta name="viewport" content="width=device-width, initial-scale=1">'
        f'<title>{title}</title><style>'
        'body{margin:10vh auto;padding:1.5rem;max-width:33rem;background:#f5f4eb;color:#192619;'
        'font:1rem/1.6 system-ui}strong{font:700 clamp(2rem,9vw,3rem)/1.4 monospace;letter-spacing:.15em}'
        f'</style></head><body><main><h1>{title}</h1><strong>{code}</strong>'
        f'<p>{instruction}</p></main></body></html>',
        headers={
            'Cache-Control': 'no-store',
            'Content-Security-Policy': "default-src 'none'; style-src 'unsafe-inline'; frame-ancestors 'none'",
            'Referrer-Policy': 'no-referrer',
            'X-Robots-Tag': 'noindex',
        },
    )


def check_local_signup(body: Start) -> None:
    if body.purpose != 'signup' or not body.contact.endswith('.test'):
        raise HTTPException(422, 'For this local signup, use a test email such as farmer@example.test')


@router.post('/otp/start')
def start(body: Start, request: Request, response: Response, db: Session = Depends(get_db)):
    response.headers['Cache-Control'] = 'no-store'
    # An unavailable service must never return a pretend successful send,
    # including the account-enumeration protection path below.
    channel = 'email' if '@' in body.contact else 'sms'
    if not available_channels(request)[channel]:
        raise HTTPException(503, 'This verification method is not available on this server')
    provider = email_provider()
    if channel == 'email' and provider == 'local_inbox':
        check_local_signup(body)
    if body.purpose == 'signup':
        identity_cipher()
    send_limit.check(request.client.host if request.client else 'unknown', body.contact)
    account = lookup(db, body.contact)
    # Use the same response shape for missing or unavailable accounts without sending a paid code.
    if (body.purpose == 'login' and (not otp_account(db, account))
            or body.purpose == 'signup' and account):
        prefix = {'smtp': 'EM', 'local_inbox': 'DM'}.get(provider, 'VE') if channel == 'email' else 'VE'
        return {'verification_id': prefix + secrets.token_hex(16)}
    if channel == 'email' and provider in {'smtp', 'local_inbox'}:
        local_delivery = request.app.state.local_signup_inbox.deliver if provider == 'local_inbox' else None
        return {'verification_id': start_email(db, body.contact, body.purpose, local_delivery)}
    started = verify_request('Verifications', {'To': body.contact, 'Channel': channel})
    sid = started.get('sid')
    if started.get('status') != 'pending' or not isinstance(sid, str) or not re.fullmatch(r'VE[a-fA-F0-9]{32}', sid):
        raise HTTPException(503, 'The verification provider could not send a code')
    remember_twilio_challenge(db, sid, body)
    return {'verification_id': sid}


@router.post('/otp/verify')
def verify(body: Verify, request: Request, response: Response, db: Session = Depends(get_db)):
    response.headers['Cache-Control'] = 'no-store'
    if (body.purpose == 'signup') != (body.profile is not None):
        raise HTTPException(422, 'Provide registration details only when creating an account')
    check_limit.check(request.client.host if request.client else 'unknown', body.contact)
    account = lookup(db, body.contact)
    invalid = HTTPException(401, 'The code or account could not be verified')
    if body.purpose == 'login' and (not otp_account(db, account)):
        raise invalid
    if body.purpose == 'signup' and account:
        raise invalid
    profile = body.profile
    if profile is not None:
        cipher = identity_cipher()
        photo = passport_photo(profile.photo_base64) if profile.photo_base64 else b''
    channel = 'email' if '@' in body.contact else 'sms'
    if not available_channels(request)[channel]:
        raise HTTPException(503, 'This verification method is not available on this server')
    provider = email_provider()
    if channel == 'email' and provider in {'smtp', 'local_inbox'}:
        if provider == 'local_inbox':
            check_local_signup(body)
        prefix = 'DM' if provider == 'local_inbox' else 'EM'
        if not body.verification_id.startswith(prefix):
            raise invalid
        consume_email(db, body.verification_id, body.contact, body.purpose, body.code)
    else:
        if not body.verification_id.startswith('VE'):
            raise invalid
        row = db.get(EmailVerification, body.verification_id)
        if (not row or row.contact != body.contact or row.purpose != body.purpose
                or row.consumed or row.expires_at <= clock().isoformat()):
            raise invalid
        result = verify_request('VerificationCheck', {'VerificationSid': body.verification_id, 'Code': body.code})
        if result.get('status') != 'approved' or result.get('to') != body.contact:
            raise invalid
        changed = db.execute(update(EmailVerification).where(
            EmailVerification.id == body.verification_id, EmailVerification.consumed.is_(False),
            EmailVerification.expires_at > clock().isoformat(),
        ).values(consumed=True))
        if changed.rowcount != 1:
            raise invalid
    if profile is not None:
        return register_profile(db, body.contact, profile, cipher, photo, contact_verified=True)
    assert account is not None
    session = issue_session(db, account, body.contact)
    db.commit()
    return session
