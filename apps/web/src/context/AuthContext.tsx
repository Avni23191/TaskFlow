import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { UserDto } from '@taskflow/contracts';
import { apiFetch } from '../lib/api';

interface AuthContextValue {
  user: UserDto | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<UserDto>;
  register: (
    email: string,
    password: string,
    displayName: string
  ) => Promise<{ message: string; email: string }>;
  verifyEmail: (email: string, otp: string) => Promise<string>;
  resendOtp: (email: string) => Promise<string>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<UserDto | null>(null);
  const [loading, setLoading] = useState<boolean>(true);

  const refreshUser = useCallback(async () => {
    try {
      const res = await apiFetch<UserDto>('/account/me');
      setUser(res.data);
    } catch {
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshUser();
  }, [refreshUser]);

  const login = async (email: string, password: string) => {
    const res = await apiFetch<UserDto>('/sessions', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
    setUser(res.data);
    return res.data;
  };

  const register = async (email: string, password: string, displayName: string) => {
    const res = await apiFetch<{ message: string; email: string }>(
      '/account/register',
      {
        method: 'POST',
        body: JSON.stringify({ email, password, displayName }),
      }
    );
    return res.data;
  };

  const verifyEmail = async (email: string, otp: string) => {
    const res = await apiFetch<{ message: string }>('/account/verify-email', {
      method: 'POST',
      body: JSON.stringify({ email, otp }),
    });
    return res.data.message;
  };

  const resendOtp = async (email: string) => {
    const res = await apiFetch<{ message: string }>('/account/email-verification/resend', {
      method: 'POST',
      body: JSON.stringify({ email }),
    });
    return res.data.message;
  };

  const logout = async () => {
    await apiFetch('/sessions/current', { method: 'DELETE' });
    setUser(null);
  };

  return (
    <AuthContext.Provider
      value={{ user, loading, login, register, verifyEmail, resendOtp, logout, refreshUser }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
