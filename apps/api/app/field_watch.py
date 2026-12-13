"""Private field boundaries, work requests, reports and authorized imagery."""
import base64
from datetime import datetime, timedelta, timezone
from hashlib import sha256
from typing import Annotated, Literal

from fastapi import APIRouter, HTTPException, Query, Response
from pydantic import BaseModel, ConfigDict, Field, model_validator
from shapely.geometry import Polygon, mapping
from sqlalchemy import select

from .db import Record, now, uid
from .farm_tools import Db, Farmer, _plot_context
from .market_service import actor, transaction
from .services import parse_iso_utc

router = APIRouter(prefix='/api/v1/plots', tags=['Field Watch'])
BOUNDARY = 'field_watch'
OBSERVATION = 'field_watch_observation'
REPORT = 'field_watch_report'
RECORD_KINDS = (BOUNDARY, OBSERVATION, REPORT)
PRIVATE_FIELDS = {'grid', 'natural', 'ndvi', 'corners', 'shape', 'interior', 'decline'}


def record_key(*parts):
    return sha256('|'.join(map(str, parts)).encode()).hexdigest()[:32]


class BoundaryInput(BaseModel):
    model_config = ConfigDict(extra='forbid', allow_inf_nan=False)
    vertices: Annotated[list[tuple[float, float]], Field(min_length=3, max_length=50)]
    enabled: bool

    @model_validator(mode='after')
    def validate_boundary(self):
        vertices = tuple((round(lon, 7), round(lat, 7)) for lon, lat in self.vertices)
        for lon, lat in vertices:
            if not 88 <= lon <= 93 or not 20 <= lat <= 27:
                raise ValueError('Draw the plot within the Bangladesh service area.')
        poly = Polygon(vertices)
        left, bottom, right, top = poly.bounds
        if len(set(vertices)) != len(vertices) or not poly.is_valid or poly.area <= 0:
            raise ValueError('Draw a boundary with distinct corners and no crossings.')
        if right - left > .03 or top - bottom > .03:
            raise ValueError('Outline a single crop plot within a roughly 3 km span.')
        # Store a stable ring for equivalent drawings, regardless of start corner or direction.
        self.vertices = list(mapping(poly.normalize())['coordinates'][0][:-1])
        return self


def boundary(db, plot_id):
    return db.get(Record, record_key(BOUNDARY, plot_id))


def rows(db, plot, kind, limit):
    return list(db.scalars(select(Record).where(
        Record.kind == kind, Record.owner_id == plot.owner_id, Record.plot_id == plot.id,
    ).order_by(Record.created_at.desc(), Record.id.desc()).limit(limit)))


def insert(db, plot, kind, key, data, source=None):
    record = Record(id=key, kind=kind, owner_id=plot.owner_id, plot_id=plot.id,
                    farm_id=plot.payload['farm_id'], source_record_id=source, payload=data)
    db.add(record)
    return record


def monitoring_state(db, plot, settings, current=None):
    """Separate worker activity from image freshness. Only use the current boundary."""
    current = current or datetime.now(timezone.utc)
    if not settings.get('enabled'):
        return {'state':'disabled', 'captured_at':None}
    timestamp = Record.payload['captured_at'].as_string()
    latest = db.scalar(select(timestamp).where(
        Record.owner_id == plot.owner_id, Record.plot_id == plot.id, Record.kind == OBSERVATION,
        Record.payload['version'].as_string() == settings['version'],
        Record.payload['status'].as_string() == 'ready',
    ).order_by(timestamp.desc()).limit(1))
    checked = parse_iso_utc(settings.get('last_checked'))
    enabled = parse_iso_utc(settings.get('enabled_at'))
    captured = parse_iso_utc(latest)
    if settings.get('status') == 'provider_error':
        state = 'provider_error'
    elif not checked or (enabled and checked < enabled):
        state = 'overdue' if enabled and current - enabled > timedelta(hours=48) else 'pending'
    elif not timedelta(0) <= current - checked <= timedelta(hours=48):
        state = 'overdue'
    elif settings.get('status') != 'ready':
        state = settings.get('status') or 'pending'
    elif not captured or captured > checked or current - captured > timedelta(days=7):
        state = 'stale_scene'
    elif plot.payload.get('sowing_date') and latest[:10] < plot.payload['sowing_date']:
        state = 'before_sowing'
    else:
        state = 'recent'
    return {'state':state, 'captured_at':latest, 'last_checked':settings.get('last_checked')}


def public_observation(record):
    payload = record.payload
    comparison = payload.get('comparison')
    return {
        'id': record.id,
        **{key: value for key, value in payload.items() if key not in PRIVATE_FIELDS and key != 'comparison'},
        'corners': payload.get('corners'),
        'comparison': ({**{key: value for key, value in comparison.items() if key != 'decline'},
                        'highlight': bool(comparison.get('decline'))} if comparison else None),
    }


@router.get('/{plot_id}/field-watch')
def field_watch(plot_id: str, user: Farmer, db: Db,
                focus: Annotated[str | None, Query(pattern=r'^[0-9a-f]{32}$')] = None):
    plot, _ = _plot_context(db, user, plot_id)
    config = boundary(db, plot.id)
    if config is None:
        return {'boundary': None, 'observations': [], 'reports': []}
    payload = config.payload
    observations = sorted((public_observation(item) for item in rows(db, plot, OBSERVATION, 90)
                           if item.payload['status'] == 'ready'), key=lambda item: item['captured_at'], reverse=True)[:35]
    reports = [{'id': item.id, **item.payload} for item in rows(db, plot, REPORT, 26)]

    def add_observation(record):
        if record.kind == OBSERVATION and record.payload['status'] == 'ready':
            if not any(item['id'] == record.id for item in observations):
                observations.append(public_observation(record))
            baseline_id = (record.payload.get('comparison') or {}).get('with_id')
            if baseline_id and not any(item['id'] == baseline_id for item in observations):
                baseline = db.get(Record, baseline_id)
                if baseline and (baseline.kind, baseline.owner_id, baseline.plot_id) == (OBSERVATION, user.id, plot.id):
                    observations.append(public_observation(baseline))

    focused = db.get(Record, focus) if focus else None
    if focused and (focused.owner_id, focused.plot_id) == (user.id, plot.id):
        if focused.kind == REPORT:
            if not any(item['id'] == focus for item in reports):
                reports.append({'id': focus, **focused.payload})
            linked = db.get(Record, focused.source_record_id) if focused.source_record_id else None
            if linked and (linked.owner_id, linked.plot_id) == (user.id, plot.id):
                add_observation(linked)
        else:
            add_observation(focused)
    return {
        'boundary': {key: payload.get(key) for key in (
            'vertices', 'enabled', 'version', 'last_checked', 'status', 'requested_at', 'next_report_at',
        )},
        'observations': observations,
        'monitoring': monitoring_state(db, plot, payload),
        'reports': reports,
    }


@router.put('/{plot_id}/field-watch')
def save_boundary(plot_id: str, body: BoundaryInput, user: Farmer):
    with transaction() as db:
        plot, _ = _plot_context(db, actor(db, user, {'farmer'}), plot_id)
        record = boundary(db, plot.id)
        existing = record.payload if record else {}
        # JSON round trips tuples as lists on both supported database engines.
        vertices = [list(pair) for pair in body.vertices]
        changed = existing.get('vertices') != vertices
        was_enabled = existing.get('enabled', False)
        timestamp = now()
        payload = {**existing, 'vertices': vertices, 'enabled': body.enabled}
        if changed:
            payload.update(version=uid(), status='pending', last_checked=None, claim=None, lease_until=None)
        if body.enabled and (changed or not was_enabled):
            payload.update(enabled_at=timestamp if not was_enabled else existing['enabled_at'], requested_at=timestamp)
            if not was_enabled:
                payload['next_report_at'] = (parse_iso_utc(timestamp) + timedelta(days=7)).isoformat()
        if not body.enabled:
            payload.update(requested_at=None, claim=None, lease_until=None)
        if record is None:
            insert(db, plot, BOUNDARY, record_key(BOUNDARY, plot.id), payload)
        else:
            record.payload, record.updated_at = payload, timestamp
    return {'ok': True}


@router.post('/{plot_id}/field-watch/check', status_code=202)
def request_check(plot_id: str, user: Farmer):
    with transaction() as db:
        plot, _ = _plot_context(db, actor(db, user, {'farmer'}), plot_id)
        config = boundary(db, plot.id)
        if config is None or not config.payload.get('enabled'):
            raise HTTPException(409, 'Enable Field Watch before checking for images.')
        current = parse_iso_utc(now())
        latest = parse_iso_utc(config.payload.get('last_checked'))
        if latest and current - latest < timedelta(minutes=10):
            raise HTTPException(429, 'The field was checked recently. Try again in ten minutes.')
        if not config.payload.get('requested_at'):
            config.payload = {**config.payload, 'requested_at': current.isoformat()}
    return {'queued': True}


@router.get('/{plot_id}/field-watch/images/{observation_id}/{layer}')
def image(plot_id: str, observation_id: str, layer: Literal['natural', 'ndvi', 'decline'], user: Farmer, db: Db):
    plot, _ = _plot_context(db, user, plot_id)
    record = db.get(Record, observation_id)
    if record is None or (record.kind, record.owner_id, record.plot_id) != (OBSERVATION, user.id, plot.id):
        raise HTTPException(404, 'Image unavailable')
    data = (record.payload.get('comparison') or {}).get('decline') if layer == 'decline' else record.payload.get(layer)
    if not data:
        raise HTTPException(404, 'Image unavailable')
    return Response(base64.b64decode(data), media_type='image/png', headers={'Cache-Control': 'private, no-store'})
