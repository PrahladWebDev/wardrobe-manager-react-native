import * as SecureStore from 'expo-secure-store';
import AsyncStorage from '@react-native-async-storage/async-storage';

// The sign-in token lives in the phone's encrypted keychain / keystore, not in
// plain AsyncStorage. Older versions kept it in AsyncStorage under 'token';
// the first read moves it across once. Kept in memory too, so requests don't
// touch the keychain every time.
const KEY = 'foldd_token';
const LEGACY_KEY = 'token';
let cached; // undefined = not read yet, null = signed out

export async function getToken() {
  if (cached !== undefined) return cached;
  try {
    let t = await SecureStore.getItemAsync(KEY);
    if (!t) {
      const legacy = await AsyncStorage.getItem(LEGACY_KEY);
      if (legacy) {
        await SecureStore.setItemAsync(KEY, legacy);
        await AsyncStorage.removeItem(LEGACY_KEY);
        t = legacy;
      }
    }
    cached = t || null;
  } catch {
    cached = (await AsyncStorage.getItem(LEGACY_KEY).catch(() => null)) || null; // web / no keychain
  }
  return cached;
}

export async function setToken(token) {
  cached = token || null;
  try {
    if (token) await SecureStore.setItemAsync(KEY, token);
    else await SecureStore.deleteItemAsync(KEY);
  } catch {
    if (token) await AsyncStorage.setItem(LEGACY_KEY, token);
    else await AsyncStorage.removeItem(LEGACY_KEY);
  }
}

export const clearToken = () => setToken(null);
