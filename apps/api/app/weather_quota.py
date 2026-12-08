"""Shared Open-Meteo quota protection for the hosted workspace."""
from collections import OrderedDict
from threading import Lock
from time import monotonic
from email.utils import parsedate_to_datetime
from datetime import datetime, timezone
import math
import os
import httpx

_lock=Lock()
_cache=OrderedDict()
_blocked_until=0.0

def _retry_delay(response):
    value=response.headers.get('retry-after','')
    try:
        seconds=float(value)
        if math.isfinite(seconds):return max(60,seconds)
    except ValueError:
        try:return max(60,(parsedate_to_datetime(value)-datetime.now(timezone.utc)).total_seconds())
        except (ValueError,TypeError,OverflowError):pass
    return 900

def get(url,*,params,timeout):
    global _blocked_until
    # Local research/test installations retain their original provider behavior.
    if os.getenv('HOSTING_TIER')!='cloud_demo':
        return httpx.get(url,params=params,timeout=timeout)
    key=(url,tuple(sorted(params.items())))
    with _lock:
        now=monotonic()
        item=_cache.get(key)
        if item and item[0]>now:
            _cache.move_to_end(key)
            return item[1]
        _cache.pop(key,None)
        if now<_blocked_until:
            return httpx.Response(429,headers={'Retry-After':str(max(1,math.ceil(_blocked_until-now)))},request=httpx.Request('GET',url))
        response=httpx.get(url,params=params,timeout=timeout)
        if response.status_code==429:
            _blocked_until=monotonic()+_retry_delay(response)
        elif response.status_code==200:
            _cache[key]=(monotonic()+1800,response)
            while len(_cache)>256:_cache.popitem(last=False)
        return response
