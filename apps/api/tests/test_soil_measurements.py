from datetime import datetime,timezone
from io import BytesIO
import httpx
from PIL import Image
from app import sentinel_soil as s
from tests.test_platform import client,session
from app.farm_tools import _today

def test_satellite_decodes_scaled_relative_saturation(monkeypatch):
    monkeypatch.setattr(s,'token',lambda:'test')
    def post(url,**kwargs):
        assert kwargs['json']['input']['data'][0]['type']==s.COLLECTION
        b=BytesIO();Image.new('RGB',(1,1),(80,20,255)).save(b,format='PNG')
        return httpx.Response(200,request=httpx.Request('POST',url),content=b.getvalue())
    monkeypatch.setattr(s.httpx,'post',post)
    now=datetime.now(timezone.utc)
    assert s.sample(23,90,now,now)=={'relative_saturation_pct':40,'uncertainty_pct':10}

def test_satellite_missing_credentials(monkeypatch):
    monkeypatch.delenv('CDSE_CLIENT_ID',raising=False)
    assert s.outlook({'latitude':23,'longitude':90,'location_consent':True})=={'status':'not_configured'}

def test_lab_records_private_and_validated(client,session):
    base='/api/v1/farm-tools/plots/'+session['plot_id']+'/soil/samples'
    payload={'sampled_on':str(_today()),'depth_cm':15,'laboratory':'Lab A','ph':6.2}
    result=client.post(base,json=payload)
    assert result.status_code==201,result.text
    sample=result.json()
    assert client.get(base).json()[0]['ph']==6.2
    assert client.post(base,json={**payload,'ph':15}).status_code==422
    assert client.post(base,json={**payload,'ph':None}).status_code==422
    other=client.post('/api/v1/auth/demo',json={}).json()
    headers={'Authorization':'Bearer '+other['token']}
    assert client.get(base,headers=headers).status_code==404
    path='/api/v1/farm-tools/soil/samples/'+sample['id']
    assert client.delete(path,headers=headers).status_code==404
    assert client.delete(path).status_code==200
