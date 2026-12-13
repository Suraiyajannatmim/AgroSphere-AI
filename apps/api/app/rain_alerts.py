"""Rain notification preferences and signed-out checks using FloodCrop intervals."""
import hashlib
import math
import os
from datetime import datetime, time, timedelta
from typing import Literal

import httpx
from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, ConfigDict, StrictBool
from sqlalchemy import select

from . import contact_codes, delivery, market_service, services
from .db import Record, Session, SignupIdentity, User
from .farm_tools import Db, Farmer, DHAKA

router = APIRouter(prefix='/api/v1/rain', tags=['Rain alerts'])


class Preferences(BaseModel):
    model_config = ConfigDict(extra='forbid')
    enabled: StrictBool
    external: StrictBool
    locale: Literal['en','bn']


def settings(db, user, create=False):
    key = 'rain-settings-' + user.id
    row = db.get(Record, key)
    if not row and create:
        row = Record(id=key, kind='rain_settings', owner_id=user.id, payload={})
        db.add(row)
    return row


def location(farm):
    p = farm.payload
    point = (p.get('latitude'), p.get('longitude'))
    if p.get('location_consent') is True and all(
            type(v) in (int, float) and math.isfinite(v) and abs(v) <= bound
            for v, bound in zip(point, (90, 180))):
        return point
    return None


def route(db, user):
    row = settings(db, user)
    prefs = row.payload if row else {}
    contact = contact_codes.destination(user)
    channel = user.last_login_channel if contact else None
    mode = delivery.mode(channel)
    identity = db.get(SignupIdentity, user.id)
    # A legacy verified flag is unambiguous only for single-contact accounts.
    verified = bool(contact and identity and identity.contact_verified and not (user.phone and user.email))
    if mode != 'off':
        verified = verified or prefs.get('verified') == contact_codes.fingerprint(contact)
    return dict(enabled=prefs.get('enabled', True), external=prefs.get('external', False),
                locale=prefs.get('locale', (user.preferences or {}).get('language','en')),
                channel=channel, mode=mode, verified=verified)


@router.get('/settings')
def get_settings(user: Farmer, db: Db):
    farms = list(db.scalars(select(Record).where(Record.kind == 'farm', Record.owner_id == user.id)))
    return dict(**route(db, user), farms=len(farms),
                missing=[f.payload['name'] for f in farms if not location(f)])


@router.put('/settings')
def save_settings(user: Farmer, body: Preferences):
    with market_service.transaction() as db:
        actor = market_service.actor(db, user, {'farmer'})
        current = route(db, actor)
        if body.external and (not body.enabled or not current['verified'] or current['mode'] == 'off'):
            raise HTTPException(409, 'Verify a configured channel first')
        row = settings(db, actor, create=True)
        row.payload = {**row.payload, **body.model_dump()}
        row.updated_at = services.iso_now()
    return body


def tomorrow_mm(forecast, day, now):
    meta = forecast.get('meta') or {}
    fetched = services.parse_iso_utc(meta.get('retrieved_at'))
    if (meta.get('mode') != 'LIVE' or meta.get('is_simulated') is not False
            or meta.get('freshness') != 'fresh' or not fetched
            or not -60 <= (now - fetched).total_seconds() <= 3600):
        return None
    start = datetime.combine(day, time.min, tzinfo=DHAKA)
    end = start + timedelta(days=1)
    valid = services.parse_iso_utc(forecast.get('valid_until') or meta.get('valid_until'))
    if valid and valid < end:
        return None
    values = {}
    for item in forecast['hourly']:
        stamp = services.parse_iso_utc(item['time'])
        if stamp and start <= stamp < end:
            value = item.get('rain_mm')
            if (stamp in values or stamp.minute or stamp.second or stamp.microsecond
                    or type(value) not in (int, float) or not math.isfinite(value) or value < 0):
                return None
            values[stamp] = value
    if len(values) == 24:
        return math.fsum(values.values())
    return None


def due(p, now):
    return p.get('attempts', 0) < 3 and (not p.get('after') or services.parse_iso_utc(p['after']) <= now)


def delay(attempts, now):
    return (now + timedelta(minutes=5 * attempts)).isoformat()


def dispatch(key, now):
    # Claim before network I/O. An uncertain submission is never blindly retried.
    with market_service.transaction() as db:
        row = db.get(Record, key)
        if not row or row.kind != 'notification':
            return
        p = row.payload
        if p['delivery'] not in ('pending', 'retry') or not due(p, now):
            return
        user = db.get(User, row.owner_id)
        farm = db.get(Record, row.farm_id)
        if (not user or not user.is_active or user.role != 'farmer' or not farm
                or farm.owner_id != user.id or not location(farm) or p['location_version'] != farm.updated_at
                or now.astimezone(DHAKA).date().isoformat() != p['check_date']
                or (now - services.parse_iso_utc(p['retrieved_at'])).total_seconds() > 3600):
            row.payload = {**p, 'delivery':'skipped'}
            return
        pref = route(db, user)
        if not (pref['enabled'] and pref['external'] and pref['channel']):
            row.payload = {**p, 'delivery':'in_app'}
            return
        if not pref['verified'] or pref['mode'] == 'off' or (p.get('channel') and p['channel'] != pref['channel']):
            row.payload = {**p, 'delivery':'unavailable'}
            return
        channel = pref['channel']
        contact = contact_codes.destination(user)
        attempts = p['attempts'] + 1
        row.payload = {**p, 'channel':channel, 'delivery':'submitting', 'attempts':attempts}
        message = p['title_bn' if pref['locale'] == 'bn' else 'title']
    result = delivery.deliver(channel, contact, 'AgroSphere · Open-Meteo', message)
    if result == 'retry' and attempts >= 3:
        result = 'failed'
    with market_service.transaction() as db:
        row = db.get(Record, key)
        if row:
            row.payload = {**row.payload, 'delivery':result, 'after':delay(attempts, now) if result == 'retry' else None}


def inspect_farm(farm_id, now, threshold, provider):
    day = now.astimezone(DHAKA).date() + timedelta(days=1)
    check_key = 'rain-check-' + farm_id
    with Session() as db:
        farm = db.get(Record, farm_id)
        if not farm or not location(farm):
            return
        owner = db.get(User, farm.owner_id)
        if not owner or owner.role != 'farmer' or not owner.is_active or not route(db, owner)['enabled']:
            return
        point, version = location(farm), farm.updated_at
        key = hashlib.sha256(f'rain:{owner.id}:{farm.id}:{day}'.encode()).hexdigest()
        check = db.get(Record, check_key)
        last = check.payload if check and check.payload['day'] == str(day) and check.payload['version'] == version else {}
        notified = db.get(Record, key) is not None
        if not notified and (last.get('done') or not due(last, now)):
            return
    if notified:
        return dispatch(key, now)
    try:
        data = provider.forecast(*point)
        amount = tomorrow_mm(data, day, now)
    except (httpx.HTTPError, TypeError, KeyError, ValueError, AttributeError, OSError):
        amount = None
    with market_service.transaction() as db:
        farm = db.get(Record, farm_id)
        if not farm or location(farm) != point or farm.updated_at != version or db.get(Record, key):
            return
        user = db.get(User, farm.owner_id)
        if not user or not user.is_active or user.role != 'farmer' or not route(db, user)['enabled']:
            return
        attempts = last.get('attempts', 0) + 1
        state = db.get(Record, check_key)
        if not state:
            state = Record(id=check_key, owner_id=user.id, kind='rain_check', farm_id=farm_id)
            db.add(state)
        state.payload = dict(day=str(day), version=version, attempts=attempts, done=amount is not None,
                             after=delay(attempts, now))
        if amount is None or amount < threshold:
            return
        name = farm.payload['name']
        mm = f'{amount:g}'
        title = f'{name} · Rain is expected tomorrow ({day}), {mm} mm · Open-Meteo'
        bn = f'{name} · আগামীকাল ({day}) বৃষ্টির সম্ভাবনা, {mm} মিমি · Open-Meteo'
        db.add(Record(id=key, owner_id=user.id, farm_id=farm_id, kind='notification',
                      payload=dict(title=title, title_bn=bn, read=False, type='rain_tomorrow',
                                   forecast_date=str(day), check_date=str(day-timedelta(days=1)),
                                   retrieved_at=data['meta']['retrieved_at'], location_version=version,
                                   amount_mm=amount, delivery='pending', attempts=0)))
    dispatch(key, now)


def run_once(now=None, provider=None):
    fixed = now
    now = fixed or services.current_utc()
    check_time = datetime.strptime(os.getenv('RAIN_CHECK_TIME','08:00'), '%H:%M').time()
    threshold = float(os.getenv('RAIN_MIN_MM','1'))
    if not math.isfinite(threshold) or threshold <= 0:
        raise ValueError('RAIN_MIN_MM must be positive')
    if now.astimezone(DHAKA).time() < check_time:
        return
    with Session() as db:
        ids = list(db.scalars(select(Record.id).where(Record.kind == 'farm')))
    for key in ids:
        current = fixed or services.current_utc()
        if current.astimezone(DHAKA).date() != now.astimezone(DHAKA).date():
            break
        inspect_farm(key, current, threshold, provider or services.OpenMeteoProvider())
