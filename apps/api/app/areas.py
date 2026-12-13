"""Pinned nuhil/bangladesh-geocode snapshot, see bangladesh.LICENSE."""
import json
from functools import lru_cache
from pathlib import Path
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, model_validator

LEVELS = ('division', 'district', 'upazila', 'union')


@lru_cache(maxsize=1)
def catalog():
    return json.loads(Path(__file__).with_name('bangladesh.json').read_text(encoding='utf8'))


@lru_cache(maxsize=1)
def district_points():
    return json.loads(Path(__file__).with_name('district_points.json').read_text(encoding='utf8'))


def district_reference(farm):
    """Only use a public district point, never an unconsented farm pin."""
    if (farm.get('country') or '').strip().casefold() not in ('', 'bd', 'bangladesh', 'বাংলাদেশ'):
        return None
    key = (farm.get('area') or {}).get('district')
    if not key:
        name = (farm.get('district') or '').strip().casefold()
        key = next((k for k, (_, en, bn) in catalog()['district'].items()
                    if name in (en.casefold(), bn)), None)
    return district_points().get(key)


class Area(BaseModel):
    model_config = ConfigDict(extra='forbid')
    division: str
    district: str | None = None
    upazila: str | None = None
    union: str | None = None
    ward: str | None = Field(default=None, pattern=r'^[1-9][0-9]{0,2}$')

    @model_validator(mode='after')
    def hierarchy(self):
        parent = None
        for level in LEVELS:
            key = getattr(self, level)
            if key is not None:
                row = catalog()[level].get(key)
                if not row or row[0] != parent:
                    raise ValueError('Invalid administrative hierarchy')
            parent = key
        if self.ward and not self.union:
            raise ValueError('Choose a union before entering a ward')
        return self

    def district_name(self):
        if self.district:
            return catalog()['district'][self.district][1]
        return None


def choices(level: Literal['division','district','upazila','union'], parent: str | None = None):
    return sorted([dict(id=key, en=name, bn=bn or name)
                   for key, (parent_id, name, bn) in catalog()[level].items() if parent_id == parent],
                  key=lambda row: row['en'])
