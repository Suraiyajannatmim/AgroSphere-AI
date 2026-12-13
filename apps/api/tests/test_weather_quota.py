import httpx
from collections import OrderedDict
from app import weather_quota as q

def test_shared_quota_stops_other_weather_requests(monkeypatch):
    monkeypatch.setenv('HOSTING_TIER','cloud_demo')
    monkeypatch.setattr(q,'_cache',OrderedDict())
    monkeypatch.setattr(q,'_blocked_until',0)
    calls=[]
    def get(url,**kwargs):
        calls.append(url)
        return httpx.Response(429,headers={'Retry-After':'600'},request=httpx.Request('GET',url))
    monkeypatch.setattr(q.httpx,'get',get)
    assert q.get('https://api.open-meteo.com/v1/forecast',params={'hourly':'rain'},timeout=8).status_code==429
    assert q.get('https://api.open-meteo.com/v1/dwd-icon',params={'hourly':'soil'},timeout=8).status_code==429
    assert len(calls)==1

def test_successful_requests_are_reused(monkeypatch):
    monkeypatch.setenv('HOSTING_TIER','cloud_demo')
    monkeypatch.setattr(q,'_cache',OrderedDict())
    monkeypatch.setattr(q,'_blocked_until',0)
    calls=[]
    def get(url,**kwargs):
        calls.append(url)
        return httpx.Response(200,json={'ok':True},request=httpx.Request('GET',url))
    monkeypatch.setattr(q.httpx,'get',get)
    for _ in range(3):assert q.get('https://api.open-meteo.com/v1/forecast',params={'latitude':24,'longitude':90},timeout=8).json()=={'ok':True}
    assert len(calls)==1
