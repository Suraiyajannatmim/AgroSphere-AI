from cryptography.fernet import Fernet

from app.db import Session, SignupIdentity
from tests.test_platform import client, picture


def test_existing_signup_photo_remains_private_across_sessions(client, monkeypatch):
    key = Fernet.generate_key()
    monkeypatch.setenv('SIGNUP_DATA_KEY', key.decode())
    cipher = Fernet(key)
    owner_token = client.post('/api/v1/test/farm', json={'name': 'Photo owner'}).json()['token']
    owner_headers = {'Authorization': 'Bearer ' + owner_token}
    owner = client.get('/api/v1/me', headers=owner_headers).json()
    assert owner['has_signup_photo'] is False

    photo = picture()
    with Session() as db:
        db.add(SignupIdentity(
            user_id=owner['id'], gender='female', encrypted_details=cipher.encrypt(b'{}'),
            encrypted_photo=cipher.encrypt(photo),
        ))
        db.commit()

    user = client.get('/api/v1/me', headers=owner_headers).json()
    assert user['has_signup_photo'] is True
    assert 'encrypted_photo' not in user
    path = '/api/v1/me/signup-photo'
    retrieved = client.get(path, headers=owner_headers)
    assert retrieved.status_code == 200
    assert retrieved.content == photo
    assert retrieved.headers['Content-Type'] == 'image/jpeg'
    assert 'no-store' in retrieved.headers['Cache-Control']
    assert retrieved.headers['X-Content-Type-Options'] == 'nosniff'

    other_token = client.post('/api/v1/test/farm', json={'name': 'Another grower'}).json()['token']
    other_headers = {'Authorization': 'Bearer ' + other_token}
    assert client.get(path, headers=other_headers, params={'user_id': owner['id']}).status_code == 404
    assert client.get(path).status_code == 401
    assert client.post('/api/v1/auth/logout', headers=owner_headers).status_code == 200
    assert client.get(path, headers=owner_headers).status_code == 401
