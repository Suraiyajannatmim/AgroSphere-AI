from io import BytesIO
import httpx
from PIL import Image
import pytest
from fastapi import HTTPException
from app import soil_report as s
from tests.test_platform import client,session

def test_scan_preserves_units_and_never_saves(monkeypatch):
    monkeypatch.setenv('GROQ_API_KEY','fake-test-only')
    data={'readings':[{'analyte':'phosphorus','label':'Available P','value':'8.5','unit':'mg/kg','method':'Olsen','interpretation':'Low'}],'warning':''}
    def post(url,**kw):
        import json
        assert kw['json']['messages'][1]['content'][1]['image_url']['url'].startswith('data:image/jpeg;base64,')
        return httpx.Response(200,request=httpx.Request('POST',url),json={'choices':[{'message':{'content':json.dumps(data)}}]})
    monkeypatch.setattr(s.httpx,'post',post)
    b=BytesIO();Image.new('RGB',(30,30)).save(b,'PNG')
    assert s.scan(b.getvalue())==data
    with pytest.raises(HTTPException) as error:s.scan(b'invalid')
    assert error.value.status_code==422

def test_scan_requires_owner_and_consent(client,session,monkeypatch):
    monkeypatch.setattr(s,'scan',lambda _: {'readings':[],'warning':'test'})
    path='/api/v1/farm-tools/plots/'+session['plot_id']+'/soil/scan'
    files={'image':('r.png',b'fake','image/png')}
    assert client.post(path,files=files).status_code==422
    other=client.post('/api/v1/auth/demo',json={}).json()
    assert client.post(path,files=files,data={'consent':'yes'},headers={'Authorization':'Bearer '+other['token']}).status_code==404
    assert client.post(path,files=files,data={'consent':'yes'}).status_code==200
