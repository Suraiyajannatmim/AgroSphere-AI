"""Near-term farm weather warnings; forecasts, not official emergency warnings."""
import hashlib
import logging
from datetime import timedelta
from math import isfinite
from sqlalchemy import select
from . import services, weather_resilience, rain_alerts, market_service
from .db import Record, User, Session

log = logging.getLogger(__name__)

def valid(v):
    return type(v) in (int, float) and isfinite(v)

def hazards(data, now):
    meta = data.get('meta') or {}
    fetched = services.parse_iso_utc(meta.get('retrieved_at'))
    if (meta.get('mode') != 'LIVE' or meta.get('is_simulated') is not False
            or meta.get('freshness') != 'fresh' or not fetched
            or not -60 <= (now-fetched).total_seconds() <= 3600):
        return []
    out = []
    start = now.replace(minute=0,second=0,microsecond=0)
    indexed = {}
    for item in data.get('hourly', []):
        stamp = services.parse_iso_utc(item.get('time'))
        value = item.get('rain_mm')
        if stamp and valid(value) and value >= 0:
            indexed[stamp] = value
    vals = [indexed.get(start+timedelta(hours=i)) for i in range(6)]
    if all(v is not None for v in vals) and sum(vals) >= 30:
        out.append(('heavy_rain', f'Heavy rain forecast: {sum(vals):.1f} mm in 6 hours. Check drainage and avoid spraying.', f'ভারী বৃষ্টির পূর্বাভাস: ৬ ঘণ্টায় {sum(vals):.1f} মিমি। পানি নিষ্কাশন দেখুন, স্প্রে এড়িয়ে চলুন।'))
    c = data.get('conditions') or {}
    stamp = services.parse_iso_utc(c.get('time'))
    if stamp and abs((now-stamp).total_seconds()) <= 7200:
        wind, temp = c.get('wind_kmh'), c.get('temperature_c')
        if valid(wind) and wind >= 40:
            out.append(('strong_wind', f'Strong wind estimate: {wind:.0f} km/h. Secure crop supports and equipment.', f'দমকা/প্রবল বাতাসের ঝুঁকি: {wind:.0f} কিমি/ঘণ্টা। ফসলের খুঁটি ও সরঞ্জাম সুরক্ষিত করুন।'))
        if valid(temp) and temp >= 38:
            out.append(('heat', f'High temperature estimate: {temp:.0f} °C. Check crop water needs.', f'উচ্চ তাপমাত্রা: {temp:.0f}°C। ফসলের পানির প্রয়োজন পরীক্ষা করুন।'))
    return out

def run_once():
    with Session() as db:
        ids = list(db.scalars(select(Record.id).where(Record.kind == 'farm')))
    for farm_id in ids:
        try:
            with Session() as db:
                farm = db.get(Record, farm_id)
                if not farm or not rain_alerts.location(farm):
                    continue
                user = db.get(User, farm.owner_id)
                if not user or not user.is_active or user.role != 'farmer' or not rain_alerts.route(db,user)['enabled']:
                    continue
                point, version = rain_alerts.location(farm), farm.updated_at
            data = weather_resilience.forecast(*point, 6)
            now = services.current_utc()
            day = now.astimezone(rain_alerts.DHAKA).date().isoformat()
            source = (data.get('meta') or {}).get('source_name') or 'Weather forecast'
            with market_service.transaction() as db:
                farm = db.get(Record,farm_id)
                if not farm or farm.updated_at != version or rain_alerts.location(farm) != point:
                    continue
                user = db.get(User,farm.owner_id)
                if not user or not user.is_active or user.role != 'farmer' or not rain_alerts.route(db,user)['enabled']:
                    continue
                for kind,en,bn in hazards(data,now):
                    key = hashlib.sha256(f'weather:{user.id}:{farm_id}:{day}:{kind}'.encode()).hexdigest()
                    if db.get(Record,key):
                        continue
                    name = farm.payload.get('name','Farm')
                    db.add(Record(id=key,owner_id=user.id,farm_id=farm_id,kind='notification',
                        payload=dict(title=f'{name} · {en} · {source}',title_bn=f'{name} · {bn} · {source}',
                        read=False,type='weather_'+kind,delivery='in_app',forecast_date=day)))
        except Exception as exc:
            log.warning('Weather alert check failed: %s',type(exc).__name__)
