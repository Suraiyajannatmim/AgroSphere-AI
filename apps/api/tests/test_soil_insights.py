from datetime import datetime, timezone
from io import BytesIO
import httpx
from PIL import Image
import pytest
from fastapi import HTTPException
from app import soil_insights as s
from tests.test_platform import client, session

def test_soil_units_and_time(monkeypatch):
    now=datetime(2026,12,8,10,tzinfo=timezone.utc)
    def get(url,**kwargs):
        return httpx.Response(200,request=httpx.Request('GET',url),json={'hourly':{'time':['2026-12-08T09:00','2026-12-08T11:00'],
           s.MOISTURE[0]:[.24,.99],s.MOISTURE[1]:[.3,.3],s.TEMP:[22,40]},
           'hourly_units':{s.MOISTURE[0]:'m³/m³',s.MOISTURE[1]:'%',s.TEMP:'°C'}})
    monkeypatch.setattr(s.httpx,'get',get)
    result=s.modeled_conditions(23,90,now)
    assert result['values'][s.MOISTURE[0]]==24
    assert result['values'][s.MOISTURE[1]] is None
    assert result['values'][s.TEMP]==22

def test_wcs_scaling_and_nodata(monkeypatch):
    def get(url,**kwargs):
        assert kwargs['params']['COVERAGEID']=='phh2o_0-5cm_mean'
        buffer=BytesIO()
        Image.new('I;16',(1,1),65).save(buffer,format='TIFF')
        return httpx.Response(200,request=httpx.Request('GET',url),content=buffer.getvalue())
    monkeypatch.setattr(s.httpx,'get',get)
    assert s.mapped_property(23,90,'phh2o')==6.5

def test_sources_fail_independently_and_consent(monkeypatch):
    monkeypatch.setattr(s,'modeled_conditions',lambda *_: (_ for _ in ()).throw(ValueError()))
    monkeypatch.setattr(s,'mapped_property',lambda lat,lon,name: 6.5 if name=='phh2o' else None)
    farm={'latitude':23,'longitude':90,'location_consent':True,'name':'Test'}
    result=s.outlook(farm)
    assert result['weather']['status']=='unavailable'
    assert result['soilgrids']['values']=={'phh2o':6.5,'soc':None,'nitrogen':None}
    with pytest.raises(HTTPException) as error:s.outlook({**farm,'location_consent':False})
    assert error.value.status_code==409

def test_soil_endpoint_enforces_plot_ownership(client,session,monkeypatch):
    monkeypatch.setattr(s,'outlook',lambda _: {'weather':{'status':'unavailable'}})
    path='/api/v1/farm-tools/plots/'+session['plot_id']+'/soil'
    assert client.get(path).status_code==200
    other=client.post('/api/v1/test/farm',json={}).json()
    assert client.get(path,headers={'Authorization':'Bearer '+other['token']}).status_code==404


def test_soil_uses_dedicated_global_model_if_primary_missing(monkeypatch):
    now=datetime(2026,12,8,10,tzinfo=timezone.utc)
    calls=[]
    def get(url,**kwargs):
        calls.append(url)
        return httpx.Response(200,request=httpx.Request('GET',url),json={'hourly':{'time':['2026-12-08T10:00'],s.MOISTURE[0]:[None if url==s.WEATHER else .31]},'hourly_units':{s.MOISTURE[0]:'m³/m³'}})
    monkeypatch.setattr(s.httpx,'get',get)
    result=s.modeled_conditions(23,90,now)
    assert calls==[s.WEATHER,s.ICON]
    assert result['model']=='DWD ICON Global' and result['values'][s.MOISTURE[0]]==31

def test_soil_rate_limit_is_not_retried(monkeypatch):
    calls=[]
    def get(url,**kwargs):
        calls.append(url)
        return httpx.Response(429,request=httpx.Request('GET',url))
    monkeypatch.setattr(s.httpx,'get',get)
    result=s.modeled_conditions(23,90,datetime.now(timezone.utc))
    assert calls==[s.WEATHER]
    assert result['status']=='unavailable' and result['reason']=='http_429'


def test_wcs_fallback_and_retry_after_missing(monkeypatch):
    monkeypatch.setattr(s,'_raster_property',lambda *_:None)
    calls=[]
    def get(url,**kwargs):
        calls.append(kwargs['params']['VERSION'])
        if len(calls)<=2 or kwargs['params']['VERSION']=='2.0.1':
            return httpx.Response(503,request=httpx.Request('GET',url))
        buffer=BytesIO()
        Image.new('I;16',(1,1),70).save(buffer,format='TIFF')
        return httpx.Response(200,request=httpx.Request('GET',url),content=buffer.getvalue())
    monkeypatch.setattr(s.httpx,'get',get)
    assert s.safe_call(s.mapped_property,23.59168,90.01603,'phh2o') is None
    assert s.mapped_property(23.59168,90.01603,'phh2o')==7
    assert calls==['2.0.1','1.0.0','2.0.1','1.0.0']


def test_webdav_recovers_original_soilgrids_units(monkeypatch):
    def get(url,**kwargs):
        return httpx.Response(503,request=httpx.Request('GET',url))
    monkeypatch.setattr(s.httpx,'get',get)
    raw={'phh2o':64,'soc':175,'nitrogen':132}
    monkeypatch.setattr(s,'_raster_property',lambda lat,lon,name:raw[name])
    assert s.mapped_property(23.5917,90.0161,'phh2o')==6.4
    assert s.mapped_property(23.5917,90.0161,'soc')==17.5
    assert s.mapped_property(23.5917,90.0161,'nitrogen')==1.32


def test_raster_sample_local_geotiff(monkeypatch,tmp_path):
    import rasterio
    import numpy as np
    from rasterio.transform import from_origin
    path=tmp_path/'soil.tif'
    with rasterio.open(path,'w',driver='GTiff',width=2,height=2,count=1,dtype='int16',crs='EPSG:4326',transform=from_origin(90,24,.01,.01),nodata=-32768) as dataset:
        dataset.write(np.array([[65,-32768],[72,80]],dtype='int16'),1)
    original=rasterio.open
    monkeypatch.setattr(rasterio,'open',lambda *_args,**_kwargs:original(path))
    assert s._raster_property(23.995,90.005,'phh2o')==65
    assert s._raster_property(23.995,90.015,'phh2o') is None
