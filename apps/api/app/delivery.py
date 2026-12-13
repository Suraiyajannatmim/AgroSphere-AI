"""Transactional messages. Never persist OTPs, addresses or provider response bodies."""
import os
import smtplib
from email.message import EmailMessage
from pathlib import Path
from uuid import uuid4

import httpx

from . import email_otp, otp_auth, public_demo_enabled


def mode(channel):
    configured = os.getenv('CONTACT_DELIVERY_MODE', 'off')
    if channel not in ('email', 'sms') or not otp_auth.signup_key_available():
        return 'off'
    if configured == 'local' and not (public_demo_enabled() or os.getenv('HOSTING_TIER')
                                     or os.getenv('VERCEL') or os.getenv('RENDER')):
        root = os.getenv('CONTACT_DELIVERY_DIR', '')
        if Path(root).is_absolute() and Path(root).is_dir():
            return 'local'
    if configured == 'live':
        if channel == 'email' and email_otp.smtp_ready():
            return 'live'
        _, username, secret = otp_auth.provider_settings()
        if (channel == 'sms' and username and secret and os.getenv('TWILIO_ACCOUNT_SID')
                and os.getenv('TWILIO_FROM_NUMBER') and os.getenv('ENABLE_SMS_VERIFICATION', '1') == '1'):
            return 'live'
    return 'off'


def deliver(channel, contact, subject, text):
    """Accepted means the provider accepted the request, never a delivery receipt."""
    delivery = mode(channel)
    if delivery == 'off':
        return 'unavailable'
    try:
        if delivery == 'local':
            path = Path(os.environ['CONTACT_DELIVERY_DIR']) / (uuid4().hex + '.txt')
            with open(path, 'x', encoding='utf8', opener=lambda p, flags: os.open(p, flags, 0o600)) as out:
                out.write(f'LOCAL TEST ONLY · {channel}\n{subject}\n{text}')
            return 'simulated'
        if channel == 'email':
            config = email_otp.smtp_settings()
            msg = EmailMessage()
            msg['Subject'], msg['From'], msg['To'] = subject, config[5], contact
            msg.set_content(text)
            with email_otp.smtp_connection(config) as client:
                if client.send_message(msg):
                    return 'failed'
        else:
            _, key, secret = otp_auth.provider_settings()
            sid = os.environ['TWILIO_ACCOUNT_SID']
            response = httpx.post(f'https://api.twilio.com/2010-04-01/Accounts/{sid}/Messages.json',
                                  auth=(key, secret), timeout=10,
                                  data={'To': contact, 'From': os.environ['TWILIO_FROM_NUMBER'], 'Body': text})
            if response.status_code == 429 or response.status_code >= 500:
                return 'retry'
            if response.status_code != 201 or not response.json().get('sid'):
                return 'failed'
        return 'accepted'
    except smtplib.SMTPResponseException as exc:
        return 'retry' if 400 <= exc.smtp_code < 500 else 'failed'
    except (httpx.ConnectError, httpx.ConnectTimeout, ConnectionRefusedError):
        return 'retry'
    except (smtplib.SMTPException, OSError, httpx.HTTPError, ValueError, KeyError):
        # A lost acknowledgement may mean that submission succeeded.
        return 'unknown'
