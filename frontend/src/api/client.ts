import axios, { AxiosError, type AxiosInstance, type InternalAxiosRequestConfig } from 'axios';
import type { AuthResponse } from './types';

const baseURL = (import.meta.env.VITE_API_BASE_URL as string | undefined) ?? '';

/** Access token lives in memory only – never in localStorage/sessionStorage (SRS §9). */
let accessToken: string | null = null;
let onAuthFailure: (() => void) | null = null;
let onTokenRefreshed: ((r: AuthResponse) => void) | null = null;

export const tokenStore = {
  get: () => accessToken,
  set: (t: string | null) => { accessToken = t; },
};
export function setAuthHandlers(h: { onFailure: () => void; onRefreshed: (r: AuthResponse) => void }) {
  onAuthFailure = h.onFailure; onTokenRefreshed = h.onRefreshed;
}

const CSRF_HEADER = { 'X-Requested-With': 'XMLHttpRequest' };

export function createClient(): AxiosInstance {
  const c = axios.create({ baseURL, withCredentials: true, headers: { Accept: 'application/json' }, timeout: 30000 });
  c.interceptors.request.use((cfg) => {
    if (accessToken) cfg.headers.set('Authorization', `Bearer ${accessToken}`);
    return cfg;
  });
  c.interceptors.response.use((r) => r, async (error: AxiosError) => {
    const cfg = error.config as (InternalAxiosRequestConfig & { _retried?: boolean }) | undefined;
    const isAuthCall = cfg?.url?.includes('/api/auth/');
    if (error.response?.status === 401 && cfg && !cfg._retried && !isAuthCall) {
      cfg._retried = true;
      try {
        const res = await refreshSession();
        cfg.headers.set('Authorization', `Bearer ${res.accessToken}`);
        return c(cfg);
      } catch {
        accessToken = null;
        onAuthFailure?.();
      }
    }
    return Promise.reject(error);
  });
  return c;
}

export const api = createClient();

let refreshing: Promise<AuthResponse> | null = null;

/** Single-flight refresh: concurrent callers share one network request (refresh tokens rotate). */
export function refreshSession(): Promise<AuthResponse> {
  if (!refreshing) {
    refreshing = axios
      .post<AuthResponse>(`${baseURL}/api/auth/refresh`, null, { withCredentials: true, headers: CSRF_HEADER, timeout: 30000 })
      .then((r) => { accessToken = r.data.accessToken; onTokenRefreshed?.(r.data); return r.data; })
      .finally(() => { refreshing = null; });
  }
  return refreshing;
}

export const authHeaders = CSRF_HEADER;
