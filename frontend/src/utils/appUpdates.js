import * as Updates from 'expo-updates';

// Over-the-air updates (EAS Update): JavaScript fixes reach installed apps
// without a new Play Store release. Native changes still need a new build.
// Publish with:  npm run update:prod

export async function fetchUpdateInBackground() {
  if (__DEV__ || !Updates.isEnabled) return false;
  try {
    const res = await Updates.checkForUpdateAsync();
    if (!res.isAvailable) return false;
    await Updates.fetchUpdateAsync();      // used the next time the app opens
    return true;
  } catch { return false; }
}

// For the Settings button: 'none' | 'ready' | 'unavailable' | 'error'
export async function checkForUpdateNow() {
  if (__DEV__ || !Updates.isEnabled) return 'unavailable';
  try {
    const res = await Updates.checkForUpdateAsync();
    if (!res.isAvailable) return 'none';
    await Updates.fetchUpdateAsync();
    return 'ready';
  } catch { return 'error'; }
}

export const restartApp = () => Updates.reloadAsync().catch(() => {});
export const updateLabel = () => (Updates.isEnabled && Updates.updateId ? Updates.updateId.slice(0, 8) : 'built-in');
