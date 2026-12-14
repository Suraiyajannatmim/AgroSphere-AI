from datetime import datetime, time, timedelta, timezone

import httpx
import pytest

from app.farm_tools import _today
from app.irrigation import ACRE_M2, Station, penman_monteith
from app import services
from tests.test_platform import client, session


def test_fao56_daily_penman_monteith_example_18():
    # FAO-56 chapter 4, example 18 (Uccle). Rn, pressure and 2 m wind use the example's intermediate values.
    station = Station(source='station', t_min_c=12.3, t_max_c=21.5, rh_min_pct=63, rh_max_pct=84,
                      wind_2m_m_s=2.078, pressure_kpa=100.1, net_radiation=13.28)
    assert penman_monteith(station) == pytest.approx(3.88, abs=0.015)


def test_owned_irrigation_volume_and_no_negative_water_requirement(client, session):
    url = '/api/v1/farm-tools/plots/' + session['plot_id'] + '/irrigation'
    body = {'stage': 'mid', 'reference': {'source': 'manual', 'et0_mm': 5}, 'efficiency_pct': 80,
            'flow_l_min': 80, 'balance': {'method': 'replacement', 'effective_rain_mm': 1,
                                         'net_irrigation_mm': 0.75}}
    response = client.post(url, json=body)
    assert response.status_code == 200, response.text
    result = response.json()
    assert result['reference_date'] == str(_today() - timedelta(days=1))
    assert result['crop'] == 'tomato' and result['source'] == 'manual'
    assert (result['kc'], result['etc_mm'], result['net_mm'], result['gross_mm']) == (1.15, 5.75, 4, 5)
    assert result['volume_l'] == pytest.approx(24281.14, abs=0.01)
    assert result['pump_minutes'] == 303.5
    covered = client.post(url, json={**body, 'balance': {**body['balance'], 'effective_rain_mm': 8}}).json()
    assert covered['decision'] == 'covered' and covered['volume_l'] == 0
    assert client.post(url, json={**body, 'stage': 'development'}).status_code == 422
    assert client.post(url, json={**body, 'efficiency_pct': 0}).status_code == 422
    transition = client.post(url, json={**body, 'stage': 'development', 'stage_progress_pct': 50}).json()
    assert transition['kc'] == 0.875
    other = client.post('/api/v1/test/farm', json={}).json()
    assert client.post(url, json=body, headers={'Authorization': 'Bearer ' + other['token']}).status_code == 404


@pytest.mark.parametrize(('current', 'depth', 'decision'), [(20, 50, 'refill'), (25, 0, 'recheck')])
def test_root_zone_refill_uses_depletion_and_adjusted_threshold(client, session, current, depth, decision):
    url = '/api/v1/farm-tools/plots/' + session['plot_id'] + '/irrigation'
    body = {'stage': 'mid', 'reference': {'source': 'manual', 'et0_mm': 5}, 'efficiency_pct': 80,
            'balance': {'method': 'soil', 'current_moisture_pct': current, 'field_capacity_pct': 30,
                        'wilting_point_pct': 10, 'root_depth_cm': 50}}
    result = client.post(url, json=body).json()
    assert result['reference_date'] == str(_today())
    assert result['net_mm'] == depth and result['decision'] == decision
    assert result['balance']['taw_mm'] == 100 and result['balance']['raw_mm'] == 37
    assert result['balance']['depletion_mm'] == (30 - current) * 5
    invalid = {**body, 'balance': {**body['balance'], 'current_moisture_pct': 9}}
    assert client.post(url, json=invalid).status_code == 422


def test_weather_uses_requested_dhaka_day_and_keeps_rain_separate(client, session, monkeypatch):
    url = '/api/v1/farm-tools/plots/' + session['plot_id'] + '/irrigation'
    body = {'stage': 'mid', 'reference': {'source': 'open_meteo'}, 'efficiency_pct': 80,
            'balance': {'method': 'replacement', 'effective_rain_mm': 1, 'net_irrigation_mm': 0}}
    assert client.post(url, json=body).status_code == 422
    farm = client.get('/api/v1/farms').json()[0]
    saved = client.patch('/api/v1/farms/' + farm['id'] + '/location', json={
        'latitude': 23.46, 'longitude': 91.18, 'location_consent': True, 'district': 'Cumilla',
        'location_name': 'Cumilla, Bangladesh',
    })
    assert saved.is_success
    dates = list(map(str, [_today() - timedelta(days=1), _today()]))
    sample = [4.5, 3.7]

    def get_weather(url, *, params, timeout):
        assert params['timezone'] == 'Asia/Dhaka' and timeout == 8
        assert (params['latitude'], params['longitude']) == (23.46, 91.18)
        return httpx.Response(200, request=httpx.Request('GET', url), json={
            'daily_units': {'et0_fao_evapotranspiration': 'mm', 'precipitation_sum': 'mm'},
            'daily': {'time': dates, 'et0_fao_evapotranspiration': sample, 'precipitation_sum': [30, 40]},
        })

    monkeypatch.setattr(httpx, 'get', get_weather)
    result = client.post(url, json=body).json()
    assert result['et0_mm'] == 4.5 and result['modeled_rain_mm'] == 30
    assert result['net_mm'] == 4.175  # Forecast rain cannot replace the user's effective rain measurement.
    sample[0] = None
    assert client.post(url, json=body).status_code == 503


def test_outlook_uses_plot_area_saved_stage_and_forecast_without_inputs(client, session, monkeypatch):
    url = '/api/v1/farm-tools/plots/' + session['plot_id'] + '/irrigation'
    assert client.get(url).status_code == 409
    farm = client.get('/api/v1/farms').json()[0]
    assert client.patch('/api/v1/farms/' + farm['id'] + '/location', json={
        'latitude': 23.46, 'longitude': 91.18, 'location_consent': True, 'district': 'Cumilla',
        'location_name': 'Cumilla, Bangladesh',
    }).is_success

    today = _today()
    rain = [0, 2, 15, 0, 0, 0, 0]
    reference_time = datetime.combine(today, time(5, 5), tzinfo=timezone.utc)
    monkeypatch.setattr(services, 'current_utc', lambda: reference_time)
    current = {'time': f'{today}T11:00', 'interval': 900, 'precipitation': 0}

    def get_weather(url, *, params, timeout):
        assert params['timezone'] == 'Asia/Dhaka'
        assert (params['latitude'], params['longitude'], params['forecast_days']) == (23.46, 91.18, 7)
        assert params['current'] == 'precipitation'
        return httpx.Response(200, request=httpx.Request('GET', url), json={
            'daily_units': {'et0_fao_evapotranspiration': 'mm', 'precipitation_sum': 'mm'},
            'daily': {
                'time': [str(today + timedelta(days=offset)) for offset in range(7)],
                'et0_fao_evapotranspiration': [4] * 7, 'precipitation_sum': rain,
            },
            'current_units': {'precipitation': 'mm'}, 'current': current,
        })

    monkeypatch.setattr(httpx, 'get', get_weather)
    response = client.get(url)
    assert response.is_success, response.text
    plan = response.json()
    assert (plan['area_acres'], plan['stage'], plan['kc']) == (1.2, 'Vegetative', 0.875)
    assert (plan['location'], plan['source']) == ('Cumilla, Bangladesh', 'open_meteo')
    assert len(plan['days']) == 7 and plan['days'][0]['date'] == str(today)
    assert [day['net_mm'] for day in plan['days'][:3]] == [3.5, 2.1, 0]
    assert plan['days'][0]['net_liters'] == pytest.approx(3.5 * 1.2 * ACRE_M2, abs=0.01)
    assert plan['total_net_liters'] == pytest.approx(sum(day['net_liters'] for day in plan['days']))
    assert plan['checked_at'] == reference_time.isoformat()

    current['precipitation'] = 2
    light_rain = client.get(url).json()
    assert light_rain['recent_rain_mm'] == 2
    assert light_rain['days'][0]['net_mm'] == 2.1
    assert light_rain['days'][0]['rain_credit_liters'] == pytest.approx(1.4 * 1.2 * ACRE_M2, abs=0.01)
    assert light_rain['days'][1:] == plan['days'][1:]

    rain[0] = 3
    assert client.get(url).json()['days'][0]['net_mm'] == 1.4  # No double counting the recent interval.
    rain[0] = 6
    assert client.get(url).json()['days'][0]['net_liters'] == 0
    rain[0] = 0
    current['time'] = f'{today}T09:00'
    assert client.get(url).json()['days'][0]['net_mm'] == 3.5  # Old current observations cannot reduce the estimate.
    current['time'] = f'{today}T00:00'
    reference_time = datetime.combine(today - timedelta(days=1), time(18, 5), tzinfo=timezone.utc)
    assert client.get(url).json()['recent_rain_mm'] is None  # The interval ending at midnight belongs to yesterday.

    other = client.post('/api/v1/test/farm', json={}).json()
    assert client.get(url, headers={'Authorization': 'Bearer ' + other['token']}).status_code == 404
    rain[3] = None
    assert client.get(url).status_code == 503
