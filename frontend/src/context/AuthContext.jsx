/**
 * Finance Portal — Auth Context
 * JWT auth state management with login, logout, auto-restore from localStorage
 */
import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { authAPI, setTokens, clearTokens, getAccessToken } from '../services/api';

const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
  const [user,        setUser]        = useState(null);
  const [isLoading,   setIsLoading]   = useState(true);   // checking stored session
  const [isLoggingIn, setIsLoggingIn] = useState(false);
  const [authError,   setAuthError]   = useState(null);

  // ─── Restore session on mount ──────────────────────────────────────────
  useEffect(() => {
    const restore = async () => {
      const token = getAccessToken();
      if (!token) {
        setIsLoading(false);
        return;
      }
      try {
        const userData = await authAPI.me();
        setUser(userData);
      } catch {
        clearTokens();
      } finally {
        setIsLoading(false);
      }
    };
    restore();
  }, []);

  // ─── Login ─────────────────────────────────────────────────────────────
  const login = useCallback(async (email, password) => {
    setIsLoggingIn(true);
    setAuthError(null);
    try {
      const data = await authAPI.login(email, password);
      setTokens(data.access, data.refresh);
      setUser(data.user);
      return { success: true };
    } catch (err) {
      const msg = err.message || 'Invalid credentials. Please try again.';
      setAuthError(msg);
      return { success: false, error: msg };
    } finally {
      setIsLoggingIn(false);
    }
  }, []);

  // ─── Logout ────────────────────────────────────────────────────────────
  const logout = useCallback(async () => {
    const refresh = localStorage.getItem('fp_refresh_token');
    clearTokens();
    setUser(null);
    if (refresh) {
      try {
        await authAPI.logout(refresh);
      } catch {
        /* ignore backend blacklist errors on logout */
      }
    }
  }, []);

  // ─── Role helpers ──────────────────────────────────────────────────────
  const isAdmin   = user?.role === 'admin';
  const isCFO     = user?.role === 'cfo' || isAdmin;
  const isManager = user?.role === 'manager' || isCFO;
  const isStaff   = !!user;

  const hasRole = (...roles) => roles.includes(user?.role);
  const canApprove = isCFO || isManager;

  return (
    <AuthContext.Provider value={{
      user,
      isLoading,
      isLoggingIn,
      authError,
      setAuthError,
      login,
      logout,
      isAdmin,
      isCFO,
      isManager,
      isStaff,
      hasRole,
      canApprove,
      isAuthenticated: !!user,
    }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
};
