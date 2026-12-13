"""Private Supabase media adapter, preserving local development behavior."""
import io
import os
import logging
from pathlib import Path
from urllib.parse import quote, urlsplit
import httpx
from fastapi import HTTPException

log = logging.getLogger(__name__)
MIME = {'.jpg': 'image/jpeg', '.mp4': 'video/mp4', '.webm': 'video/webm'}


def cloud_enabled():
    return os.getenv('MEDIA_BACKEND', 'local') == 'supabase'


def config():
    url = os.getenv('SUPABASE_URL', '').rstrip('/')
    secret = (os.getenv('SUPABASE_SECRET_KEY') or os.getenv('SUPABASE_SERVICE_ROLE_KEY', '')).strip()
    bucket = os.getenv('SUPABASE_MEDIA_BUCKET', 'agrosphere-private').strip()
    parsed = urlsplit(url)
    if parsed.scheme != 'https' or not parsed.hostname or parsed.path or parsed.query or parsed.fragment or parsed.username or not secret or not bucket or '/' in bucket:
        raise RuntimeError('Configure SUPABASE_URL, SUPABASE_SECRET_KEY and SUPABASE_MEDIA_BUCKET')
    headers = {'apikey': secret}
    if not secret.startswith('sb_secret_'):
        headers['Authorization'] = 'Bearer ' + secret
    return url + '/storage/v1', bucket, headers


def key_for(path, root):
    rel = Path(path).absolute().relative_to(Path(root).absolute())
    if '..' in rel.parts or len(rel.parts) not in (1, 2) or (len(rel.parts) == 2 and rel.parts[0] != 'marketplace'):
        raise ValueError('Invalid media path')
    return rel.as_posix()


def call(method, route, **kwargs):
    base, _, headers = config()
    try:
        return httpx.request(method, base + route, headers=headers, timeout=35, follow_redirects=False, **kwargs)
    except httpx.RequestError:
        raise HTTPException(503, 'Cloud media storage temporarily unavailable') from None


def checked(response):
    if not response.is_success:
        log.warning('Cloud storage request failed: HTTP %s', response.status_code)
        raise HTTPException(503, 'Cloud media storage temporarily unavailable')
    return response


def object_route(path, root, authenticated=False):
    _, bucket, _ = config()
    return '/object/' + ('authenticated/' if authenticated else '') + quote(bucket, safe='') + '/' + quote(key_for(path, root), safe='/')


def write_media(path, root, data):
    if not cloud_enabled():
        return Path(path).write_bytes(data)
    mime = MIME.get(Path(path).suffix.lower(), 'application/octet-stream')
    checked(call('POST', object_route(path, root), files={'file': (Path(path).name, data, mime)}))


def save_image(image, path, root, quality=90):
    if not cloud_enabled():
        image.save(path, 'JPEG', quality=quality)
        return
    buf = io.BytesIO()
    image.save(buf, 'JPEG', quality=quality)
    write_media(path, root, buf.getvalue())


def missing(response):
    if response.status_code == 404:
        return True
    if response.status_code == 400:
        try:
            return str(response.json().get('statusCode')) == '404'
        except (ValueError, AttributeError):
            pass
    return False


def exists(path, root):
    if not cloud_enabled():
        return Path(path).is_file()
    response = call('HEAD', object_route(path, root, True))
    if missing(response):
        return False
    checked(response)
    return True


def read_media(path, root):
    if not cloud_enabled():
        return Path(path).read_bytes()
    response = call('GET', object_route(path, root, True))
    if missing(response):
        raise FileNotFoundError('Media object missing')
    return checked(response).content


def delete_media(path, root):
    if not cloud_enabled():
        return Path(path).unlink(missing_ok=True)
    _, bucket, _ = config()
    checked(call('DELETE', '/object/' + quote(bucket, safe=''), json={'prefixes': [key_for(path, root)]}))


def cleanup_media(path, root):
    try:
        delete_media(path, root)
    except Exception:
        log.error('Failed to clean up an uncommitted media object: %s', key_for(path, root))


def probe(root):
    if cloud_enabled():
        _, bucket, _ = config()
        result = checked(call('GET', '/bucket/' + quote(bucket, safe=''))).json()
        if result.get('public') is not False:
            raise RuntimeError('Media bucket must be private')
    else:
        from uuid import uuid4
        path = root / ('.ready-' + uuid4().hex)
        path.write_text('ok', encoding='utf-8')
        path.unlink(missing_ok=True)
