import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { api, refreshSession, session } from './api';
import type { LoginResponse, Me } from './types';
import type { Permission } from './permissions';

type Status = 'loading' | 'authenticated' | 'anonymous';

interface AuthContextValue {
  status: Status;
  user: Me | null;
  /** Set when the session ended on its own, shown once on the sign-in screen. */
  notice: string | null;
  login: (email: string, password: string) => Promise<Me>;
  /** Signs out; an optional notice is shown on the sign-in screen. */
  logout: (notice?: string) => Promise<void>;
  reloadUser: () => Promise<void>;
  /** True when the user holds at least one of the permissions (ADMIN holds all). */
  can: (...perms: Permission[]) => boolean;
  isAdmin: boolean;
}

const AuthContext = createContext<AuthContextValue | null>(null);

/** Restores a session once per page load, even under StrictMode's double effects. */
let bootstrap: Promise<Me | null> | null = null;
function restoreSession() {
  bootstrap ??= (async () => {
    if (!session.hasRefreshToken()) return null;
    try {
      const ok = await refreshSession();
      if (!ok) {
        session.clear();
        return null;
      }
      return await api.get<Me>('/auth/me');
    } catch {
      return null;
    }
  })();
  return bootstrap;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const [status, setStatus] = useState<Status>('loading');
  const [user, setUser] = useState<Me | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    void restoreSession().then((me) => {
      if (!alive) return;
      setUser(me);
      setStatus(me ? 'authenticated' : 'anonymous');
    });
    return () => {
      alive = false;
    };
  }, []);

  useEffect(
    () =>
      session.onExpired(() => {
        setUser(null);
        setStatus('anonymous');
        setNotice('Your session has ended. Please sign in again.');
        queryClient.clear();
      }),
    [queryClient],
  );

  const reloadUser = useCallback(async () => {
    const me = await api.get<Me>('/auth/me');
    setUser(me);
  }, []);

  // Permission changes take effect on the server immediately; pick them up when the tab regains focus.
  useEffect(() => {
    if (status !== 'authenticated') return;
    let last = Date.now();
    const onFocus = () => {
      if (Date.now() - last < 60_000) return;
      last = Date.now();
      void reloadUser().catch(() => undefined);
    };
    window.addEventListener('focus', onFocus);
    return () => window.removeEventListener('focus', onFocus);
  }, [status, reloadUser]);

  const login = useCallback(
    async (email: string, password: string) => {
      const res = await api.post<LoginResponse>('/auth/staff/login', { email, password });
      session.set(res);
      queryClient.clear();
      setNotice(null);
      setUser(res.user);
      setStatus('authenticated');
      bootstrap = Promise.resolve(res.user);
      return res.user;
    },
    [queryClient],
  );

  const logout = useCallback(async (message?: string) => {
    const token = session.refreshToken();
    if (token) await api.post('/auth/logout', { refreshToken: token }).catch(() => undefined);
    session.clear();
    bootstrap = null;
    queryClient.clear();
    setUser(null);
    setNotice(message ?? null);
    setStatus('anonymous');
  }, [queryClient]);

  const value = useMemo<AuthContextValue>(() => {
    const perms = new Set(user?.permissions ?? []);
    const isAdmin = user?.role === 'ADMIN';
    return {
      status,
      user,
      notice,
      login,
      logout,
      reloadUser,
      isAdmin,
      can: (...list) => !!user && (isAdmin || list.some((p) => perms.has(p))),
    };
  }, [status, user, notice, login, logout, reloadUser]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>');
  return ctx;
}
