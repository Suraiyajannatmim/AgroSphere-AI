"""Use the regular signup flow to create disposable integration-test records."""
import secrets


def create_smoke_account(client):
    password = secrets.token_urlsafe(24)
    response = client.post('/auth/signup', json={
        'contact': f'smoke-{secrets.token_hex(12)}@example.test',
        'profile': {
            'name': 'Disposable integration test', 'age': 30, 'role': 'farmer',
            'gender': 'skip', 'address': 'Test address', 'national_id': '1234567890',
            'password': password, 'confirm_password': password,
        },
    })
    token = response.raise_for_status().json()['token']
    client.headers['Authorization'] = 'Bearer ' + token
    try:
        farm = client.post('/farms', json={'name': 'Test farm', 'district': 'Gazipur'}).raise_for_status().json()
        plot = client.post('/plots', json={
            'farm_id': farm['id'], 'name': 'Tomato plot', 'crop': 'tomato', 'area_acres': '1.2',
        }).raise_for_status().json()
        return {'plot_id': plot['id']}
    except Exception:
        client.delete('/me')
        raise
