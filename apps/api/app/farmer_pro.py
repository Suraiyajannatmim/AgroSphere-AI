"""Free, opt-in Farmer Pro membership. No payment methods or renewal jobs."""
from datetime import timedelta
from decimal import Decimal
from typing import Annotated

from fastapi import APIRouter, Depends
from pydantic import BaseModel, ConfigDict, StrictBool
from sqlalchemy import select
from sqlalchemy.orm import Session

from . import farm_tools, market_service
from .db import Record, get_db, now

router = APIRouter(prefix='/api/v1/farmer-pro', tags=['Farmer Pro'])
Db = Annotated[Session, Depends(get_db)]
KIND = 'farmer_pro_free'


class Membership(BaseModel):
    model_config = ConfigDict(extra='forbid')
    active: StrictBool


def membership(db, user):
    return db.scalar(select(Record).where(Record.kind == KIND, Record.owner_id == user.id))


def cash_summary(db, user):
    """Aggregate only this farmer's current plots and dated ledger entries."""
    end = farm_tools._today()
    start = end - timedelta(days=29)
    plots = db.execute(select(Record.id, Record.payload).where(
        Record.kind == 'plot', Record.owner_id == user.id).order_by(Record.created_at, Record.id))
    names = {key: plot['name'] for key, plot in plots}
    totals = {key: {'receipt': Decimal(0), 'expense': Decimal(0), 'entries': 0} for key in names}
    entries = db.execute(select(Record.plot_id, Record.payload).where(
        Record.kind == 'farm_ledger', Record.owner_id == user.id,
        Record.payload['date'].as_string().between(start.isoformat(), end.isoformat())))
    for key, entry in entries:
        if key in totals:
            totals[key][entry['kind']] += Decimal(entry['amount_bdt'])
            totals[key]['entries'] += 1

    def summary(receipt, expense, entries):
        return dict(receipts=f'{receipt:.2f}', expenses=f'{expense:.2f}',
                    net=f'{receipt-expense:.2f}', entries=entries)

    overall = {k: sum(row[k] for row in totals.values()) for k in ('receipt', 'expense', 'entries')}
    return dict(start=start, end=end, total=summary(**overall), plots=[
        dict(id=key, name=names[key], **summary(**row)) for key, row in totals.items() if row['entries']])


@router.get('')
def get_membership(user: farm_tools.Farmer, db: Db):
    record = membership(db, user)
    return dict(active=bool(record), plan='free', joined_at=record.created_at if record else None,
                summary=cash_summary(db, user) if record else None)


@router.put('')
def set_membership(body: Membership, user: farm_tools.Farmer, db: Db):
    db.commit()
    # Serialize repeat requests with account erasure and other farm writes.
    with market_service.transaction() as tx:
        actor = market_service.actor(tx, user, {'farmer'})
        record = membership(tx, actor)
        if body.active and not record:
            tx.add(Record(owner_id=actor.id, kind=KIND, created_at=now(), payload={'plan': 'free'}))
        elif not body.active and record:
            tx.delete(record)
    return {'active': body.active, 'plan': 'free'}
