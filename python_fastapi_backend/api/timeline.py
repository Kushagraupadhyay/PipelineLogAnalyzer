from fastapi import APIRouter, HTTPException
from datetime import datetime
import os
import logging
from typing import List, Dict, Any, Optional
from utils.dataFetch_cleanup import retrieve_and_extract_file_from_redis

router = APIRouter()

EXCLUDE_PATTERNS = ["__MACOSX", "initializeLog.txt", "Agent Diagnostic Logs", "Report build status"]
ERROR_MARKERS = ['##[error]', '##[critical]']
SKIP_MARKERS = ['Skipping step due to condition evaluation']


def _derive_status(lines: List[str]) -> str:
    for line in lines:
        if any(marker in line for marker in ERROR_MARKERS):
            return 'Failed'
        if any(m.lower() in line.lower() for m in SKIP_MARKERS):
            return 'Skipped'
    return 'Success'


def _parse_time_fragment(fragment: str) -> Optional[datetime]:
    fragment = fragment[:23].strip()
    try:
        return datetime.strptime(fragment, "%Y-%m-%dT%H:%M:%S.%f")
    except Exception:
        return None


def calculate_file_time_difference(unique_extracted_files_dir: str) -> Dict[str, Any]:
    tasks: List[Dict[str, Any]] = []

    for root, _, files in os.walk(unique_extracted_files_dir):
        sorted_files = sorted(
            files,
            key=lambda x: int(x.split('_')[0]) if x.split('_')[0].isdigit() else float('inf')
        )
        for each_filename in sorted_files:
            file_path = os.path.join(root, each_filename)
            if any(pat in file_path for pat in EXCLUDE_PATTERNS) or file_path.endswith('.yaml'):
                continue
            try:
                with open(file_path, 'r', encoding='utf-8') as f:
                    lines = f.readlines()
                if not lines:
                    continue

                status = _derive_status(lines)

                # If failed or skipped we still attempt to capture available times but allow None
                start_time = _parse_time_fragment(lines[0])
                end_time = _parse_time_fragment(lines[-1]) if status == 'Success' and len(lines) > 1 else _parse_time_fragment(lines[-1])

                duration_seconds: Optional[float] = None
                if status == 'Success' and start_time and end_time:
                    duration_seconds = (end_time - start_time).total_seconds()

                relative_path = file_path.split(unique_extracted_files_dir, 1)[1].lstrip(os.sep)
                # Derive stage as the first directory segment (if any)
                stage = relative_path.split(os.sep)[0] if os.sep in relative_path else ''

                tasks.append({
                    'task_path': relative_path.replace('\\', '/'),
                    'file_name': each_filename,
                    'stage': stage,
                    'status': status,
                    'start': start_time.isoformat() if start_time else None,
                    'end': end_time.isoformat() if end_time else None,
                    'duration_seconds': duration_seconds
                })
            except ValueError as e:
                logging.error(f"Value error reading file {file_path}: {e}")
                continue
            except Exception as e:
                logging.error(f"Unexpected error parsing {file_path}: {e}")
                raise HTTPException(status_code=500, detail="Internal server error parsing timeline")

    # If there are nested stage directories, we can optionally suppress root-level aggregate log files.
    # Heuristic: collect all top-level directory names; if more than 0 unique stage names AND there exist
    # files directly at the root (stage=='') whose filenames look like overall aggregate (contain 'job' or 'step' generic markers),
    # we skip counting the root stage separately.
    has_nested = any(os.path.isdir(os.path.join(unique_extracted_files_dir, d)) for d in os.listdir(unique_extracted_files_dir) if not d.startswith('.'))
    if has_nested:
        # Filter out tasks that have empty stage IF there are also non-empty stages.
        non_empty_stage_exists = any(t['stage'] for t in tasks)
        if non_empty_stage_exists:
            tasks = [t for t in tasks if t['stage']]

    # Stage aggregation
    stages: Dict[str, Dict[str, Any]] = {}
    for t in tasks:
        stage_key = t['stage'] or 'root'
        st = stages.setdefault(stage_key, {
            'stage': stage_key,
            'task_count': 0,
            'failed_count': 0,
            'skipped_count': 0,
            'success_count': 0,
            'total_duration_seconds': 0.0,
            'earliest_start': None,
            'latest_end': None
        })
        st['task_count'] += 1
        if t['status'] == 'Failed':
            st['failed_count'] += 1
        elif t['status'] == 'Skipped':
            st['skipped_count'] += 1
        elif t['status'] == 'Success':
            st['success_count'] += 1
        if t['duration_seconds']:
            st['total_duration_seconds'] += t['duration_seconds']
        # Track timeline bounds
        if t['start']:
            if st['earliest_start'] is None or t['start'] < st['earliest_start']:
                st['earliest_start'] = t['start']
        if t['end']:
            if st['latest_end'] is None or t['end'] > st['latest_end']:
                st['latest_end'] = t['end']

    # If we removed root tasks, also remove root stage aggregate if it ended up empty.
    if 'root' in stages and stages['root']['task_count'] == 0:
        stages.pop('root')
    stages_list = list(stages.values())

    # Backwards compatibility map similar to old structure (single string list per task_path)
    legacy_map: Dict[str, List[str]] = {}
    for t in tasks:
        legacy_map[t['task_path']] = [
            f"task start time : {t['start']}",
            f"task end time : {t['end']}",
            f"task execution time : {t['duration_seconds']}s",
            f"task status : {t['status']}"
        ]

    return {
        'tasks': tasks,
        'stages': stages_list,
        'timeline_data': legacy_map  # legacy key
    }


@router.get("/timeline")
async def get_pipeline_timeline(redis_key: str, filename: str, unique_extracted_files_dir: str):
    if not os.path.exists(unique_extracted_files_dir):
        retrieve_and_extract_file_from_redis(redis_key, filename, unique_extracted_files_dir)

    result = calculate_file_time_difference(unique_extracted_files_dir)
    return result

                   

    
