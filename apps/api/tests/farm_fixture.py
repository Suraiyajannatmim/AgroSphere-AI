"""Seed farm records only in the isolated API and browser test database."""
from uuid import uuid4

from pydantic import BaseModel, Field

from app.db import User
from app.main import Db, _prefs, add, audit, provenance, upsert_action
from app.market_auth import issue_session


class FarmFixture(BaseModel):
    name: str = Field(default='Demo farmer', min_length=1, max_length=80)


def seed_farm(body: FarmFixture, db: Db):
    user = User(
        name=body.name,
        email=f'{uuid4().hex}@example.test',
        is_demo=True,
        preferences={'language': 'en', 'theme': 'light', 'retraining_consent': False, 'selected_plot_id': None},
    )
    db.add(user)
    db.flush()
    farm = add(db, user, 'farm', dict(
        name='Gazipur Demo Farm',
        district='Gazipur',
        latitude=None,
        longitude=None,
        location_consent=False,
        meta=provenance(),
    ))
    plot = add(
        db,
        user,
        'plot',
        dict(farm_id=farm.id, name='Tomato plot · A', crop='tomato', area_acres='1.2', stage='Vegetative', low_lying=False, meta=provenance()),
        farm_id=farm.id,
    )
    for market, price in [('Gazipur demo wholesale', '42.00'), ('Dhaka demo wholesale', '46.00')]:
        add(db, user, 'price', dict(
            market=market,
            commodity='tomato',
            price=price,
            unit='BDT/kg',
            price_type='wholesale',
            grade='unspecified',
            observed_at='2026-11-15',
            meta=provenance(observed_at='2026-11-15'),
        ))
    upsert_action(db, user, plot.id, 'doctor', 'Start your first crop screening', 'Upload a clear tomato leaf photo. Review model evidence and uncertainty.', provenance())
    upsert_action(db, user, plot.id, 'flood', 'Review rain preparedness', 'Explore the clearly labeled simulated rain outlook.', provenance())
    upsert_action(db, user, plot.id, 'market', 'Compare selling options', 'Enter all costs before comparing synthetic market quotes.', provenance())
    user.preferences = {**_prefs(user), 'selected_plot_id': plot.id}
    audit(db, user, 'demo.created', farm.id)
    session = issue_session(db, user)
    db.commit()
    return dict(token=session['token'], user_id=user.id, plot_id=plot.id)
