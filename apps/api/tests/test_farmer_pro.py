from datetime import timedelta

import pytest
from cryptography.fernet import Fernet

from tests.test_platform import client, session
from tests.test_doctor_api import new_plot
from app.farm_tools import _today

PRO = '/api/v1/farmer-pro'


@pytest.mark.parametrize('contact', ['+৮৮০১৭১২৩৪৫৬৭৯', 'grower@example.test'])
def test_free_access_after_signup_and_password_login(client, monkeypatch, contact):
    monkeypatch.setenv('SIGNUP_DATA_KEY', Fernet.generate_key().decode())
    password = 'synthetic test password'
    profile = dict(name='Sample', age=32, role='farmer', gender='skip', national_id='1234567890',
                   address='Sample address', password=password, confirm_password=password)
    created = client.post('/api/v1/auth/signup', json=dict(contact=contact, profile=profile))
    assert created.status_code == 200
    client.headers['Authorization'] = 'Bearer ' + created.json()['token']
    assert client.get(PRO).json() == dict(active=False, plan='free', joined_at=None, summary=None)
    assert client.put(PRO, json={'active': True}).json() == {'active': True, 'plan': 'free'}
    joined = client.get(PRO).json()['joined_at']
    assert joined
    login = client.post('/api/v1/auth/password', json=dict(contact=contact, password=password))
    client.headers['Authorization'] = 'Bearer ' + login.json()['token']
    assert client.put(PRO, json={'active': True}).is_success
    status = client.get(PRO)
    assert 'no-store' in status.headers['cache-control']
    assert status.json()['joined_at'] == joined
    assert status.json()['summary']['total']['entries'] == 0
    assert client.get('/api/v1/me/export').json()['records_by_kind']['farmer_pro_free'] == 1
    assert client.delete('/api/v1/me').is_success
    assert client.get(PRO).status_code == 401


def test_role_and_strict_opt_in(client):
    assert client.get(PRO).status_code == 401
    assert client.put(PRO, json={'active': True}).status_code == 401
    customer = client.post('/api/v1/auth/register', json=dict(
        role='customer', name='Buyer', email='buyer@example.test', password='synthetic test password'))
    client.headers['Authorization'] = 'Bearer ' + customer.json()['token']
    assert client.get(PRO).status_code == 403
    assert client.put(PRO, json={'active': True}).status_code == 403
    farmer = client.post('/api/v1/auth/demo', json={}).json()
    client.headers['Authorization'] = 'Bearer ' + farmer['token']
    for data in [{'active': 'false'}, {'active': True, 'plan': 'paid'}, {'active': True, 'owner_id': 'other'}]:
        assert client.put(PRO, json=data).status_code == 422
    assert not client.get(PRO).json()['active']


def test_cash_report_is_private_and_leaving_preserves_ledger(client, session):
    today = _today()
    first = session['plot_id']
    second = new_plot(client, 'tomato')['id']
    other = client.post('/api/v1/auth/demo', json={}).json()
    headers = {'Authorization': 'Bearer ' + other['token']}

    def entry(plot, amount, days=0, sale=False, auth=None):
        data = dict(kind='receipt' if sale else 'expense', category='sale' if sale else 'seed',
                    date=str(today - timedelta(days=days)), amount_bdt=amount, label='Sample')
        path = '/api/v1/farm-tools/plots/' + plot + '/ledger'
        assert client.post(path, json=data, headers=auth).status_code == 201

    entry(first, '50.01', days=29, sale=True)
    entry(second, '20.11')
    entry(first, '100.00', days=30)
    entry(other['plot_id'], '500.00', auth=headers)
    assert client.get(PRO).json()['summary'] is None
    assert client.put(PRO, json={'active': True}).is_success
    assert client.get(PRO, headers=headers).json()['active'] is False
    report = client.get(PRO).json()['summary']
    assert report['start'] == str(today - timedelta(days=29)) and report['end'] == str(today)
    assert report['total'] == dict(receipts='50.01', expenses='20.11', net='29.90', entries=2)
    assert {row['id']: row['net'] for row in report['plots']} == {first: '50.01', second: '-20.11'}
    for _ in range(2):
        assert client.put(PRO, json={'active': False}).is_success
    assert client.get(PRO).json()['summary'] is None
    assert len(client.get('/api/v1/farm-tools/plots/' + first).json()['ledger']) == 2
    assert client.put(PRO, json={'active': True}).is_success
    assert client.get(PRO).json()['summary'] == report
