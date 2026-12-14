from datetime import datetime, timedelta, timezone
import base64
import zlib

import pytest

np = pytest.importorskip('numpy')
pytest.importorskip('rasterio')

from app import field_watch_worker as worker
from app.field_satellite import MISSING, SourceError, calculate_ndvi, compare
from tests.test_platform import client, session

VERTICES = [[89.6223,25.8013],[89.6239,25.8013],[89.6239,25.80265],[89.6223,25.80265]]


def capture(scene, stamp, quality, value):
    grid = np.full((10, 10), value, dtype='<i2')
    return {
        'scene_id': scene, 'captured_at': stamp.isoformat(), 'status': quality, 'coverage': 1,
        'pixels': 100, 'interior': 100, 'shape': [10, 10], 'corners': VERTICES,
        'grid': base64.b64encode(zlib.compress(grid.tobytes())).decode(),
        'median_ndvi': value / 10000, 'natural': 'aW1hZ2U=', 'ndvi': 'aW1hZ2U=',
    }


def test_ndvi_masks_cloud_shadow_and_invalid_bands():
    red = np.array([[.2, .2, .2, 0, -.01]])
    nir = np.array([[.6, .6, .6, 0, .4]])
    scl = np.array([[4, 9, 3, 4, 4]])
    values, valid = calculate_ndvi(red, nir, scl, np.ones_like(red, dtype=bool), np.ones_like(red, dtype=bool))
    assert values.tolist() == [[5000, MISSING, MISSING, MISSING, MISSING]]
    assert valid.sum() == 1


def test_change_uses_only_overlapping_pixels_and_rejects_old_baseline():
    day = datetime(2026, 12, 1, tzinfo=timezone.utc)
    before = {'id': 'earlier', **capture('earlier', day, 'ready', 6500)}
    after = capture('later', day + timedelta(days=5), 'ready', 4900)
    change = compare(after, before)
    assert change['delta'] == pytest.approx(-.16)
    assert change['common_pixels'] == 100 and change['decline']
    after['grid'] = capture('later', day, 'ready', MISSING)['grid']
    assert compare(after, before) is None
    old = {'id': 'earlier', **capture('earlier', day - timedelta(days=30), 'ready', 6100)}
    assert compare(capture('later', day, 'ready', 4900), old) is None


def test_private_boundary_weekly_reports_alerts_and_idempotence(client, session, monkeypatch):
    path = '/api/v1/plots/' + session['plot_id'] + '/field-watch'
    start = datetime.now(timezone.utc)
    assert client.get(path).json()['boundary'] is None
    assert client.put(path, json={'vertices': [VERTICES[i] for i in [0, 2, 1, 3]], 'enabled': True}).status_code == 422
    assert client.put(path, json={'vertices': VERTICES, 'enabled': True}).is_success
    version = client.get(path).json()['boundary']['version']
    assert client.put(path, json={'vertices': VERTICES[::-1], 'enabled': True}).is_success
    assert client.get(path).json()['boundary']['version'] == version
    previous = capture('S2:first', start + timedelta(days=1), 'ready', 6500)
    current = capture('S2:second', start + timedelta(days=6), 'ready', 5100)
    monkeypatch.setattr(worker, 'clock', lambda: start + timedelta(days=9))
    monkeypatch.setattr(worker, 'discover', lambda settings, known, *_: (
        'ready', [{**item, 'version': settings['version']} for item in [previous, current] if item['scene_id'] not in known],
    ))
    worker.tick(session['plot_id'], force=True)
    worker.tick(session['plot_id'], force=True)
    data = client.get(path).json()
    assert len(data['observations']) == 2 and len(data['reports']) == 1
    latest = data['observations'][0]
    assert latest['comparison']['highlight'] and 'grid' not in latest and 'ndvi' not in latest
    assert data['reports'][0]['observation_id'] == latest['id']
    assert client.get(path + '/images/' + latest['id'] + '/ndvi').headers['content-type'] == 'image/png'
    notifications = client.get('/api/v1/notifications').json()
    assert sum(note.get('field_watch_plot') == session['plot_id'] for note in notifications) == 2

    def outage(*_):
        raise SourceError('unavailable')

    monkeypatch.setattr(worker, 'clock', lambda: start + timedelta(days=16))
    monkeypatch.setattr(worker, 'discover', outage)
    worker.tick(session['plot_id'], force=True)
    data = client.get(path).json()
    assert data['boundary']['status'] == 'provider_error'
    assert data['observations'][0]['id'] == latest['id']
    assert data['reports'][0]['status'] == 'provider_error'

    moved = [[lon + .001, lat] for lon, lat in VERTICES]
    assert client.put(path, json={'vertices': moved, 'enabled': True}).is_success
    data = client.get(path).json()
    assert data['boundary']['version'] != version and data['observations'][0]['version'] == version
    other = client.post('/api/v1/test/farm', json={}).json()
    headers = {'Authorization': 'Bearer ' + other['token']}
    assert client.get(path, headers=headers).status_code == 404
    assert client.get(path + '/images/' + latest['id'] + '/ndvi', headers=headers).status_code == 404


def test_cloudy_week_distinguishes_no_clear_from_provider_failure(client, session, monkeypatch):
    path = '/api/v1/plots/' + session['plot_id'] + '/field-watch'
    start = datetime.now(timezone.utc)
    assert client.put(path, json={'vertices': VERTICES, 'enabled': True}).is_success
    monkeypatch.setattr(worker, 'clock', lambda: start + timedelta(days=9))
    monkeypatch.setattr(worker, 'discover', lambda *_: ('no_clear', []))
    worker.tick(session['plot_id'], force=True)
    data = client.get(path).json()
    assert data['observations'] == []
    assert data['reports'][0]['status'] == 'no_clear'
