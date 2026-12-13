"""A local restore drill. Never reads a hosted backup or touches deployed storage."""
from contextlib import closing
import hashlib
import json
from pathlib import Path
import sqlite3

import pytest

from app.db import engine
from app.main import storage
from tests.test_doctor_api import send as upload
from tests.test_farmer_chat import send
from tests.test_platform import client, session
from tests.test_rescue import save


def test_restore_chat_plan_and_private_case_without_replacing_live_db(client, session, tmp_path, monkeypatch):
    if engine.dialect.name != 'sqlite':
        pytest.skip('This recovery drill targets the disposable SQLite backend')
    monkeypatch.setenv('MEDIA_BACKEND','local')
    plot = session['plot_id']
    plan = save(client,session)
    case = upload(client, plot).json()
    thread = send(client,'Should I sell now or wait?',plot_id=plot).json()
    name = Path(case['image_file']).name
    original = (storage/name).read_bytes()
    archive = tmp_path / 'snapshot.sqlite'
    with engine.connect() as connection, closing(sqlite3.connect(archive)) as copy:
        connection.connection.driver_connection.backup(copy)
    (tmp_path/name).write_bytes(original)
    # Restore into a different, empty database and check links without mutating the source.
    with closing(sqlite3.connect(archive)) as snapshot, closing(sqlite3.connect(':memory:')) as restored:
        snapshot.backup(restored)
        assert restored.execute('PRAGMA integrity_check').fetchone() == ('ok',)
        assert not restored.execute('PRAGMA foreign_key_check').fetchall()
        def payload(kind, key):
            row = restored.execute('SELECT payload FROM records WHERE owner_id=? AND plot_id=? AND kind=? AND id=?',
                                   (session['user_id'], plot, kind, key)).fetchone()
            return json.loads(row[0])
        assert payload('rescue_plan',plan['id'])['options'] == plan['options']
        assert payload('farmer_chat',thread['conversation_id'])['messages'] == thread['messages']
        archived_name = payload('case',case['id'])['image_file']
        assert name == archived_name
        assert hashlib.sha256((tmp_path/name).read_bytes()).digest() == hashlib.sha256(original).digest()
