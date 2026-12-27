import axios from 'axios';
import { api, authHeaders, tokenStore, refreshSession } from './client';
import type { AuthResponse, DateFormat, UserDto } from './types';

const base = (import.meta.env.VITE_API_BASE_URL as string | undefined) ?? '';

export const authApi = {
  async register(body: { name: string; email: string; password: string }) {
    const r = await axios.post<AuthResponse>(`${base}/api/auth/register`, body, { withCredentials: true });
    tokenStore.set(r.data.accessToken); return r.data;
  },
  async login(body: { email: string; password: string }) {
    const r = await axios.post<AuthResponse>(`${base}/api/auth/login`, body, { withCredentials: true });
    tokenStore.set(r.data.accessToken); return r.data;
  },
  refresh: refreshSession,
  async logout() {
    try { await axios.post(`${base}/api/auth/logout`, null, { withCredentials: true, headers: authHeaders }); }
    finally { tokenStore.set(null); }
  },
};

export const userApi = {
  me: () => api.get<UserDto>('/api/users/me').then((r) => r.data),
  update: (b: { name: string; currency: string; dateFormat: DateFormat }) => api.put<UserDto>('/api/users/me', b).then((r) => r.data),
  changePassword: (b: { currentPassword: string; newPassword: string }) => api.post('/api/users/me/password', b).then(() => undefined),
};
