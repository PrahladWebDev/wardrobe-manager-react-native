import axios from 'axios';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { getToken } from '../utils/secureToken';

// The API every build talks to. getBaseURL/setBaseURL still allow a
// developer override (stored on the device); no screen exposes it to users.
export const DEFAULT_BASE_URL = 'https://api.wardrobe.prahladsingh.in';
const STORAGE_KEY = 'wardrobe_api_base_url';

let cachedBaseURL = null;

export async function getBaseURL() {
  if (cachedBaseURL) return cachedBaseURL;
  const stored = await AsyncStorage.getItem(STORAGE_KEY);
  cachedBaseURL = stored || DEFAULT_BASE_URL;
  return cachedBaseURL;
}

export async function setBaseURL(url) {
  const trimmed = url.trim().replace(/\/+$/, '');
  cachedBaseURL = trimmed;
  await AsyncStorage.setItem(STORAGE_KEY, trimmed);
  return trimmed;
}

export async function testConnection(url) {
  const base = (url || (await getBaseURL())).trim().replace(/\/+$/, '');
  const resp = await axios.get(`${base}/api/health`, { timeout: 6000 });
  return resp.data;
}

const api = axios.create({ timeout: 15000 });

api.interceptors.request.use(async (config) => {
  const base = await getBaseURL();
  config.baseURL = `${base}/api`;
  const token = await getToken();
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

// AuthContext registers what happens when the saved login stops working
// (expired after 30 days, account deleted elsewhere): sign out + a message.
let onUnauthorized = null;
export const setUnauthorizedHandler = (fn) => { onUnauthorized = fn; };
// 401 from these is a wrong password / code, not an expired session.
const NOT_SESSION = ['/auth/login', '/auth/register', '/auth/verify-email', '/auth/reset-password', '/auth/forgot-password', '/auth/resend-code'];

api.interceptors.response.use(
  (res) => res,
  (err) => {
    const data = err?.response?.data;
    const status = err?.response?.status;
    const url = err?.config?.url || '';
    const hadToken = !!err?.config?.headers?.Authorization;
    if (status === 401 && hadToken && !NOT_SESSION.some((u) => url.includes(u)) && url !== '/auth/me' && onUnauthorized) {
      onUnauthorized();
    }
    const message = !err?.response ? 'No internet connection. Check your network and try again.' : (data?.message || err.message || 'Something went wrong');
    const wrapped = new Error(message);
    wrapped.status = status;
    wrapped.offline = !err?.response;
    // Surfaced by /auth/login and /auth/register so the UI can send the user
    // to the OTP screen instead of just showing an error.
    if (data?.requiresVerification) {
      wrapped.requiresVerification = true;
      wrapped.email = data.email;
    }
    return Promise.reject(wrapped);
  }
);

export default api;
