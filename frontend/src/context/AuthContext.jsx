import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import client, { auth as authStore } from '@/lib/api';

const AuthContext = createContext(null);

export function dashboardPathForRole(role) {
  if (role === 'SUPER_ADMIN') return '/admin';
  if (role === 'WAREHOUSE_ADMIN') return '/warehouse';
  return '/admin/login';
}

export function hasStoredSession() {
  return !!(authStore.getUser() && (authStore.getAccessToken() || authStore.getRefreshToken()));
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => (hasStoredSession() ? authStore.getUser() : null));

  useEffect(() => {
    const onChange = () => setUser(hasStoredSession() ? authStore.getUser() : null);
    window.addEventListener('wms:auth-changed', onChange);
    return () => window.removeEventListener('wms:auth-changed', onChange);
  }, []);

  const login = useCallback(({ accessToken, refreshToken, user }) => {
    authStore.set({ accessToken, refreshToken, user });
  }, []);

  const logout = useCallback(() => {
    authStore.clear();
  }, []);

  const verifySession = useCallback(async () => {
    if (!hasStoredSession()) {
      if (authStore.getUser()) authStore.clear();
      return null;
    }
    try {
      const res = await client.get('/auth/me');
      const freshUser = res?.data?.data;
      if (!freshUser) return null;
      const current = authStore.getUser() || {};
      const merged = { ...current, ...freshUser };
      authStore.set({ user: merged });
      return merged;
    } catch {
      if (authStore.getUser() || authStore.getAccessToken() || authStore.getRefreshToken()) {
        authStore.clear();
      }
      return null;
    }
  }, []);

  const value = { user, login, logout, verifySession, isAuthenticated: !!user };
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
