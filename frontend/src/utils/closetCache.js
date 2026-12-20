import AsyncStorage from '@react-native-async-storage/async-storage';

// The last closet list loaded without filters, kept on the phone so the
// Closet still opens (read-only) with no internet.
const KEY = 'foldd_closet_cache_v1';
const SETTINGS_KEY = 'foldd_laundry_reminder';

export async function saveCloset(items, total) {
  try { await AsyncStorage.setItem(KEY, JSON.stringify({ items: items.slice(0, 200), total, at: Date.now() })); } catch { /* full storage: skip */ }
}

export async function loadCloset() {
  try { return JSON.parse(await AsyncStorage.getItem(KEY)); } catch { return null; }
}

export const clearCloset = () => AsyncStorage.removeItem(KEY).catch(() => {});

export async function laundryReminderOn() {
  return (await AsyncStorage.getItem(SETTINGS_KEY).catch(() => null)) !== 'off';
}
export const setLaundryReminderOn = (on) => AsyncStorage.setItem(SETTINGS_KEY, on ? 'on' : 'off').catch(() => {});
