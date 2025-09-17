from fastapi import APIRouter, HTTPException, Query
import os
import urllib.parse

router = APIRouter()

MAX_FULL_BYTES = 200_000  # hard ceiling when full=true
DEFAULT_TRUNCATE = 3000

@router.get('/tasklog')
async def get_task_log(
    unique_extracted_files_dir: str,
    path: str = Query(..., description='Relative task_path returned in timeline (forward slashes).'),
    truncate: int = Query(DEFAULT_TRUNCATE, ge=500, le=50000),
    full: bool = False
):
    """Return (optionally truncated) content of a single task log file.
    Assumes extraction already performed (like /timeline). Does not rehydrate from redis.
    """
    # Decode URL encoded characters (e.g., %2F)
    decoded = urllib.parse.unquote(path)
    # Normalize separators and remove leading slashes
    cleaned = decoded.replace('\r','').replace('\n','').strip().lstrip('/').lstrip('\\')
    # Security: disallow traversal sequences
    if '..' in cleaned.split('/') or '..' in cleaned.split('\\'):
        raise HTTPException(status_code=400, detail='Invalid path')
    # Rebuild path using os.path.join then resolve real paths for safety
    rel_path = cleaned.replace('/', os.sep)
    base_abs = os.path.abspath(unique_extracted_files_dir)
    abs_path = os.path.abspath(os.path.join(base_abs, rel_path))
    if not abs_path.startswith(base_abs + os.sep) and abs_path != base_abs:
        raise HTTPException(status_code=400, detail='Invalid path')
    if not os.path.exists(abs_path):
        raise HTTPException(status_code=404, detail='Task log file not found')

    try:
        with open(abs_path, 'rb') as f:
            content_bytes = f.read(MAX_FULL_BYTES + 1 if full else truncate + 1)
    except UnicodeDecodeError:
        raise HTTPException(status_code=415, detail='File not decodable as UTF-8')
    except Exception:
        raise HTTPException(status_code=500, detail='Unable to read log file')

    truncated = False
    limit = MAX_FULL_BYTES if full else truncate
    if len(content_bytes) > limit:
        truncated = True
        content_bytes = content_bytes[:limit]

    try:
        text = content_bytes.decode('utf-8', errors='replace')
    except Exception:
        text = ''

    return {
        'path': path,
        'truncated': truncated,
        'bytes': len(content_bytes),
        'content': text
    }
