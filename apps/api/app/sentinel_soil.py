"""Copernicus CLMS SSM v2, relative saturation, not volumetric moisture."""
import os
import logging
import threading
import time
from datetime import datetime, timedelta, timezone
from io import BytesIO
import httpx
from PIL import Image
from .soil_insights import numeric
from fastapi import HTTPException

logger=logging.getLogger(__name__)

COLLECTION='byoc-870b5ab7-e33d-4cf8-a30a-bab11d3c8101'
TOKEN_URL='https://identity.dataspace.copernicus.eu/auth/realms/CDSE/protocol/openid-connect/token'
PROCESS='https://sh.dataspace.copernicus.eu/api/v1/process'
SCRIPT="""//VERSION=3
function setup(){return {input:[{bands:["SSM","UNC","dataMask"],units:"DN"}],output:{bands:3,sampleType:"UINT8"},mosaicking:"TILE"};}
function evaluatePixel(samples){for(const s of samples){if(s.dataMask===1 && s.SSM>=0 && s.SSM<=200){return [s.SSM,s.UNC>=0&&s.UNC<=200?s.UNC:255,255];}}return [255,255,0];}
"""
_lock=threading.Lock()
_token=None
_expiry=0
def token():
    global _token,_expiry
    with _lock:
        if _token and time.monotonic()<_expiry:return _token
        for attempt in range(2):
            try:
                r=httpx.post(TOKEN_URL,data={'grant_type':'client_credentials','client_id':os.environ['CDSE_CLIENT_ID'],'client_secret':os.environ['CDSE_CLIENT_SECRET']},timeout=httpx.Timeout(12,connect=6))
                break
            except (httpx.TimeoutException,httpx.ConnectError):
                if attempt==1:raise
                time.sleep(0.5)
        r.raise_for_status()
        body=r.json()
        _token=body['access_token']
        _expiry=time.monotonic()+max(0,min(int(body['expires_in']),3600)-60)
        return _token

def sample(lat,lon,start,end):
    d=.004
    request={'input':{'bounds':{'bbox':[lon-d,lat-d,lon+d,lat+d],'properties':{'crs':'http://www.opengis.net/def/crs/OGC/1.3/CRS84'}},
      'data':[{'type':COLLECTION,'dataFilter':{'timeRange':{'from':start.astimezone(timezone.utc).strftime('%Y-%m-%dT%H:%M:%SZ'),'to':end.astimezone(timezone.utc).strftime('%Y-%m-%dT%H:%M:%SZ')},'mosaickingOrder':'mostRecent'},'processing':{'upsampling':'NEAREST'}}]},
      'output':{'width':1,'height':1,'responses':[{'identifier':'default','format':{'type':'image/png'}}]},'evalscript':SCRIPT}
    r=httpx.post(PROCESS,json=request,headers={'Authorization':'Bearer '+token()},timeout=httpx.Timeout(45,connect=8))
    r.raise_for_status()
    if len(r.content)>64000:raise ValueError('Invalid raster')
    with Image.open(BytesIO(r.content)) as im:
        if im.format!='PNG' or im.size!=(1,1) or im.mode!='RGB':raise ValueError('Invalid raster')
        ssm,unc,mask=im.getpixel((0,0))
    if mask!=255 or ssm>200:return None
    return {'relative_saturation_pct':ssm/2,'uncertainty_pct':unc/2 if unc<=200 else None}

def outlook(farm,now=None):
    lat,lon=farm.get('latitude'),farm.get('longitude')
    if not farm.get('location_consent') or not numeric(lat,-90,90) or not numeric(lon,-180,180):
        raise HTTPException(409,'Save and consent to the farm location first.')
    if not os.getenv('CDSE_CLIENT_ID') or not os.getenv('CDSE_CLIENT_SECRET'):
        return {'status':'not_configured'}
    end=now or datetime.now(timezone.utc)
    start=end-timedelta(days=7)
    value=None
    reason='no_valid_reading'
    try:
        value=sample(lat,lon,start,end)
        if value is None:
            start=end-timedelta(days=30)
            value=sample(lat,lon,start,end-timedelta(days=7))
    except httpx.HTTPStatusError as exc:
        code=exc.response.status_code
        reason='authentication_failed' if code in (401,403) else 'quota_exceeded' if code==429 else 'provider_error'
        # Log only the provider's machine-readable error code, never credentials or request data.
        try:
            detail=exc.response.json()
            error=detail.get('error',{})
            provider_code=error.get('code','unknown') if isinstance(error,dict) else 'unknown'
            if not isinstance(provider_code,str) or not provider_code.replace('_','').replace('-','').isalnum():
                provider_code='unknown'
        except (ValueError,AttributeError):
            provider_code='unknown'
        logger.warning('Copernicus request failed: HTTP %s, endpoint=%s, code=%s',code, 'token' if exc.request.url.path.endswith('/token') else 'process',provider_code[:80])
    except (httpx.RequestError, ValueError, KeyError, OSError) as exc:
        reason='provider_error'
        logger.warning('Copernicus request failed: %s, endpoint=%s',type(exc).__name__, 'token' if isinstance(exc,httpx.RequestError) and exc.request.url.path.endswith('/token') else 'process')
    return {'status':'available' if value else 'unavailable','reason':None if value else reason,'window_start':start.isoformat(),'window_end':end.isoformat(),'resolution_m':1000,**(value or {})}
