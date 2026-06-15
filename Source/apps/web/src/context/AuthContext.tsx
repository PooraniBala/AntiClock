import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import apiClient from '../lib/apiClient';

export interface AuthUser {
  id: string;
  email: string;
  first_name: string;
  last_name: string;
  role: string;
  is_active: boolean;
  two_fa_enabled: boolean;
}

interface AuthContextValue {
  user: AuthUser | null;
  loading: boolean;
  login: (email: string, password: string, totpCode?: string) => Promise<{ requires2fa?: boolean }>;
  logout: () => Promise<void>;
  refresh: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }): React.ReactElement {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    try {
      const res = await apiClient.get<AuthUser>('/v1/auth/session');
      setUser(res.data as unknown as AuthUser);
    } catch {
      setUser(null);
    }
  }, []);

  useEffect(() => {
    refresh().finally(() => setLoading(false));
  }, [refresh]);

  const login = useCallback(
    async (email: string, password: string, totpCode?: string): Promise<{ requires2fa?: boolean }> => {
      try {
        const res = await apiClient.post<AuthUser>('/v1/auth/login', {
          email,
          password,
          totp_code: totpCode ?? null,
        });
        setUser(res.data as unknown as AuthUser);
        return {};
      } catch (err: unknown) {
        // 202 means 2FA required — axios treats non-2xx as error but 202 is success in standard HTTP
        // Our backend returns 200-range DomainError with status_code=202 wrapped in error envelope
        const anyErr = err as { status?: number; message?: string };
        if (anyErr?.status === 202 || anyErr?.message?.includes('2FA code required')) {
          return { requires2fa: true };
        }
        throw err;
      }
    },
    []
  );

  const logout = useCallback(async () => {
    await apiClient.post('/v1/auth/logout');
    setUser(null);
  }, []);

  return (
    <AuthContext.Provider value={{ user, loading, login, logout, refresh }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
