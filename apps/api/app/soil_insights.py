"""Area-level soil estimates; never substitute for plot samples."""
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timezone, timedelta
from io import BytesIO
from math import isfinite
import logging
from functools import lru_cache

import httpx
from . import weather_quota
from PIL import Image
from fastapi import HTTPException

WEATHER = 'https://api.open-meteo.com/v1/forecast'
ICON = 'https://api.open-meteo.com/v1/dwd-icon'
logger = logging.getLogger('uvicorn.error')
WCS = 'https://maps.isric.org/mapserv'
# SoilGrids mapped integer values divided by documented conversion factors.
PROPERTIES = {'phh2o':(10,0,14), 'soc':(10,0,1000), 'nitrogen':(100,0,100)}
MOISTURE = ('soil_moisture_0_to_1cm','soil_moisture_1_to_3cm','soil_moisture_3_to_9cm','soil_moisture_9_to_27cm')
TEMP = 'soil_temperature_0cm'


def numeric(value, lo, hi):
    return type(value) in (int,float) and isfinite(value) and lo <= value <= hi


def _modeled_conditions(lat, lon, now, endpoint, model):
    response = weather_quota.get(endpoint, params={'latitude':lat,'longitude':lon,
        'hourly':','.join((*MOISTURE,TEMP)), 'forecast_days':1,'past_days':1,
        'timezone':'UTC','temperature_unit':'celsius'}, timeout=8)
    response.raise_for_status()
    data = response.json()
    hourly, units = data['hourly'],data['hourly_units']
    stamps = hourly['time']
    # Use the latest hourly model interval not later than now.
    candidates = [(datetime.fromisoformat(t).replace(tzinfo=timezone.utc),i) for i,t in enumerate(stamps)]
    eligible = [(t,i) for t,i in candidates if timedelta(0)<=now-t<=timedelta(hours=3)]
    if not eligible:
        raise ValueError('No recent model interval')
    stamp,i = max(eligible)
    values = {}
    for field in MOISTURE:
        arr=hourly.get(field,[])
        val=arr[i] if i<len(arr) else None
        values[field]=round(val*100,2) if units.get(field)=='m³/m³' and numeric(val,0,1) else None
    arr=hourly.get(TEMP,[])
    val=arr[i] if i<len(arr) else None
    values[TEMP]=val if units.get(TEMP)=='°C' and numeric(val,-80,100) else None
    return {'status':'available' if any(v is not None for v in values.values()) else 'unavailable',
            'time':stamp.isoformat(),'values':values,'model':model}


def modeled_conditions(lat, lon, now):
    # Try a dedicated global model if best-match data is missing.
    # Both are Open-Meteo services, not independent network providers.
    reason = 'no_recent_values'
    for endpoint,model in ((WEATHER,'Best match'),(ICON,'DWD ICON Global')):
        try:
            data=_modeled_conditions(lat,lon,now,endpoint,model)
            if data['status']=='available':
                return data
            reason='no_recent_values'
        except httpx.HTTPStatusError as exc:
            reason='http_'+str(exc.response.status_code)
            logger.warning('Soil weather model %s returned %s',model,reason)
            if exc.response.status_code in (401,403,429):
                break  # Avoid retrying quota or authorization failures.
        except (httpx.HTTPError,ValueError,KeyError,TypeError,IndexError,AttributeError,OverflowError) as exc:
            reason=type(exc).__name__
            logger.warning('Soil weather model %s failed (%s)',model,reason)
    return {'status':'unavailable','time':None,'values':{},'reason':reason}


def mapped_property(lat,lon,name):
    return _mapped_property(round(lat,4),round(lon,4),name)

@lru_cache(maxsize=512)
def _mapped_property(lat,lon,name):
    divisor,low,high=PROPERTIES[name]
    # WCS 1.0 accepts an EPSG:4326 bbox in lon/lat order. Request a tiny
    # area at the farm point, not a farm-boundary average.
    delta=.0015
    response=httpx.get(WCS,params={'map':f'/map/{name}.map','SERVICE':'WCS','VERSION':'1.0.0',
       'REQUEST':'GetCoverage','COVERAGE':f'{name}_0-5cm_mean','CRS':'EPSG:4326',
       'BBOX':f'{lon-delta:.6f},{lat-delta:.6f},{lon+delta:.6f},{lat+delta:.6f}',
       'WIDTH':1,'HEIGHT':1,'FORMAT':'GEOTIFF_INT16'},timeout=20)
    response.raise_for_status()
    if len(response.content)>256000:
        raise ValueError('Unexpected coverage size')
    with Image.open(BytesIO(response.content)) as image:
        if image.format!='TIFF' or image.size!=(1,1) or image.mode not in ('I','I;16','I;16B','I;16L','F'):
            raise ValueError('Unexpected coverage raster')
        raw=image.getpixel((0,0))
        nodata=image.tag_v2.get(42113)
        if nodata is not None:
            try:
                if raw==float(nodata): return None
            except (ValueError,TypeError): return None
        val=raw/divisor
        # Zero pH is not a meaningful prediction for agricultural soil.
        return round(val,3) if numeric(val,low,high) and (name!='phh2o' or val>0) else None


def safe_call(fn,*args):
    try:
        return fn(*args)
    except (httpx.HTTPError, ValueError, KeyError, TypeError, IndexError, AttributeError, OSError, OverflowError) as exc:
        logger.warning('Soil provider %s failed (%s)',fn.__name__,type(exc).__name__)
        return None


def outlook(farm, now=None):
    lat,lon=farm.get('latitude'),farm.get('longitude')
    if not farm.get('location_consent') or not numeric(lat,-90,90) or not numeric(lon,-180,180):
        raise HTTPException(409,'Save and consent to the farm location to view soil estimates.')
    now=now or datetime.now(timezone.utc)
    # Independent sources fail independently; no invented data.
    with ThreadPoolExecutor(max_workers=4) as pool:
        weather=pool.submit(safe_call,modeled_conditions,lat,lon,now)
        props={name:pool.submit(safe_call,mapped_property,lat,lon,name) for name in PROPERTIES}
        dynamic=weather.result() or {'status':'unavailable','time':None,'values':{}}
        values={name:future.result() for name,future in props.items()}
    return {'checked_at':now.isoformat(),'location':farm.get('location_name') or farm.get('district') or farm.get('name'),
            'weather':dynamic,'soilgrids':{'status':'available' if any(v is not None for v in values.values()) else 'unavailable',
             'depth_cm':'0–5','resolution_m':250,'values':values}}
