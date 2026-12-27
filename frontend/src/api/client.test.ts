import axios, { type AxiosAdapter, type AxiosResponse } from 'axios';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createClient, setAuthHandlers, tokenStore } from './client';

const ok = (config: never, data: unknown): AxiosResponse => ({ data, status: 200, statusText: 'OK', headers: {}, config });
const unauth = (config: never) => Promise.reject(Object.assign(new axios.AxiosError('401', '401', config, undefined, { status: 401, data: {}, statusText: '', headers: {}, config } as AxiosResponse)));

describe('axios client', () => {
  const onFailure = vi.fn();
  const onRefreshed = vi.fn();
  beforeEach(() => { tokenStore.set('old'); setAuthHandlers({ onFailure, onRefreshed }); onFailure.mockReset(); onRefreshed.mockReset(); });
  afterEach(() => vi.restoreAllMocks());

  it('attaches the in-memory bearer token', async () => {
    const c = createClient();
    c.defaults.adapter = (async (cfg) => ok(cfg as never, { auth: cfg.headers.get('Authorization') })) as AxiosAdapter;
    expect((await c.get('/api/x')).data.auth).toBe('Bearer old');
  });

  it('refreshes once (single-flight) for concurrent 401s, then retries with the new token', async () => {
    const post = vi.spyOn(axios, 'post').mockResolvedValue({ data: { accessToken: 'new', user: { id: 1 } } });
    const c = createClient();
    c.defaults.adapter = (async (cfg) => (cfg.headers.get('Authorization') === 'Bearer new' ? ok(cfg as never, { done: true }) : unauth(cfg as never))) as AxiosAdapter;
    const [a, b] = await Promise.all([c.get('/api/a'), c.get('/api/b')]);
    expect(a.data.done && b.data.done).toBe(true);
    expect(post).toHaveBeenCalledTimes(1);
    expect(post.mock.calls[0][0]).toContain('/api/auth/refresh');
    expect((post.mock.calls[0][2] as { headers: Record<string, string> }).headers['X-Requested-With']).toBe('XMLHttpRequest');
    expect(tokenStore.get()).toBe('new');
    expect(onRefreshed).toHaveBeenCalledTimes(1);
  });

  it('clears auth when the refresh fails', async () => {
    vi.spyOn(axios, 'post').mockRejectedValue(new Error('expired'));
    const c = createClient();
    c.defaults.adapter = ((cfg) => unauth(cfg as never)) as AxiosAdapter;
    await expect(c.get('/api/a')).rejects.toBeTruthy();
    expect(onFailure).toHaveBeenCalled();
    expect(tokenStore.get()).toBeNull();
  });

  it('does not try to refresh for auth endpoints', async () => {
    const post = vi.spyOn(axios, 'post');
    const c = createClient();
    c.defaults.adapter = ((cfg) => unauth(cfg as never)) as AxiosAdapter;
    await expect(c.post('/api/auth/login', {})).rejects.toBeTruthy();
    expect(post).not.toHaveBeenCalled();
  });
});
