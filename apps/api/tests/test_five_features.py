from datetime import datetime, timedelta, timezone
import re

import httpx
import pytest
from cryptography.fernet import Fernet

from tests.test_platform import client, session
from tests.test_email_otp import mail
from app import delivery, rain_alerts, services
from app.db import Session, User

ROOT = '/api/v1'
BASE = ROOT + '/auth/recovery/'
PLAN = ROOT + '/subscription'
RAIN = ROOT + '/rain'
PASSWORD = 'Synthetic password 928'
DAY = datetime(2026, 12, 14, 2, tzinfo=timezone.utc)


@pytest.fixture
def clock(monkeypatch):
    current = [DAY]
    monkeypatch.setattr(services, 'current_utc', lambda: current[0])
    return current


@pytest.fixture
def inbox(monkeypatch, tmp_path):
    monkeypatch.setenv('SIGNUP_DATA_KEY', Fernet.generate_key().decode())
    monkeypatch.setenv('CONTACT_DELIVERY_MODE', 'local')
    monkeypatch.setenv('CONTACT_DELIVERY_DIR', str(tmp_path))
    return tmp_path


def signup(client, contact='sample@example.test', role='farmer'):
    profile = dict(name='Example', age=28, role=role, gender='female', national_id='1234567890',
                   permanent_address='Example address', present_address='Sample address', ward_number='12',
                   password=PASSWORD, confirm_password=PASSWORD)
    result = client.post(ROOT+'/auth/signup', json=dict(contact=contact, profile=profile))
    assert result.status_code == 200, result.text
    client.headers['Authorization'] = 'Bearer '+result.json()['token']
    return result.json()['user']['id']


def code(inbox):
    return re.search(r'[0-9]{6}', max(inbox.glob('*.txt'), key=lambda p:p.stat().st_mtime_ns)
                     .read_text(encoding='utf8')).group()


@pytest.mark.parametrize('contact,role',[('sample@example.test','customer'),('+8801711111111','farmer')])
def test_reset_private_single_use(client, inbox, clock, contact, role):
    signup(client, contact, role)
    original = dict(contact=contact, password=PASSWORD)
    other = client.post(ROOT+'/auth/password', json=original).json()['token']
    response = client.post(BASE+'start', json={'contact':contact})
    absent = client.post(BASE+'start', json={'contact':'absent@example.test'})
    assert response.status_code == absent.status_code == 200
    assert set(response.json()) == set(absent.json()) == {'challenge','mode','cooldown','expires_in'}
    assert len(list(inbox.glob('*.txt'))) == 1
    assert client.post(BASE+'start', json={'contact':contact}).status_code == 429
    proof = dict(challenge=response.json()['challenge'], code=code(inbox))
    assert client.post(BASE+'verify', json={**proof, 'code':'abcdef'}).status_code == 400
    ticket = client.post(BASE+'verify', json=proof).json()['ticket']
    assert client.post(BASE+'verify', json=proof).status_code == 400
    password = 'Another example pass'
    body = dict(challenge=proof['challenge'], ticket=ticket, password=password, confirm_password=password)
    assert client.post(BASE+'finish', json=body).is_success
    assert client.post(BASE+'finish', json=body).status_code == 400
    assert client.get(ROOT+'/me').status_code == 401
    assert client.get(ROOT+'/me', headers={'Authorization':'Bearer '+other}).status_code == 401
    assert client.post(ROOT+'/auth/password', json=original).status_code == 401
    assert client.post(ROOT+'/auth/password', json=dict(contact=contact,password=password)).is_success


def test_reset_limits_expiry_and_hosted_gate(client, inbox, clock, monkeypatch):
    signup(client)
    body = {'contact':'sample@example.test'}
    def request():
        return dict(challenge=client.post(BASE+'start', json=body).json()['challenge'], code=code(inbox))
    first = request()
    for _ in range(5):
        assert client.post(BASE+'verify',json={**first,'code':'abcdef'}).status_code == 400
    assert client.post(BASE+'verify',json=first).status_code == 400
    clock[0] += timedelta(minutes=1)
    second = request()
    clock[0] += timedelta(minutes=10)
    assert client.post(BASE+'verify',json=second).status_code == 400
    monkeypatch.setenv('HOSTING_TIER','vercel_demo')
    monkeypatch.setenv('ENABLE_HOSTED_ACCOUNTS','0')
    assert client.post(BASE+'start',json=body).status_code == 403
    monkeypatch.setenv('ENABLE_HOSTED_ACCOUNTS','1')
    assert client.post(BASE+'start',json=body).status_code == 503


def test_locations_and_plot_totals(client, inbox):
    signup(client)
    def choices(level, parent=None):
        params={'level':level}
        if parent: params['parent']=parent
        return client.get(ROOT+'/locations/bangladesh',params=params).json()
    division = choices('division')[0]
    district = choices('district',division['id'])[0]
    upazila = choices('upazila',district['id'])[0]
    union = choices('union',upazila['id'])[0]
    area = dict(division=division['id'],district=district['id'],upazila=upazila['id'],union=union['id'],ward='3')
    farms = ROOT+'/farms'
    payload = dict(name='Sample',district=district['en'],area=area,latitude=23,longitude=90,location_consent=True)
    first = client.post(farms,json=payload).json()['id']
    for bad in ({'ward':'0'},{'division':choices('division')[1]['id']},{'union':None},{'upazila':'invalid'}):
        assert client.patch(farms+'/'+first,json={'area':{**area,**bad}}).status_code == 422
    assert client.get(farms+'/'+first).json()['area'] == area
    assert client.patch(farms+'/'+first,json={'area':{**area,'ward':'4'}}).json()['latitude'] is None
    second = client.post(farms,json=dict(name='Two',district='Dhaka')).json()['id']
    plots = ROOT+'/plots'
    def add(farm, amount):
        return client.post(plots,json=dict(farm_id=farm,name='One',area_acres=amount))
    assert client.get(ROOT+'/farmer-size').json()['classification'] is None
    for invalid in ['',None,False,True,0,-1,'not numeric','Infinity','NaN',10001]:
        assert add(first,invalid).status_code == 422
    initial = add(first,'0.75').json()
    assert initial['offer_plans']
    other = add(second,'0.25').json()
    assert not other['offer_plans'] and other['farmer_size']['classification']=='medium'
    row = plots+'/'+other['id']
    for amount, size in [('0.24','small'),('0.25','medium'),('4.24','medium'),('4.25','large')]:
        result = client.patch(row,json={'area_acres':amount}).json()['farmer_size']
        assert result['classification']==size
    assert result['acres']=='5.00'
    assert client.patch(row,json={'area_acres':'0'}).status_code==422
    stranger = client.post(ROOT+'/test/farm',json={}).json()
    assert client.patch(row,headers={'Authorization':'Bearer '+stranger['token']},json={'area_acres':'2'}).status_code==404
    assert client.delete(row).json()['farmer_size']['classification']=='small'
    assert client.delete(farms+'/'+first).json()['farmer_size']['classification'] is None
    tiny = add(second, '0.00000001').json()
    assert tiny['area_acres'] == '0.00000001' and not tiny['offer_plans']
    assert client.patch(plots+'/'+tiny['id'], json={'area_acres':tiny['area_acres']}).is_success


@pytest.mark.parametrize('role',['farmer','customer'])
def test_trials(client,inbox,clock,role):
    signup(client,role=role)
    status = client.get(PLAN).json()
    assert status['trial']=='available' and len(status['plans'])==3 and not status['payments_enabled']
    if role=='customer':
        assert client.get(RAIN+'/settings').status_code==403
        assert client.post(ROOT+'/farms',json=dict(name='x',district='Dhaka')).status_code==403
    assert client.put(PLAN+'/preference',json={'plan':'premium','paid':True}).status_code==422
    assert client.put(PLAN+'/preference',json={'plan':'standard'}).json()['active_plan'] is None
    assert client.post(PLAN+'/trial',json={'confirm':False}).status_code==422
    def start():
        return client.post(PLAN+'/trial',json={'confirm':True})
    trial = start().json()
    assert trial['trial']=='active'
    assert start().status_code==409
    changed = client.put(PLAN+'/preference',json={'plan':'premium'}).json()
    assert changed['trial_end']==trial['trial_end'] and changed['active_plan']=='trial'
    clock[0] += timedelta(days=30)
    assert client.get(PLAN).json()['trial']=='expired' and start().status_code==409
    assert client.post(PLAN+'/checkout',json={}).status_code in (404,405)
    signup(client,'other@example.test')
    assert client.get(PLAN).json()['trial']=='available'


class Weather:
    def __init__(self, amount=2):
        self.amount = amount
        self.calls = 0

    def forecast(self,*args):
        self.calls += 1
        start = DAY.replace(hour=18)
        return dict(meta=dict(mode='LIVE',is_simulated=False,freshness='fresh',retrieved_at=services.iso_now()),
                    hourly=[dict(time=(start+timedelta(hours=i)).isoformat(),
                                 rain_mm=self.amount if i==0 else 25 if i in (-1,24) else 0) for i in range(-1,25)])


def rain_farm(client):
    return client.post(ROOT+'/farms', json=dict(name='East',district='Dhaka',latitude=23,
                       longitude=90,location_consent=True)).json()['id']


@pytest.mark.parametrize('contact,channel',[('sample@example.test','email'),('+8801711111111','sms')])
def test_worker_signed_out_retries(client,clock,inbox,contact,channel,monkeypatch):
    signup(client,contact)
    rain_farm(client)
    assert not client.get(RAIN+'/settings').json()['verified']
    prefs = dict(external=True,enabled=True,locale='bn')
    assert client.put(RAIN+'/settings',json=prefs).status_code==409
    challenge = client.post(RAIN+'/verify/start').json()['challenge']
    proof = dict(challenge=challenge,code=code(inbox))
    assert client.post(BASE+'verify',json=proof).status_code==400
    assert client.post(RAIN+'/verify',json=proof).is_success
    assert client.put(RAIN+'/settings',json=prefs).is_success
    assert client.post(ROOT+'/auth/logout').is_success
    calls=[]
    monkeypatch.setattr(delivery,'deliver',lambda *args:calls.append(args) or 'retry')
    provider = Weather()
    rain_alerts.run_once(DAY-timedelta(seconds=1),provider)
    assert provider.calls==0
    for minute in (0,0,5,15,20):
        clock[0] = DAY+timedelta(minutes=minute)
        rain_alerts.run_once(provider=provider)
    assert len(calls)==3 and provider.calls==1 and all(c[:2]==(channel,contact) for c in calls)
    assert 'আগামীকাল' in calls[0][3]
    login = client.post(ROOT+'/auth/password',json=dict(contact=contact,password=PASSWORD))
    client.headers['Authorization']='Bearer '+login.json()['token']
    alerts = client.get(ROOT+'/notifications').json()
    assert len(alerts)==1 and alerts[0]['amount_mm']==2 and alerts[0]['forecast_date']=='2026-12-15'
    assert alerts[0]['delivery']=='failed'


def test_worker_dry_stale_missing_and_provider_error(client,session,clock):
    dry=Weather(0)
    rain_alerts.run_once(provider=dry)
    assert not dry.calls and client.get(RAIN+'/settings').json()['missing']
    rain_farm(client)
    rain_alerts.run_once(provider=dry)
    assert dry.calls==1 and not any(n.get('type')=='rain_tomorrow' for n in client.get(ROOT+'/notifications').json())
    tomorrow=DAY.astimezone(rain_alerts.DHAKA).date()+timedelta(days=1)
    for change in [{'freshness':'stale'},{'is_simulated':True},{'mode':'DEMO'},{'retrieved_at':None}]:
        data=Weather().forecast()
        data['meta'].update(change)
        assert rain_alerts.tomorrow_mm(data,tomorrow,DAY) is None
    data=Weather().forecast()
    data['hourly'].pop(2)
    assert rain_alerts.tomorrow_mm(data,tomorrow,DAY) is None
    class Down:
        def forecast(self,*args):
            raise httpx.ReadTimeout('offline')
    clock[0] += timedelta(days=1)
    rain_alerts.run_once(provider=Down())
    assert not any(n.get('type')=='rain_tomorrow' for n in client.get(ROOT+'/notifications').json())


def test_reset_resend_revokes_ticket_and_delivery_mode_is_bound(client, inbox, clock, monkeypatch):
    signup(client)
    body = {'contact': 'sample@example.test'}
    key = client.post(BASE+'start', json=body).json()['challenge']
    ticket = client.post(BASE+'verify', json=dict(challenge=key, code=code(inbox))).json()['ticket']
    clock[0] += timedelta(seconds=60)
    next_key = client.post(BASE+'start', json=body).json()['challenge']
    assert client.post(BASE+'finish', json=dict(challenge=key, ticket=ticket, password=PASSWORD,
                                               confirm_password=PASSWORD)).status_code == 400
    proof = dict(challenge=next_key, code=code(inbox))
    monkeypatch.setenv('CONTACT_DELIVERY_MODE', 'off')
    assert client.post(BASE+'verify', json=proof).status_code == 400
    monkeypatch.setenv('CONTACT_DELIVERY_MODE', 'local')
    ticket = client.post(BASE+'verify', json=proof).json()['ticket']
    clock[0] += timedelta(minutes=10)
    assert client.post(BASE+'finish', json=dict(challenge=next_key, ticket=ticket, password=PASSWORD,
                                               confirm_password=PASSWORD)).status_code == 400


def test_rain_last_login_and_consent(client, inbox, clock, monkeypatch):
    owner = signup(client)
    phone = '+8801711111111'
    rain_farm(client)
    with Session() as db:
        db.get(User, owner).phone = phone
        db.commit()
    assert client.get(RAIN+'/settings').json()['channel'] == 'email'
    assert client.post(ROOT+'/auth/password', json=dict(contact=phone, password=PASSWORD)).is_success
    assert client.get(RAIN+'/settings').json()['channel'] == 'sms'
    assert client.post(ROOT+'/auth/password', json=dict(contact='sample@example.test', password='wrong pass')).status_code == 401
    assert client.get(RAIN+'/settings').json()['channel'] == 'sms'
    prefs = dict(external=False, enabled=False, locale='en')
    assert client.put(RAIN+'/settings', json=prefs).is_success
    weather = Weather(1)
    rain_alerts.run_once(provider=weather)
    assert weather.calls == 0
    assert client.put(RAIN+'/settings', json={**prefs, 'enabled':True}).is_success
    monkeypatch.setenv('RAIN_MIN_MM', '1')
    rain_alerts.run_once(provider=weather)
    rain_alerts.run_once(provider=weather)
    alerts = client.get(ROOT+'/notifications').json()
    assert weather.calls == len(alerts) == 1 and alerts[0]['delivery'] == 'in_app'
    assert not list(inbox.iterdir())


def test_external_adapters_with_mock_transports(mail, monkeypatch):
    monkeypatch.setenv('CONTACT_DELIVERY_MODE', 'live')
    assert delivery.deliver('email', 'sample@example.test', 'Test', 'Example') == 'accepted'
    assert len(mail) == 1 and mail[0]['To'] == 'sample@example.test'
    assert delivery.mode('sms') == 'off'
    monkeypatch.setenv('ENABLE_SMS_VERIFICATION', '1')
    monkeypatch.setenv('TWILIO_ACCOUNT_SID', 'ACtest')
    monkeypatch.setenv('TWILIO_AUTH_TOKEN', 'test')
    monkeypatch.setenv('TWILIO_FROM_NUMBER', '+15550100000')
    responses = iter([429, 503, 400, 201])

    def post(url, **kwargs):
        assert url.endswith('/Accounts/ACtest/Messages.json')
        assert kwargs['data']['To'] == '+8801711111111'
        return httpx.Response(next(responses), json={'sid':'example'})

    monkeypatch.setattr(httpx, 'post', post)
    for expected in ('retry', 'retry', 'failed', 'accepted'):
        assert delivery.deliver('sms', '+8801711111111', 'Test', 'Example') == expected


def test_floodcrop_intervals_and_delivery_isolation(client, inbox, clock, monkeypatch):
    signup(client)
    rain_farm(client)
    monkeypatch.setenv('RAIN_MIN_MM', '2.5')
    monkeypatch.setenv('RAIN_CHECK_TIME', '08:15')
    calls = []

    def response(url, *, params, timeout):
        calls.append(params)
        assert params['latitude'] == 23 and params['longitude'] == 90
        assert params['timezone'] == 'UTC'
        # Open-Meteo accumulations are timestamped at the end of each hour.
        start = DAY.replace(hour=0)
        times = [(start+timedelta(hours=i)).strftime('%Y-%m-%dT%H:%M') for i in range(96)]
        mm = [1.25 if i in (19, 42) else 50 if i in (18, 43) else 0 for i in range(96)]
        return httpx.Response(200, request=httpx.Request('GET', url), json={
            'hourly_units': {'precipitation': 'mm'}, 'hourly': {'time': times, 'precipitation': mm}})

    monkeypatch.setattr(httpx, 'get', response)
    rain_alerts.run_once()
    assert not calls
    clock[0] += timedelta(minutes=15)
    rain_alerts.run_once()
    alerts = client.get(ROOT+'/notifications').json()
    assert len(calls) == len(alerts) == 1
    assert alerts[0]['amount_mm'] == 2.5
    path = ROOT+'/notifications/'+alerts[0]['id']
    assert client.patch(path).json()['read']
    signup(client, 'stranger@example.test')
    assert not client.get(ROOT+'/notifications').json()
    assert client.patch(path).status_code == 404


def test_nonfinite_json_plot_inputs(client, session):
    for raw in ('NaN', 'Infinity', '-Infinity', '1e999'):
        response = client.patch(ROOT+'/plots/'+session['plot_id'],
                                headers={'Content-Type':'application/json'},
                                content='{"area_acres":'+raw+'}')
        assert response.status_code == 422


def test_public_plans_are_read_only(client, monkeypatch):
    for role in ('FARMER','CUSTOMER'):
        for tier in ('STANDARD','PREMIUM'):
            monkeypatch.delenv(f'PLAN_{role}_{tier}_BDT', raising=False)
    monkeypatch.setenv('PLAN_CUSTOMER_STANDARD_BDT', '50')
    for role in ('farmer', 'customer'):
        response = client.get(PLAN+'/plans', params={'role': role})
        assert response.status_code == 200
        data = response.json()
        assert set(data) == {'plans', 'payments_enabled'} and not data['payments_enabled']
        assert [p['id'] for p in data['plans']] == ['trial', 'standard', 'premium']
        assert all(len(p['description']) == 2 and len(p['benefits']) >= 3 for p in data['plans'])
        assert [p['price_bdt'] for p in data['plans']] == [0, 50 if role == 'customer' else 49, 99]
    assert client.get(PLAN+'/plans?role=admin').status_code == 422
    assert client.get(PLAN).status_code in (401, 403)


def test_district_forecast_has_no_plot_effects(client, inbox, monkeypatch):
    from app import areas, weather_resilience
    assert len(areas.district_points()) == 64
    assert areas.district_points().keys() == areas.catalog()['district'].keys()
    point = [23.7115253, 90.4111451]
    assert areas.district_reference({'district': 'ঢাকা'}) == point
    assert areas.district_reference({'district': 'Dhaka', 'country': 'India'}) is None
    assert areas.district_reference({'district': 'Unknown'}) is None
    signup(client)
    farm = client.post(ROOT+'/farms', json=dict(name='East', district='Dhaka',
                       area={'division':'6','district':'47'})).json()
    plot = client.post(ROOT+'/plots', json=dict(name='Rice',farm_id=farm['id'],area_acres=1)).json()
    url = ROOT+'/weather/plots/'+plot['id']+'/district'
    calls = []

    def forecast(lat, lon, hours):
        calls.append([lat, lon, hours])
        if hours == 72:
            raise ValueError('Unavailable')
        return Weather().forecast()

    monkeypatch.setattr(weather_resilience, 'forecast', forecast)
    result = client.get(url+'?horizon_hours=24').json()
    assert result['scope'] == 'district' and result['total_mm'] == 27
    assert 'threshold_mm' not in result and 'level' not in result
    assert client.get(url+'?horizon_hours=72').status_code == 503
    assert client.get(url+'?horizon_hours=13').status_code == 422
    assert client.get(ROOT+'/weather/plots/'+plot['id']+'/forecast?mode=LIVE').status_code == 422
    after = client.get(ROOT+'/farms/'+farm['id']).json()
    assert not after.get('location_consent') and after.get('latitude') is None
    signup(client, 'second@example.test')
    assert client.get(url).status_code == 404
    assert calls == [point+[24], point+[72]]
