"""Prevent hosted deployments from silently using disposable files or SQLite."""
import os
from urllib.parse import urlsplit
from cryptography.fernet import Fernet


def hosted():
    return os.getenv('HOSTING_TIER') == 'cloud_demo' or os.getenv('RENDER') == 'true'


def validate_cloud():
    if not hosted():
        return
    if not os.getenv('DATABASE_URL', '').startswith(('postgres://', 'postgresql://', 'postgresql+psycopg://')):
        raise RuntimeError('Hosted deployment requires a PostgreSQL DATABASE_URL')
    if os.getenv('MEDIA_BACKEND') != 'supabase':
        raise RuntimeError('Hosted deployment requires MEDIA_BACKEND=supabase')
    from .media_storage import config
    config()
    try:
        Fernet(os.environ['SIGNUP_DATA_KEY'].encode('ascii'))
    except (KeyError, ValueError, UnicodeError):
        raise RuntimeError('Configure a stable SIGNUP_DATA_KEY before deployment') from None
    for origin in os.getenv('CORS_ORIGINS', '').split(','):
        parsed = urlsplit(origin)
        if parsed.scheme != 'https' or not parsed.hostname or parsed.path or parsed.query or parsed.fragment or parsed.username or origin != origin.strip():
            raise RuntimeError('CORS_ORIGINS must contain exact HTTPS frontend origins')
    if os.getenv('CLOUD_GROQ_ONLY') == '1' and not os.getenv('GROQ_API_KEY', '').strip():
        raise RuntimeError('The lightweight cloud image requires GROQ_API_KEY')
