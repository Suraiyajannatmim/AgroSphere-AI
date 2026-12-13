"""Account-level trials and payment intentions. No marketplace or payment writes."""
import json
import os
from datetime import timedelta
from decimal import Decimal, localcontext
from pathlib import Path
from typing import Annotated, Literal

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, ConfigDict, StrictBool
from sqlalchemy import select
from sqlalchemy.orm import Session

from . import areas, market_service, services
from .db import Record, User, get_db
from .farm_tools import Farmer
from .identity import require_user

router = APIRouter(prefix='/api/v1', tags=['Account plans and farm size'])
Db = Annotated[Session, Depends(get_db)]
Who = Annotated[User, Depends(require_user)]
ROLES = {'farmer', 'customer'}


@router.get('/locations/bangladesh')
def locations(user: Farmer, level: Literal['division','district','upazila','union'], parent: str | None = None):
    return areas.choices(level, parent)


def farmer_size(db, user):
    rows = db.scalars(select(Record.payload).where(Record.kind == 'plot', Record.owner_id == user.id))
    values = [Decimal(str(p['area_acres'])) for p in rows
              if p.get('active') is not False and p.get('status') not in ('archived', 'inactive', 'deleted')]
    with localcontext() as ctx:
        ctx.prec = 350
        total = sum(values, Decimal(0))
    size = None if not total else 'small' if total < 1 else 'medium' if total < 5 else 'large'
    return dict(acres=format(total, 'f'), classification=size, count=len(values))


@router.get('/farmer-size')
def size(user: Farmer, db: Db):
    return farmer_size(db, user)


def plans(role):
    metadata = json.loads(Path(__file__).with_name('plans.json').read_text(encoding='utf8'))[role]
    result = []
    for code in ('trial','standard','premium'):
        item = metadata[code]
        price = {'trial': 0, 'standard': 49, 'premium': 99}[code]
        if code != 'trial':
            raw = os.getenv(f'PLAN_{role.upper()}_{code.upper()}_BDT', '')
            if raw and not (raw.isascii() and raw.isdigit() and len(raw) <= 7 and int(raw) > 0):
                price = None
            elif raw:
                price = int(raw)
        result.append(dict(id=code, price_bdt=price, **item))
    return result


@router.get('/subscription/plans')
def public_plans(role: Literal['farmer', 'customer'] = 'farmer'):
    return dict(plans=plans(role), payments_enabled=False)


def status(db, user):
    if user.role not in ROLES:
        raise HTTPException(403, 'Account plan unavailable')
    row = db.get(Record, 'plan-' + user.id)
    data = row.payload if row else {}
    until = services.parse_iso_utc(data.get('trial_end'))
    state = ('active' if until > services.current_utc() else 'expired') if until else 'available'
    return dict(plans=plans(user.role), trial=state, trial_start=data.get('trial_start'), trial_end=until,
                active_plan='trial' if state == 'active' else None, preferred_plan=data.get('preferred'),
                payments_enabled=False)


class Trial(BaseModel):
    model_config = ConfigDict(extra='forbid')
    confirm: StrictBool


class Preference(BaseModel):
    model_config = ConfigDict(extra='forbid')
    plan: Literal['standard','premium']


@router.get('/subscription')
def subscription(user: Who, db: Db):
    return status(db, user)


def change(user, preferred=None):
    with market_service.transaction() as db:
        owner = market_service.actor(db, user, ROLES)
        key = 'plan-' + owner.id
        row = db.get(Record, key)
        if row is None:
            row = Record(id=key, owner_id=owner.id, kind='subscription', payload={})
            db.add(row)
        now = services.current_utc()
        if preferred:
            row.payload = {**row.payload, 'preferred': preferred}
        elif 'trial_start' in row.payload:
            raise HTTPException(409, 'Trial already used')
        else:
            row.payload = {**row.payload, 'trial_start': now.isoformat(),
                           'trial_end': (now + timedelta(days=30)).isoformat()}
        row.updated_at = now.isoformat()
        db.flush()
        return status(db, owner)


@router.post('/subscription/trial')
def trial(body: Trial, user: Who):
    if not body.confirm:
        raise HTTPException(422, 'Explicit confirmation required')
    return change(user)


@router.put('/subscription/preference')
def preference(body: Preference, user: Who):
    return change(user, body.plan)
