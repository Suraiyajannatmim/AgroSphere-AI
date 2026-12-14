import base64
from concurrent.futures import ThreadPoolExecutor
import re
import smtplib
import ssl

from cryptography.fernet import Fernet
import pytest
from sqlalchemy import text
from sqlalchemy.exc import SQLAlchemyError
from fastapi.testclient import TestClient

from app import otp_auth
from app.db import Session, SignupIdentity
from tests.test_platform import client, picture


@pytest.fixture
def mail(monkeypatch):
    for name, value in {
        'AUTH_EMAIL_PROVIDER': 'smtp', 'ENABLE_SMS_VERIFICATION': '0',
        'SMTP_HOST': 'smtp.gmail.com', 'SMTP_PORT': '465', 'SMTP_TLS_MODE': 'ssl',
        'SMTP_USERNAME': 'sender@example.test', 'SMTP_PASSWORD': 'private-app-password',
        'SMTP_FROM': 'sender@example.test', 'SIGNUP_DATA_KEY': Fernet.generate_key().decode(),
    }.items():
        monkeypatch.setenv(name, value)
    messages = []

    class SMTP:
        def __init__(self, host, port, *, context, timeout):
            assert (host, port) == ('smtp.gmail.com', 465)
            assert context.verify_mode == ssl.CERT_REQUIRED

        def __enter__(self):
            return self

        def __exit__(self, *_):
            pass

        def login(self, username, password):
            assert (username, password) == ('sender@example.test', 'private-app-password')

        def send_message(self, message):
            messages.append(message)
            return {}

    monkeypatch.setattr(smtplib, 'SMTP_SSL', SMTP)
    monkeypatch.setattr(otp_auth, 'send_limit', otp_auth.AuthLimiter())
    monkeypatch.setattr(otp_auth, 'check_limit', otp_auth.AuthLimiter())

    def unexpected_twilio(*_, **__):
        raise AssertionError('Email-only mode must not call Twilio')

    monkeypatch.setattr(otp_auth.httpx, 'post', unexpected_twilio)
    return messages


def profile():
    return {
        'name': 'Email farmer', 'age': 25, 'role': 'farmer', 'gender': 'female',
        'national_id': '1234567890', 'address': 'Dhaka test address',
        'photo_base64': base64.b64encode(picture()).decode(),
        'password': 'email-test-password', 'confirm_password': 'email-test-password',
    }


def pending(client, mail, purpose='signup', contact='farmer@example.test'):
    response = client.post('/api/v1/auth/otp/start', json={'contact': contact, 'purpose': purpose})
    assert response.status_code == 200, response.text
    assert mail, 'A successful start must submit an email'
    message = mail[-1]
    assert message['To'] == contact
    assert message['From'] == 'sender@example.test'
    code = re.search(r'\b([0-9]{6})\b', message.get_content()).group(1)
    assert code not in response.text
    sid = response.json()['verification_id']
    assert re.fullmatch(r'EM[0-9a-f]{32}', sid)
    return {'contact': contact, 'purpose': purpose, 'verification_id': sid, 'code': code}


def test_email_signup_and_login_use_shared_private_database(client, mail):
    options = client.get('/api/v1/auth/options').json()
    assert options['channels'] == {'email': True, 'sms': False}
    assert options['default_channel'] == 'email'
    signup = pending(client, mail)
    with Session() as db:
        row = db.execute(text('SELECT code_digest, attempts, consumed FROM email_verifications')).one()
        assert len(row.code_digest) == 64 and row.code_digest != signup['code']
        assert row.attempts == 0 and not row.consumed
    response = client.post('/api/v1/auth/otp/verify', json=signup | {'profile': profile()})
    assert response.status_code == 200, response.text
    token = response.json()['token']
    me = client.get('/api/v1/me', headers={'Authorization': 'Bearer ' + token})
    assert me.json()['email'] == 'farmer@example.test'
    assert me.json()['role'] == 'farmer'
    assert 'national_id' not in me.json() and 'address' not in me.json()
    with Session() as db:
        identity = db.get(SignupIdentity, me.json()['id'])
        assert identity.contact_verified and identity.encrypted_photo
    assert client.post('/api/v1/auth/otp/verify', json=signup | {'profile': profile()}).status_code == 401
    login = pending(client, mail, 'login')
    assert client.post('/api/v1/auth/otp/verify', json=login).status_code == 200


def test_wrong_email_code_locks_after_five_attempts(client, mail):
    body = pending(client, mail) | {'profile': profile()}
    wrong = '000000' if body['code'] != '000000' else '111111'
    for _ in range(5):
        assert client.post('/api/v1/auth/otp/verify', json=body | {'code': wrong}).status_code == 401
    assert client.post('/api/v1/auth/otp/verify', json=body).status_code == 401
    with Session() as db:
        assert db.execute(text('SELECT attempts FROM email_verifications')).scalar_one() == 5
        assert db.execute(text('SELECT COUNT(*) FROM signup_identities')).scalar_one() == 0


def test_email_code_expires_and_is_bound_to_contact_and_purpose(client, mail):
    body = pending(client, mail)
    assert client.post('/api/v1/auth/otp/verify', json=body | {'contact': 'other@example.test', 'profile': profile()}).status_code == 401
    assert client.post('/api/v1/auth/otp/verify', json=body | {'purpose': 'login'}).status_code == 401
    with Session() as db:
        db.execute(text("UPDATE email_verifications SET expires_at='2000-01-01T00:00:00+00:00'"))
        db.commit()
    assert client.post('/api/v1/auth/otp/verify', json=body | {'profile': profile()}).status_code == 401


def test_resend_invalidates_old_challenge(client, mail):
    first = pending(client, mail) | {'profile': profile()}
    second = pending(client, mail) | {'profile': profile()}
    assert client.post('/api/v1/auth/otp/verify', json=first).status_code == 401
    assert client.post('/api/v1/auth/otp/verify', json=second).status_code == 200


def test_failed_email_submission_does_not_leave_a_usable_challenge(client, mail, monkeypatch):
    def fail(*_, **__):
        raise smtplib.SMTPAuthenticationError(535, b'private provider response')

    monkeypatch.setattr(smtplib, 'SMTP_SSL', fail)
    response = client.post('/api/v1/auth/otp/start', json={'contact': 'farmer@example.test', 'purpose': 'signup'})
    assert response.status_code == 503
    assert 'private provider response' not in response.text
    with Session() as db:
        assert db.execute(text('SELECT COUNT(*) FROM email_verifications')).scalar_one() == 0


def test_password_signup_and_login_remain_available_without_delivery(client, mail, monkeypatch):
    contact = 'buyer@example.test'
    details = profile() | {'role': 'customer'}
    challenge = pending(client, mail, contact=contact)
    account = client.post('/api/v1/auth/otp/verify', json=challenge | {'profile': details})
    assert account.status_code == 200
    monkeypatch.delenv('SMTP_PASSWORD')
    body = {'contact': 'unverified@example.test', 'profile': details}
    signup = '/api/v1/auth/signup'
    invalid = client.post(signup, json=body | {'profile': details | {'role': 'admin'}})
    assert invalid.status_code == 422 and details['password'] not in invalid.text
    assert client.post(signup, json=body | {'code': '123456'}).status_code == 422
    created = client.post(signup, json=body)
    assert created.status_code == 200, created.text
    assert created.headers['Cache-Control'] == 'no-store'
    assert client.post(signup, json=body | {'contact': body['contact'].upper()}).status_code == 409
    with Session() as db:
        identity = db.get(SignupIdentity, created.json()['user']['id'])
        assert not identity.contact_verified and identity.encrypted_photo
    direct_login = client.post('/api/v1/auth/password', json={
        'contact': body['contact'], 'password': details['password'],
    })
    assert direct_login.status_code == 200
    assert direct_login.json()['user']['id'] == created.json()['user']['id']
    credentials = {'contact': contact, 'password': details['password']}
    assert client.post('/api/v1/auth/password', json=credentials | {'password': 'wrong'}).status_code == 401
    session = client.post('/api/v1/auth/password', json=credentials).json()
    assert session['user']['id'] == account.json()['user']['id']
    headers = {'Authorization': 'Bearer ' + session['token']}
    assert client.get('/api/v1/market/farmer/dashboard', headers=headers).status_code == 403
    assert client.get('/api/v1/market/cart', headers=headers).status_code == 200
    assert len(mail) == 1


def test_unconfigured_email_and_disabled_sms_cannot_send(client, mail, monkeypatch):
    monkeypatch.delenv('SMTP_PASSWORD')
    options = client.get('/api/v1/auth/options').json()
    assert options['signup'] and options['password_login'] and not options['demo'] and not options['otp']
    for contact in ['farmer@example.test', '+8801712345678']:
        response = client.post('/api/v1/auth/otp/start', json={'contact': contact, 'purpose': 'signup'})
        assert response.status_code == 503
    assert mail == []


def test_concurrent_email_code_checks_issue_only_one_session(client, mail):
    signup = pending(client, mail) | {'profile': profile()}
    assert client.post('/api/v1/auth/otp/verify', json=signup).status_code == 200
    login = pending(client, mail, 'login')
    with ThreadPoolExecutor(max_workers=2) as pool:
        responses = list(pool.map(lambda _: client.post('/api/v1/auth/otp/verify', json=login), range(2)))
    assert sorted(r.status_code for r in responses) == [200, 401]


def test_email_challenge_survives_a_new_application_lifespan(client, mail):
    from app.main import app
    body = pending(client, mail) | {'profile': profile()}
    with TestClient(app) as reopened:
        assert reopened.post('/api/v1/auth/otp/verify', json=body).status_code == 200


def test_database_failure_after_smtp_acceptance_is_not_reported_as_success(client, mail, monkeypatch):
    def fail_commit(*_):
        raise SQLAlchemyError('test database failure')

    monkeypatch.setattr(Session.class_, 'commit', fail_commit)
    response = client.post('/api/v1/auth/otp/start', json={'contact': 'farmer@example.test', 'purpose': 'signup'})
    assert response.status_code == 503
    assert 'verification_id' not in response.json()
    assert len(mail) == 1
    with Session() as db:
        assert db.execute(text('SELECT COUNT(*) FROM email_verifications')).scalar_one() == 0


def test_local_inbox_signup_uses_an_expiring_single_use_code(client, mail, monkeypatch):
    from app.main import app

    monkeypatch.setenv('AUTH_EMAIL_PROVIDER', 'local_inbox')
    monkeypatch.setenv('HOSTING_TIER', 'local')
    monkeypatch.setenv('DATA_MODE', 'DEMO')
    with TestClient(app, base_url='http://127.0.0.1', client=('127.0.0.1', 49999)) as local:
        options = local.get('/api/v1/auth/options').json()
        assert options['signup'] and options['demo_email_inbox'] and options['default_channel'] == 'email'
        start = '/api/v1/auth/otp/start'
        body = {'contact': 'local-farm@example.test', 'purpose': 'signup'}
        assert local.post(start, json=body | {'contact': 'local-farm@example.com'}).status_code == 422
        assert local.post(start, json=body | {'purpose': 'login'}).status_code == 422
        first = local.post(start, json=body)
        assert first.status_code == 200 and set(first.json()) == {'verification_id'}
        first_id = first.json()['verification_id']
        inbox = '/api/v1/auth/demo-inbox'
        second = local.post(start, json=body)
        challenge = second.json()['verification_id']
        assert re.fullmatch(r'DM[0-9a-f]{32}', challenge)
        assert local.get(inbox, params={'challenge': first_id}).status_code == 404
        params = {'challenge': challenge, 'locale': 'bn'}
        message = local.get(inbox, params=params)
        assert message.status_code == 200 and message.headers['Cache-Control'] == 'no-store'
        code = re.search(r'<strong>([0-9]{6})</strong>', message.text).group(1)
        assert local.get(inbox, params=params, headers={'Host': 'remote.test'}).status_code == 404
        assert local.get(inbox, params=params, headers={'X-Forwarded-For': '127.0.0.1'}).status_code == 404
        assert local.get(inbox, params=params, headers={'Origin': 'https://remote.test'}).status_code == 404
        payload = body | {'verification_id': challenge, 'code': code, 'profile': profile()}
        wrong = '000000' if code != '000000' else '111111'
        verify = '/api/v1/auth/otp/verify'
        monkeypatch.setenv('AUTH_EMAIL_PROVIDER', 'smtp')
        assert local.post(verify, json=payload).status_code == 401
        monkeypatch.setenv('AUTH_EMAIL_PROVIDER', 'local_inbox')
        assert local.post(verify, json=payload | {'code': wrong}).status_code == 401
        registered = local.post(verify, json=payload)
        assert registered.status_code == 200 and registered.json()['user']['id']
        assert local.post(verify, json=payload).status_code == 401
        assert local.get(inbox, params=params).status_code == 404
        with Session() as db:
            row = db.get(SignupIdentity, registered.json()['user']['id'])
            assert row.contact_verified and row.encrypted_photo
        monkeypatch.setenv('HOSTING_TIER', 'production')
        assert not local.get('/api/v1/auth/options').json()['demo_email_inbox']
        assert local.post(start, json=body).status_code == 503
    assert mail == []
