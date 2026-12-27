import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { authApi } from '../api/auth';
import { setAuthHandlers, tokenStore } from '../api/client';
import type { AuthResponse, UserDto } from '../api/types';
import { DEFAULT_PREFS, type Prefs } from '../utils/format';

export type AuthStatus = 'loading' | 'authenticated' | 'anonymous';

interface AuthCtx {
  status: AuthStatus;
  user: UserDto | null;
  prefs: Prefs;
  login: (email: string, password: string) => Promise<void>;
  register: (name: string, email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  setUser: (u: UserDto) => void;
}

const Ctx = createContext<AuthCtx | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<AuthStatus>('loading');
  const [user, setUserState] = useState<UserDto | null>(null);

  const apply = useCallback((r: AuthResponse) => { setUserState(r.user); setStatus('authenticated'); }, []);
  const clear = useCallback(() => { tokenStore.set(null); setUserState(null); setStatus('anonymous'); }, []);

  useEffect(() => {
    setAuthHandlers({ onFailure: clear, onRefreshed: apply });
    let cancelled = false;
    // Restore the session silently from the HttpOnly refresh cookie.
    authApi.refresh().then((r) => { if (!cancelled) apply(r); }).catch(() => { if (!cancelled) clear(); });
    return () => { cancelled = true; };
  }, [apply, clear]);

  const value = useMemo<AuthCtx>(() => ({
    status, user,
    prefs: user ? { currency: user.currency, dateFormat: user.dateFormat } : DEFAULT_PREFS,
    login: async (email, password) => apply(await authApi.login({ email, password })),
    register: async (name, email, password) => apply(await authApi.register({ name, email, password })),
    logout: async () => { try { await authApi.logout(); } finally { clear(); } },
    setUser: (u) => setUserState(u),
  }), [status, user, apply, clear]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useAuth(): AuthCtx {
  const c = useContext(Ctx);
  if (!c) throw new Error('useAuth must be used inside AuthProvider');
  return c;
}
