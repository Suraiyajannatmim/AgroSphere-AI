"""Offline concurrency test against a temporary FastAPI/SQLite instance. No external URL accepted."""
from concurrent.futures import ThreadPoolExecutor
import json
from math import ceil
import os
from pathlib import Path
import sys
from threading import Barrier
from time import perf_counter
from unittest.mock import patch
from uuid import uuid4

os.environ.pop('TEST_DATABASE_URL', None)
sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'apps/api'))
from tests import conftest
from tests.test_platform import TestClient, app
from app import farmer_chat


def run(client, size):
    farms = [client.post('/api/v1/test/farm',json={}).raise_for_status().json() for _ in range(size)]
    barrier = Barrier(size, timeout=30)
    def check(index):
        auth = farms[index]
        headers = {'Authorization':'Bearer ' + auth['token']}
        qty = 100 + index
        request = dict(plot_id=auth['plot_id'], request_id=uuid4().hex, locale='en',
                       message=f'{qty} kg. Buyer A offers 40 BDT/kg, transport 100. Buyer B offers 45 BDT/kg, transport 800.')
        barrier.wait()
        start = perf_counter()
        response = client.post('/api/v1/farmer-chat/messages', json=request, headers=headers)
        elapsed = (perf_counter()-start)*1000
        if response.status_code != 200:
            return elapsed, False
        data = response.json()
        answer = data['messages'][-1]
        expected = [f'৳{qty*40-100}', f'৳{qty*45-800}', f'৳{700-qty*5} more']
        correct = all(text in answer['text'] for text in expected) and answer['mode']=='tool'
        retry = client.post('/api/v1/farmer-chat/messages', json=request, headers=headers)
        if size > 1:
            other = {'Authorization':'Bearer ' + farms[(index+1)%size]['token']}
            cross = client.get('/api/v1/farmer-chat/conversations/'+data['conversation_id'],headers=other)
            correct = correct and cross.status_code==404
        return elapsed, correct and retry.status_code==200 and retry.json()==data

    with ThreadPoolExecutor(max_workers=size) as pool:
        results = sorted(pool.map(check, range(size)))
    return dict(users=size, verified=sum(int(ok) for _,ok in results),
                **{f'p{p}_ms':round(results[ceil(size*p/100)-1][0],2) for p in (50,95)})


if __name__ == '__main__':
    with (TestClient(app,raise_server_exceptions=False) as client,
          patch.object(farmer_chat,'groq_json', side_effect=AssertionError('unexpected provider call')),
          patch.object(farmer_chat,'collect_sources', side_effect=AssertionError('unexpected retrieval'))):
        # 52 synthetic submissions including retries, within the ordinary chat limiter.
        results = [run(client, size) for size in (1,5,20)]
    print(json.dumps(results))
    sys.exit(int(any(item['verified']!=item['users'] for item in results)))
