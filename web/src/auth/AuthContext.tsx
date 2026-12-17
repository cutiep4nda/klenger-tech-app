import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { api, ApiError, onSessionExpired } from '../api/client';
import type { MeResponse, User } from '../api/types';
import { syncFromServerTime } from '../lib/clock';

type Status = 'loading' | 'signed-in' | 'signed-out' | 'unreachable';

interface AuthState {
  status: Status;
  user: User | null;
  /** true bila pengguna dikeluarkan karena sesi habis (bukan keluar sendiri). */
  expired: boolean;
  /** Dipanggil setelah login berhasil (Fase 3b). */
  signedIn: (user: User) => void;
  logout: () => Promise<void>;
  /** Memeriksa ulang sesi, mis. setelah server tidak terjangkau. */
  refresh: () => Promise<void>;
}

const AuthContext = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<Status>('loading');
  const [user, setUser] = useState<User | null>(null);
  const [expired, setExpired] = useState(false);

  const refresh = useCallback(async () => {
    try {
      const me = await api<MeResponse>('GET', '/auth/me');
      syncFromServerTime(me.server_time);
      setUser(me.user);
      setStatus('signed-in');
    } catch (err) {
      setUser(null);
      setStatus(err instanceof ApiError && err.status === 401 ? 'signed-out' : 'unreachable');
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  useEffect(
    () =>
      onSessionExpired(() => {
        setUser(null);
        setExpired(true);
        setStatus('signed-out');
      }),
    [],
  );

  const signedIn = useCallback((u: User) => {
    setUser(u);
    setExpired(false);
    setStatus('signed-in');
  }, []);

  const logout = useCallback(async () => {
    await api('POST', '/auth/logout');
    setUser(null);
    setExpired(false);
    setStatus('signed-out');
  }, []);

  const value = useMemo(
    () => ({ status, user, expired, signedIn, logout, refresh }),
    [status, user, expired, signedIn, logout, refresh],
  );
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthState {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth harus dipakai di dalam AuthProvider');
  return ctx;
}
