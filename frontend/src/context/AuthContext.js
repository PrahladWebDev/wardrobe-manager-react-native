import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import api, { setUnauthorizedHandler } from '../api/client';
import { getToken, setToken as saveToken, clearToken } from '../utils/secureToken';
import { useToast } from './ToastContext';

const AuthContext = createContext(null);
const USER_KEY = 'foldd_user';

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(null);
  const [loading, setLoading] = useState(true);

  const toast = useToast();

  // Keep a copy of the profile on the phone for offline starts.
  useEffect(() => {
    if (user) AsyncStorage.setItem(USER_KEY, JSON.stringify(user)).catch(() => {});
    else AsyncStorage.removeItem(USER_KEY).catch(() => {});
  }, [user]);

  // Saved login stopped working → sign out once and say why.
  useEffect(() => {
    setUnauthorizedHandler(async () => {
      if (!(await getToken())) return;
      await clearToken();
      setToken(null);
      setUser(null);
      toast?.('Your session has expired. Please log in again.', 'error');
    });
    return () => setUnauthorizedHandler(null);
  }, [toast]);

  useEffect(() => {
    (async () => {
      try {
        const storedToken = await getToken();
        if (storedToken) {
          setToken(storedToken);
          const { data } = await api.get('/auth/me');
          setUser(data.user);
        }
      } catch (err) {
        // Only a real rejection signs out. With no internet, open with the
        // profile saved last time, so the cached closet is still usable.
        if (err.status === 401 || err.status === 404) await clearToken();
        else {
          const saved = await AsyncStorage.getItem(USER_KEY).catch(() => null);
          if (saved) { try { setUser(JSON.parse(saved)); } catch { /* ignore */ } }
        }
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  // Stores the JWT and flips the app over to the signed-in navigator.
  const applySession = useCallback(async (data) => {
    await saveToken(data.token);
    setToken(data.token);
    setUser(data.user);
    return data.user;
  }, []);

  // Rejects with `err.requiresVerification = true` when the password was
  // correct but the email is still unverified — the Login screen uses that to
  // route to the OTP screen instead of showing a plain error.
  const login = useCallback(async (email, password) => {
    const { data } = await api.post('/auth/login', { email, password });
    return applySession(data);
  }, [applySession]);

  // Does NOT sign in — the account is created unverified and a code is
  // emailed. Resolves with the email to verify.
  const register = useCallback(async (name, email, password) => {
    const { data } = await api.post('/auth/register', { name, email, password });
    return data.email || email;
  }, []);

  const verifyEmail = useCallback(async (email, code) => {
    const { data } = await api.post('/auth/verify-email', { email, code });
    return applySession(data);
  }, [applySession]);

  const resendCode = useCallback(async (email, purpose = 'verify') => {
    const { data } = await api.post('/auth/resend-code', { email, purpose });
    return data;
  }, []);

  const forgotPassword = useCallback(async (email) => {
    const { data } = await api.post('/auth/forgot-password', { email });
    return data;
  }, []);

  const resetPassword = useCallback(async (email, code, password) => {
    const { data } = await api.post('/auth/reset-password', { email, code, password });
    return applySession(data);
  }, [applySession]);

  const logout = useCallback(async () => {
    await clearToken();
    setToken(null);
    setUser(null);
  }, []);

  const updateProfile = useCallback(async (updates) => {
    const isFormData = typeof FormData !== 'undefined' && updates instanceof FormData;
    const { data } = await api.put('/auth/me', updates, isFormData
      ? { headers: { 'Content-Type': 'multipart/form-data' } }
      : undefined);
    setUser(data.user);
    return data.user;
  }, []);

  const deleteAccount = useCallback(async (password) => {
    await api.delete('/auth/me', { data: { password } });
    await clearToken();
    setToken(null);
    setUser(null);
  }, []);

  return (
    <AuthContext.Provider value={{
      user, token, loading,
      login, register, logout, updateProfile, deleteAccount,
      verifyEmail, resendCode, forgotPassword, resetPassword,
    }}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);