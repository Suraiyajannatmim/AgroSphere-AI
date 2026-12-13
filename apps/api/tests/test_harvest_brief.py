from datetime import datetime, timedelta, timezone
from decimal import Decimal

import pytest

from app import farmer_chat as chat
from app.db import Record, Session
from app.field_watch import monitoring_state
from app.harvest_brief import hold_threshold, loss_ceiling
from tests.test_farmer_chat import send
from tests.test_platform import client, session
from tests.test_rescue import record, save


QUESTION = 'Should I sell now or wait?'


def scenario(client, session, **changes):
    params = dict(cold_storage=True, hold_price_bdt='50', hold_loss_pct='10', storage_cost_bdt='400')
    return save(client, session, **{**params, **changes})


@pytest.mark.parametrize('question,terms', [
    (QUESTION, ('৳3900.00', '৳4100.00', '৳47.78/kg', 'hypothetical', 'simulated', 'Inconclusive')),
    ('এখন বিক্রি করব নাকি অপেক্ষা করব?', ('৳৩৯০০.০০', '৳৪১০০.০০', '৳৪৭.৭৮/কেজি', 'কাল্পনিক', 'নমুনা', 'অনিশ্চিত')),
    ('ekhon bikri korbo naki wait korbo?', ('৳৪৭.৭৮/কেজি', 'নমুনা', 'অনিশ্চিত')),
])
def test_linked_brief_stays_local(client, session, monkeypatch, question, terms):
    plot = session['plot_id']
    monkeypatch.setattr(chat,'groq_json',lambda *args:pytest.fail('remote prompt'))
    monkeypatch.setattr(chat,'collect_sources',lambda *args:pytest.fail('external retrieval'))
    scenario(client, session, scenario_mode='DEMO')
    record(session, 'case', {'crop':'tomato','classification':{'abstained':True},'symptoms':'private notes'})
    assert client.get(f'/api/v1/weather/plots/{plot}/forecast?mode=DEMO').is_success
    result = send(client,question,plot_id=plot).json()['messages'][-1]
    assert all(term in result['text'] for term in terms), result
    assert 'private notes' not in str(result) and len(result['sources']) == 3
    assert [a['target'] for a in result['actions']] == ['/agrorescue','/agrodoctor','/floodcrop']


@pytest.mark.parametrize('overrides', [
    {'cold_storage':False}, {'ready_to_sell':False}, {'hold_loss_pct':'100'}, {'hold_price_bdt':None},
    {'options':[dict(label='Unknown',price_bdt='40',transport_bdt=None)]},
])
def test_partial_or_infeasible_does_not_rank(client, session, overrides):
    plan = scenario(client,session,**overrides)
    assert hold_threshold(plan) is None
    result = send(client,QUESTION,plot_id=session['plot_id']).json()['messages'][-1]
    assert '৳' not in result['text'] and 'waiting would leave' not in result['text']
    assert ('No comparison yet' in result['text'] or 'To compare waiting' in result['text'])


def test_scope_and_cost_math(client,session):
    plan = scenario(client,session)
    now, later, threshold = hold_threshold(plan)
    assert (now,later) == (3900,4100)
    assert loss_ceiling(plan, now) == Decimal('14.00')
    assert loss_ceiling(plan, Decimal('4800')) is None
    result = send(client,QUESTION,plot_id=session['plot_id']).json()['messages'][-1]
    assert 'unconfirmed' in result['text'] and '14.00%' in result['text'] and '৳200.00' in result['text']
    assert (threshold - Decimal('0.01')) * 90 - 400 < now <= threshold * 90 - 400
    other = client.post('/api/v1/auth/demo',json={}).json()
    assert send(client, QUESTION, plot_id=other['plot_id']).status_code == 404
    client.headers['Authorization'] = 'Bearer ' + other['token']
    assert '৳' not in send(client,QUESTION,plot_id=other['plot_id']).json()['messages'][-1]['text']


def test_watch_state_distinguishes_image_age_worker_and_boundary(client, session):
    now = datetime.now(timezone.utc)
    settings = dict(enabled=True, version='current', status='ready', last_checked=now.isoformat())
    def store(version, days):
        record(session,'field_watch_observation',dict(version=version,status='ready',
               captured_at=(now-timedelta(days=days)).isoformat()))
    store('old', 1)
    store('current', 9)
    with Session() as db:
        plot = db.get(Record, session['plot_id'])
        def state(**changes):
            return monitoring_state(db, plot, {**settings,**changes}, now)['state']
        assert state() == 'stale_scene'
        assert state(status='provider_error') == 'provider_error'
        assert state(last_checked=(now-timedelta(days=3)).isoformat()) == 'overdue'
        assert state(enabled=False) == 'disabled'
        store('current', 2)
        assert state() == 'recent'
        plot.payload = {**plot.payload, 'sowing_date':now.date().isoformat()}
        assert state() == 'before_sowing'
