"""Password reset and explicit rain-channel verification use separate purposes."""
import hmac
import secrets
from datetime import timedelta
from typing import Literal

from fastapi import APIRouter, BackgroundTasks, HTTPException, Request
from pydantic import BaseModel, ConfigDict, Field, SecretStr
from sqlalchemy import delete, select

from . import delivery, email_otp, market_service, otp_auth, services, public_demo_enabled
from .db import ContactChallenge as Challenge, Token, User
from .farm_tools import Farmer
from .market_auth import hash_password

router = APIRouter(prefix='/api/v1', tags=['Contact verification'])
TTL = 600
COOLDOWN = 60
LIMIT = 5


class Start(otp_auth.Contact):
    locale: Literal['en', 'bn'] = 'en'


class Proof(BaseModel):
    model_config = ConfigDict(extra='forbid', hide_input_in_errors=True)
    challenge: str = Field(pattern=r'^[a-f0-9]{32}$')
    code: SecretStr = Field(min_length=6, max_length=6)


class Reset(BaseModel):
    model_config = ConfigDict(extra='forbid', hide_input_in_errors=True)
    challenge: str = Field(pattern=r'^[a-f0-9]{32}$')
    ticket: SecretStr = Field(min_length=32, max_length=100)
    password: SecretStr = Field(min_length=10, max_length=128)
    confirm_password: SecretStr = Field(min_length=10, max_length=128)


def destination(user):
    if user.last_login_channel == 'email':
        return user.email
    if user.last_login_channel == 'sms':
        return user.phone
    return None


def fingerprint(contact):
    # A test outbox must never establish ownership of a live contact.
    mode = delivery.mode('email' if '@' in contact else 'sms')
    return email_otp.digest('destination', contact, 'binding', mode)


def limit(request, key):
    request.app.state.code_limiter.check(request.client.host if request.client else 'unknown', key)


def start(request, tasks, contact, purpose, locale, owner_id=None):
    channel = 'email' if '@' in contact else 'sms'
    mode = delivery.mode(channel)
    if mode == 'off':
        raise HTTPException(503, 'Delivery unavailable')
    target = fingerprint(contact)
    limit(request, target)
    now = services.current_utc()
    code = f'{secrets.randbelow(1000000):06d}'
    key = secrets.token_hex(16)
    with market_service.transaction() as db:
        db.execute(delete(Challenge).where(Challenge.expires <= now.isoformat()))
        previous = list(db.scalars(select(Challenge).where(Challenge.destination == target,
                            Challenge.purpose == purpose).order_by(Challenge.created_at.desc())))
        if len(previous) >= 3 or (previous and services.parse_iso_utc(previous[0].created_at)
                                  + timedelta(seconds=COOLDOWN) > now):
            raise HTTPException(429, 'Wait before requesting a new code')
        for row in previous:
            row.attempts = LIMIT
        user = otp_auth.lookup(db, contact)
        eligible = (user and user.is_active and user.role in ('farmer','customer')
                    and ((purpose == 'reset' and user.password_hash)
                         or (purpose == 'rain' and user.id == owner_id and destination(user) == contact)))
        db.add(Challenge(id=key, user_id=user.id if eligible else None, destination=target,
                         purpose=purpose, created_at=now.isoformat(),
                         expires=(now + timedelta(seconds=TTL)).isoformat(),
                         digest=email_otp.digest(key, target, purpose, code)))
    if eligible:
        label = 'Password reset' if purpose == 'reset' else 'Rain alerts'
        if locale == 'bn':
            label = 'পাসওয়ার্ড পরিবর্তন' if purpose == 'reset' else 'বৃষ্টির সতর্কতা'
        message = (f'{label} · কোড {code}। ১০ মিনিটের মধ্যে ব্যবহার করুন। কাউকে জানাবেন না।'
                   if locale == 'bn' else f'{label} code {code}. Valid for 10 minutes. Do not share this code.')
        tasks.add_task(delivery.deliver, channel, contact, 'AgroSphere · ' + label, message)
    return dict(challenge=key, cooldown=COOLDOWN, expires_in=TTL, mode=mode)


def check(request, body, purpose, owner_id=None, password=None):
    if not otp_auth.signup_key_available():
        raise HTTPException(503, 'Verification unavailable')
    limit(request, body.challenge)
    invalid = HTTPException(400, 'Invalid or expired verification')
    result = None
    with market_service.transaction() as db:
        row = db.get(Challenge, body.challenge)
        now = services.current_utc()
        if (not row or row.purpose != purpose or row.attempts >= LIMIT or row.verified != bool(password)
                or services.parse_iso_utc(row.expires) <= now or (owner_id and row.user_id != owner_id)):
            raise invalid
        user = db.get(User, row.user_id) if row.user_id else None
        contacts = [destination(user)] if user and purpose == 'rain' else ([user.email, user.phone] if user else [])
        bound = (user and user.is_active and user.role in ('farmer', 'customer')
                 and any(c and fingerprint(c) == row.destination for c in contacts))
        secret = (body.ticket if password else body.code).get_secret_value().translate(otp_auth.BANGLA_DIGITS)
        digest = email_otp.digest(row.id, row.destination, purpose, secret)
        if not hmac.compare_digest(digest, row.digest) or not bound:
            row.attempts += 1
        elif password:
            user.password_hash = hash_password(password.get_secret_value())
            db.execute(delete(Token).where(Token.user_id == user.id))
            db.execute(delete(Challenge).where(Challenge.user_id == user.id))
            result = {'reset': True}
        elif purpose == 'rain':
            from .rain_alerts import settings
            record = settings(db, user, create=True)
            record.payload = {**record.payload, 'verified': row.destination}
            db.delete(row)
            result = {'verified': True}
        else:
            ticket = secrets.token_urlsafe(40)
            row.verified = True
            row.digest = email_otp.digest(row.id, row.destination, purpose, ticket)
            result = {'ticket': ticket}
    if not result:
        raise invalid
    return result


@router.get('/auth/recovery/options')
def options():
    enabled = not public_demo_enabled() or otp_auth.hosted_password_accounts_enabled()
    return {channel: delivery.mode(channel) if enabled else 'off' for channel in ('email','sms')}


@router.post('/auth/recovery/start')
def request_reset(body: Start, request: Request, tasks: BackgroundTasks):
    return start(request, tasks, body.contact, 'reset', body.locale)


@router.post('/auth/recovery/verify')
def verify_reset(body: Proof, request: Request):
    return check(request, body, 'reset')


@router.post('/auth/recovery/finish')
def finish(body: Reset, request: Request):
    if body.password != body.confirm_password:
        raise HTTPException(422, 'Passwords must match')
    return check(request, body, 'reset', password=body.password)


@router.post('/rain/verify/start')
def verify_channel(user: Farmer, request: Request, tasks: BackgroundTasks, locale: Literal['en','bn']='en'):
    contact = destination(user)
    if not contact:
        raise HTTPException(409, 'Sign in with a contact first')
    return start(request, tasks, contact, 'rain', locale, user.id)


@router.post('/rain/verify')
def verify_rain(body: Proof, user: Farmer, request: Request):
    return check(request, body, 'rain', user.id)
