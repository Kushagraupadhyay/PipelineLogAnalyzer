import axios, { AxiosInstance } from 'axios';

// Simplified resolution: rely on baked NEXT_PUBLIC_BACKEND_URL (build time) and
// fall back to localhost only in local dev. No runtime injection, no events.
function resolveBase(): string {
  const envVar = process.env.NEXT_PUBLIC_BACKEND_URL?.trim();
  if (envVar) return envVar.replace(/\/$/, '');

  if (typeof window !== 'undefined') {
    const host = window.location.hostname;
    if (host === 'localhost' || host === '127.0.0.1') {
      return 'http://localhost:8000';
    }
  }
  return '';
}

const API_BASE = resolveBase();
let apiClientInternal: AxiosInstance = axios.create({ baseURL: API_BASE || undefined });

export function getApiBase(): string { return API_BASE; }

export function apiClient(): AxiosInstance { return apiClientInternal; }

export async function pingBackend(path: string = '/health'): Promise<boolean> {
  if (!API_BASE) return false;
  try {
    const res = await fetch(API_BASE + path);
    return res.ok;
  } catch {
    return false;
  }
}
