"""Rate-aware weather fallback. No interpolated rainfall or fabricated history."""
from collections import OrderedDict
from contextlib import contextmanager
from datetime import timedelta
from email.utils import parsedate_to_datetime
from math import isfinite
from threading import Lock, RLock
from time import monotonic
import httpx
from . import services as s

MET_URL='https://api.met.no/weatherapi/locationforecast/2.0/compact'
USER_AGENT='AgroSphereAI/1.0 (+https://github.com/ShishiMaru81/AI-BUILDERS-)'
_lock=RLock()
_cache=OrderedDict()
_open_backoff=0.0
_met_backoff=0.0
_pending = {}


@contextmanager
def _location_lock(key):
    """Coalesce requests for one provider and location without blocking other farms."""
    with _lock:
        gate, count = _pending.get(key, (Lock(), 0))
        _pending[key] = (gate, count + 1)
    try:
        with gate:
            yield
    finally:
        with _lock:
            count = _pending[key][1] - 1
            if count:
                _pending[key] = (gate, count)
            else:
                del _pending[key]

def valid(value,low,high):
    return type(value) in (int,float) and isfinite(value) and low<=value<=high

def cooldown(response):
    header=response.headers.get('retry-after','')
    try:
        seconds=float(header)
        if isfinite(seconds):return max(60,seconds)
    except ValueError:
        try:return max(60,(parsedate_to_datetime(header)-s.current_utc()).total_seconds())
        except (TypeError,ValueError,OverflowError):pass
    return 900

def remember(key,value,seconds):
    _cache[key]=(monotonic()+max(0,seconds),value)
    _cache.move_to_end(key)
    while len(_cache)>128:_cache.popitem(last=False)

def cached(key):
    value=_cache.get(key)
    if value and value[0]>monotonic():return value[1]
    _cache.pop(key,None)
    return None

def parse_met(payload,lat,lon,retrieved):
    props=payload['properties']
    units=props['meta']['units']
    if units.get('precipitation_amount')!='mm':raise ValueError('Unexpected MET rainfall units')
    current=s.current_utc().replace(minute=0,second=0,microsecond=0)
    indexed={}
    for item in props['timeseries']:
        stamp=s.parse_iso_utc(item['time'])
        if stamp is None or stamp in indexed:raise ValueError('Invalid MET forecast timestamp')
        indexed[stamp]=item['data']
    start=current if current in indexed else current+timedelta(hours=1)
    hourly=[]
    for i in range(72):
        stamp=start+timedelta(hours=i)
        point=indexed.get(stamp,{})
        rain=point.get('next_1_hours',{}).get('details',{}).get('precipitation_amount')
        if not valid(rain,0,1000):break
        hourly.append({'time':stamp.isoformat(),'rain_mm':rain})
    if not hourly:raise ValueError('MET hourly forecast unavailable')
    end=start+timedelta(hours=len(hourly))
    details=indexed[start].get('instant',{}).get('details',{})
    conditions={'time':start.isoformat()}
    for key,name,unit,low,high,scale in (
        ('air_temperature','temperature_c','celsius',-100,70,1),
        ('relative_humidity','humidity_pct','%',0,100,1),
        ('wind_speed','wind_kmh','m/s',0,140,3.6)):
        if units.get(key)==unit and valid(details.get(key),low,high):conditions[name]=round(details[key]*scale,2)
    meta=s.provenance('LIVE','MET Norway',source_url='https://api.met.no/',valid_from=start.isoformat(),valid_until=end.isoformat())
    meta.update(source_type='forecast',freshness='fresh',retrieved_at=retrieved,issued_at=props['meta'].get('updated_at'),
                attribution='MET Norway · CC BY 4.0',quality_flags=['historical_rain_unavailable','forecast_conditions'])
    return dict(hourly=hourly,recent_rain={'as_of':start.isoformat(),'last_24h_mm':None,'last_7d_mm':None},
        conditions=conditions if len(conditions)>1 else None,meta=meta,location={'lat':lat,'lon':lon},
        valid_from=start.isoformat(),valid_until=end.isoformat())

def met_forecast(lat,lon):
    global _met_backoff
    key=('met',round(lat,4),round(lon,4))
    with _location_lock(key):
        with _lock:
            item=cached(key)
            blocked = monotonic() < _met_backoff
        if item:return parse_met(item[0],lat,lon,item[1])
        if blocked:raise ValueError('MET temporarily rate limited')
        response=httpx.get(MET_URL,params={'lat':key[1],'lon':key[2]},headers={'User-Agent':USER_AGENT,'Accept':'application/json'},timeout=12)
        if response.status_code in (429,403):
            with _lock:
                _met_backoff=max(_met_backoff, monotonic()+cooldown(response))
        response.raise_for_status()
        data=response.json()
        retrieved=s.iso_now()
        # Respect provider expiry and reuse its full time series, not shifted totals.
        ttl=600
        try:ttl=max(ttl,(parsedate_to_datetime(response.headers['expires'])-s.current_utc()).total_seconds())
        except (KeyError,ValueError,TypeError,OverflowError):pass
        result=parse_met(data,lat,lon,retrieved)
        with _lock:
            remember(key,(data,retrieved),ttl)
        return result

def forecast(lat,lon,horizon):
    global _open_backoff
    key=('open',lat,lon,s.current_utc().replace(minute=0,second=0,microsecond=0))
    with _location_lock(key):
        with _lock:
            primary=cached(key)
            blocked = monotonic() < _open_backoff
        if primary and len(primary['hourly'])>=horizon:return primary
        if not blocked and not primary:
            try:
                primary=s.OpenMeteoProvider().forecast(lat,lon)
                with _lock:
                    remember(key,primary,600)
                if len(primary['hourly'])>=horizon:return primary
            except httpx.HTTPStatusError as exc:
                if exc.response.status_code==429:
                    with _lock:
                        _open_backoff=max(_open_backoff, monotonic()+cooldown(exc.response))
            except (httpx.HTTPError,ValueError,KeyError,TypeError,IndexError,AttributeError):pass
    backup=met_forecast(lat,lon)
    if len(backup['hourly'])<horizon:raise ValueError('Requested forecast window unavailable')
    return backup
