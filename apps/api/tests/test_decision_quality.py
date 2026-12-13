"""Regression cases from the live review. No remote AI calls or real farm data."""
from decimal import Decimal

import pytest

from app import farmer_chat as chat
from app.farmer_chat_market import calculate_market_turn
from tests.test_farmer_chat import send
from tests.test_platform import client, session
from tests.test_rescue import save

EN = ("I have 100 kg of tomatoes. Buyer A offers 40 BDT/kg and costs me 100 BDT in transport. "
      "Buyer B offers 45 BDT/kg and costs me 800 BDT in transport. All other costs are zero. "
      "Which buyer leaves me more money?")
BN = ("১০০ কেজি টমেটো। এক ক্রেতা কেজি ৪০ টাকা দেন, খরচ ১০০ টাকা। অন্যজন কেজি ৪৫ টাকা দেন, "
      "খরচ ৮০০ টাকা। আর কোনো খরচ নেই। কোনটিতে হাতে বেশি থাকবে?")


@pytest.mark.parametrize('question,locale,expected', [
    (EN, 'en', ('Buyer A', '৳200', '৳3900', '৳3700', '140 kg')),
    (BN, 'bn', ('ক্রেতা এ', '৳২০০', '৳৩৯০০', '৳৩৭০০', '১৪০ কেজি')),
])
def test_two_offers_stay_private_and_agree_with_planner(client, session, monkeypatch, question, locale, expected):
    monkeypatch.setattr(chat, 'groq_json', lambda *_: pytest.fail('no remote pricing call'))
    result = send(client, question, locale=locale, plot_id=session['plot_id']).json()['messages'][-1]
    assert result['mode'] == 'tool'
    assert all(term in result['text'] for term in expected), result
    assert result['actions'][0]['target'] == '/agrorescue'


@pytest.mark.parametrize('kg', ['100', '140', '150', '1.005'])
def test_planner_chat_parity(client, session, kg):
    options = [dict(label='A', price_bdt='40', transport_bdt='100'),
               dict(label='B', price_bdt='45', transport_bdt='800')]
    plan = save(client, session, harvested_kg=kg, options=options)
    nets = [Decimal(o['net_bdt']) for o in plan['options']]
    state, reply = calculate_market_turn(EN.replace('100 kg', kg+' kg'), {}, 'en')
    assert state['near_transport'] == '100' and state['far_transport'] == '800'
    if nets[0] == nets[1]:
        assert 'same amount' in reply
    else:
        assert reply.startswith('Buyer A' if nets[0] > nets[1] else 'Buyer B'), reply
        assert f'৳{abs(nets[0]-nets[1]):f}'.rstrip('0').rstrip('.') in reply


def test_unknown_is_not_zero_and_handling_is_not_transport():
    state, text = calculate_market_turn(EN.replace('and costs me 800 BDT in transport', ''), {}, 'en')
    assert '?' in text and 'leaves you' not in text
    _, result = calculate_market_turn('Buyer B transport is 800.', state, 'en')
    assert '৳200' in result
    _, result = calculate_market_turn(EN.replace('in transport.', 'in transport, handling 10.'), {}, 'en')
    assert '৳3890' in result and '৳3690' in result


@pytest.mark.parametrize('locale,question,terms', [
    ('en', 'How should I prepare for rain?', ['114', '48', 'simulated', 'drain']),
    ('bn', 'বৃষ্টির আগে কী প্রস্তুতি নেব?', ['১১৪', '৪৮', 'নমুনা', 'নালা']),
])
def test_rain_shortcut_uses_plot_outlook(client, session, monkeypatch, locale, question, terms):
    monkeypatch.setattr(chat, 'groq_json', lambda *_: pytest.fail('local preparedness'))
    plot = session['plot_id']
    assert client.get(f'/api/v1/weather/plots/{plot}/forecast?mode=DEMO').status_code == 200
    reply = send(client, question, locale=locale, plot_id=plot).json()['messages'][-1]
    assert all(term in reply['text'] for term in terms), reply
    assert reply['actions'][0]['target'] == '/floodcrop'
    assert 'Open-Meteo' not in str(reply['sources'])
    assert 'irrigate' not in reply['text']
    actions = client.get('/api/v1/actions', params={'plot_id': plot}).json()
    assert not any('superseded' in a.get('reason','') for a in actions)


def test_rain_without_fresh_evidence_never_invents_a_number(monkeypatch):
    monkeypatch.setattr(chat, 'groq_json', lambda *_: pytest.fail('local preparedness'))
    result, state = chat.make_turn('How should I prepare for rain?', 'en', [], {'topic':'irrigation'},
                                   {'saved_weather': {'status':'saved forecast · expired','total_mm':914}})
    assert '914' not in result['text'] and 'drain' in result['text']
    assert state['topic'] == 'weather'
    assert result['mode'] == 'limited'


def test_new_load_does_not_inherit_old_bills_and_revisions_work():
    state, first = calculate_market_turn(EN.replace("zero.", "0.00."), {}, 'en')
    assert '৳200' in first
    revised, result = calculate_market_turn('Buyer B transport is 500.', state, 'en')
    assert result.startswith("Buyer B") and "৳100" in result
    _, missing = calculate_market_turn('200 kg. Buyer A offers 35 BDT/kg. Buyer B offers 38 BDT/kg.', revised, 'en')
    assert '?' in missing and 'leaves you' not in missing
    _, rounded = calculate_market_turn(EN.replace('100 kg', '1.005 kg'), {}, 'en')
    assert 'poisha' in rounded and '৳694.97' in rounded


def test_named_buyers_and_private_history(monkeypatch):
    calls = []
    monkeypatch.setattr(chat, 'collect_sources', lambda *args: [])
    monkeypatch.setattr(chat, 'groq_json', lambda system, inputs, tokens: calls.append(inputs) or {})
    message = BN.replace('এক ক্রেতা', 'ক্রেতা এ').replace('অন্যজন', 'ক্রেতা বি')
    reply, state = chat.make_turn(message, 'bn', [], {}, {})
    assert '৳২০০' in reply['text'] and not calls
    history = [dict(role='user', text=message), dict(role='assistant', **reply)]
    _, state = chat.make_turn('How do I store tomatoes?', 'en', history, state, {})
    assert calls and all(not c.get('history') and not c.get('last_farm_question') for c in calls)
    assert 'market' not in state


def test_mask_before_http_and_stop_retrying_after_budget(monkeypatch):
    import json
    from types import SimpleNamespace

    monkeypatch.setenv('GROQ_API_KEY', 'synthetic-test')
    monkeypatch.setattr(chat, 'groq_chat_models', lambda: ('first', 'second'))
    tick = iter([0, 1, 13])
    monkeypatch.setattr(chat, 'time', SimpleNamespace(monotonic=lambda: next(tick)))
    calls = []
    def capture(url, **kwargs):
        calls.append(kwargs)
        return SimpleNamespace(status_code=503)
    monkeypatch.setattr(chat.httpx, 'post', capture)
    payload = dict(question='test@example.org 100 kg', history=[dict(text='০১৭১২৩৪৫৬৭৮ NID 1234567890 +8801712345678')])
    assert chat.groq_json('test', payload, 50) == {}
    assert len(calls) == 1 and calls[0]['timeout'].read == 11
    sent = json.loads(calls[0]['json']['messages'][1]['content'])
    assert sent == dict(question='[redacted] 100 kg', history=[dict(text='[redacted] [redacted] [redacted]')])
    assert 'example.org' in payload['question']


def test_briefing_and_archived_task_history(client, session, monkeypatch):
    monkeypatch.setattr(chat, 'groq_json', lambda *_: pytest.fail('local task list'))
    plot = session['plot_id']
    path = f'/api/v1/weather/plots/{plot}/forecast?mode=DEMO'
    for hours in (48, 24, 48):
        assert client.get(f'{path}&horizon_hours={hours}').status_code == 200
    active = client.get(f'/api/v1/plots/{plot}/action-center').json()['actions']
    assert len([a for a in active if a['topic']=='flood' and a['status']=='open']) == 1
    history = client.get('/api/v1/actions', params=dict(plot_id=plot, include_superseded=True)).json()
    archived = [a for a in history if a.get('superseded') and a['topic']=='flood']
    assert archived and all(a not in active for a in archived)
    url = '/api/v1/actions/' + archived[0]['id']
    assert client.patch(url, json={'status':'open'}).status_code == 409
    reply = send(client, 'আজকের কাজ', locale='bn', plot_id=plot).json()['messages'][-1]
    assert reply['text'].count('বৃষ্টির প্রস্তুতি') == 1
    assert '১১৪' in reply['text'] and 'নমুনা' in reply['text']
    assert [a['target'] for a in reply['actions']] == ['/action-center', '/floodcrop']


@pytest.mark.parametrize('message,expected', [
    (EN.replace('100 kg of tomatoes', '100 kg harvested, both lose 10%'), ('90 kg', '৳250', '৳3500', '৳3250')),
    (BN.replace('টমেটো।', 'টমেটো। দুই ক্ষেত্রেই ১০% ক্ষতি।'), ('৯০ কেজি', '৳২৫০')),
    (EN.replace('100 kg of tomatoes', '100 kg, Buyer A loses 10 percent'), ('kg sold after loss',)),
    (EN.replace('100 kg', 'two sacks'), ('How many kg',)),
    (EN.replace('100 kg', '150 kg').replace('800 BDT', '8 BDT/kg'), ('Buyer A', '৳350 more')),
    ('100 kg. Buyer A offers 40 BDT/kg. Buyer B offers 45 BDT/kg. Each trip costs 100 BDT.', ('Buyer B', '৳500 more')),
    ('100 kg. Buyer B offers 45 BDT/kg, transport 800. Buyer A offers 40 BDT/kg, transport 100.', ('Buyer A', '৳200 more')),
])
def test_load_and_cost_variations(message, expected):
    _, reply = calculate_market_turn(message, {}, 'en' if 'Buyer' in message else 'bn')
    assert all(term in reply for term in expected), reply
    if "sacks" in message or "loses" in message:
        assert 'leaves you' not in reply
    if '8 BDT/kg' in message:
        assert 'break even' not in reply
