import { useCallback, useRef, useState } from 'react';
import axios from 'axios';
import { apiClient } from '../lib/api';

interface TaskLogResult {
  path: string;
  content: string;
  truncated: boolean;
  bytes: number;
  loading: boolean;
  error?: string;
}

interface FetchOptions {
  full?: boolean;
  truncate?: number;
}

export function useTaskLogs(uniqueDirA?: string|null, uniqueDirB?: string|null) {
  const cacheRef = useRef<Record<string, TaskLogResult>>({});
  const [, force] = useState(0);

  const makeKey = (log: 'A'|'B', path: string) => `${log}::${path}`;

  const fetchLog = useCallback(async (log: 'A'|'B', path: string, opts: FetchOptions = {}) => {
    const dir = log === 'A' ? uniqueDirA : uniqueDirB;
    if (!dir) return;
    const key = makeKey(log, path);
    // If already loaded fully, skip unless requesting full upgrade
    const existing = cacheRef.current[key];
    if (existing && !existing.truncated) return;
    cacheRef.current[key] = existing ? { ...existing, loading: true } : { path, content: '', truncated: false, bytes: 0, loading: true };
    force(x=>x+1);
    try {
      const params:any = { unique_extracted_files_dir: dir, path };
      if (opts.full) params.full = true; else if (opts.truncate) params.truncate = opts.truncate;
  const r = await apiClient().get('/api/tasklog', { params });
      cacheRef.current[key] = { ...r.data, loading: false };
    } catch (e:any) {
      cacheRef.current[key] = { path, content: '', truncated:false, bytes:0, loading:false, error: e?.response?.data?.detail || 'Error fetching log' };
    } finally {
      force(x=>x+1);
    }
  }, [uniqueDirA, uniqueDirB]);

  const getLog = useCallback((log: 'A'|'B', path: string): TaskLogResult|undefined => {
    return cacheRef.current[makeKey(log, path)];
  }, []);

  return { fetchLog, getLog };
}
