"""Loopback-only Playwright runner with an isolated database and optional local test outbox."""
import os
from pathlib import Path

from cryptography.fernet import Fernet

from tests.conftest import app  # noqa: F401

os.environ['SIGNUP_DATA_KEY'] = Fernet.generate_key().decode()
os.environ['MULTICROP_MODEL_DIR'] = os.getenv('E2E_MULTICROP_MODEL_DIR', '')
if outbox := os.getenv('AGRO_TEST_BOX'):
    os.environ['CONTACT_DELIVERY_MODE'] = 'local'
    os.environ['CONTACT_DELIVERY_DIR'] = str(Path(outbox).resolve())
