"""No external credentials or network needed."""
import httpx
import pytest
from PIL import Image
from fastapi import HTTPException
from app import media_storage as media
from app.cloud_config import validate_cloud


def test_local_media(tmp_path, monkeypatch):
    monkeypatch.setenv('MEDIA_BACKEND', 'local')
    p = tmp_path/'test.jpg'
    media.save_image(Image.new('RGB',(8,8)),p,tmp_path)
    assert media.exists(p,tmp_path)
    assert media.read_media(p,tmp_path).startswith(b'\xff\xd8')
    media.delete_media(p,tmp_path)
    assert not media.exists(p,tmp_path)
    media.probe(tmp_path)


def test_cloud_media(tmp_path, monkeypatch):
    for k,v in {'MEDIA_BACKEND':'supabase','SUPABASE_URL':'https://example.supabase.co','SUPABASE_SECRET_KEY':'sb_secret_test-only','SUPABASE_MEDIA_BUCKET':'private'}.items():
        monkeypatch.setenv(k,v)
    p=tmp_path/'marketplace'/'test.jpg'
    objects={}
    def request(method,url,**kw):
        assert kw['headers']=={'apikey':'sb_secret_test-only'}
        if url.endswith('/bucket/private'):
            return httpx.Response(200,json={'public':False})
        if method=='POST':
            assert url.endswith('/object/private/marketplace/test.jpg')
            objects['marketplace/test.jpg']=kw['files']['file'][1]
            return httpx.Response(200)
        if method=='DELETE':
            assert kw['json']=={'prefixes':['marketplace/test.jpg']}
            objects.pop('marketplace/test.jpg',None)
            return httpx.Response(200,json=[])
        assert url.endswith('/object/authenticated/private/marketplace/test.jpg')
        if 'marketplace/test.jpg' not in objects:
            return httpx.Response(404)
        return httpx.Response(200,content=objects['marketplace/test.jpg'] if method=='GET' else b'')
    monkeypatch.setattr(media.httpx,'request',request)
    media.probe(tmp_path)
    media.save_image(Image.new('RGB',(8,8)),p,tmp_path)
    assert not p.exists()
    assert media.exists(p,tmp_path)
    assert media.read_media(p,tmp_path).startswith(b'\xff\xd8')
    media.delete_media(p,tmp_path)
    assert not media.exists(p,tmp_path)
    with pytest.raises(FileNotFoundError):
        media.read_media(p,tmp_path)
    with pytest.raises(ValueError):
        media.key_for(tmp_path/'..'/'secret.jpg',tmp_path)


def test_cloud_failure_is_not_missing(tmp_path, monkeypatch):
    monkeypatch.setenv('MEDIA_BACKEND','supabase')
    monkeypatch.setenv('SUPABASE_URL','https://example.supabase.co')
    monkeypatch.setenv('SUPABASE_SECRET_KEY','sb_secret_test-only')
    monkeypatch.setattr(media.httpx,'request',lambda *a,**kw:httpx.Response(503))
    with pytest.raises(HTTPException) as exc:
        media.exists(tmp_path/'test.jpg',tmp_path)
    assert exc.value.status_code==503


def test_cloud_database_guard(monkeypatch):
    monkeypatch.setenv('HOSTING_TIER','cloud_demo')
    monkeypatch.delenv('DATABASE_URL',raising=False)
    with pytest.raises(RuntimeError,match='PostgreSQL'):
        validate_cloud()
    monkeypatch.setenv('DATABASE_URL','sqlite:///./local.db')
    with pytest.raises(RuntimeError,match='PostgreSQL'):
        validate_cloud()
