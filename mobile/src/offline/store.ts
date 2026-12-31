import AsyncStorage from '@react-native-async-storage/async-storage';

// Everything the app keeps for offline use lives under this prefix, so signing
// out can remove it all without touching other stored values.
const PREFIX = 'offline:v1:';

export async function readJson<T>(key: string): Promise<T | null> {
  try {
    const raw = await AsyncStorage.getItem(PREFIX + key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

export async function writeJson(key: string, value: unknown): Promise<void> {
  try {
    await AsyncStorage.setItem(PREFIX + key, JSON.stringify(value));
  } catch {
    // A full or unavailable disk only costs the offline copy.
  }
}

export async function clearOfflineStore(): Promise<void> {
  const keys = await AsyncStorage.getAllKeys();
  await AsyncStorage.multiRemove(keys.filter((key) => key.startsWith(PREFIX)));
}

/**
 * Run a request and keep its result; when the request fails for lack of a
 * connection, return the last kept result instead. Other errors (404, 422...)
 * are rethrown so screens keep handling them as before.
 */
export async function withOfflineCopy<T>(key: string, request: () => Promise<T>): Promise<T> {
  try {
    const result = await request();
    writeJson(key, result);
    return result;
  } catch (error) {
    if (isNetworkError(error)) {
      const saved = await readJson<T>(key);
      if (saved !== null) return saved;
    }
    throw error;
  }
}

/** True when a request failed because the server could not be reached. */
export function isNetworkError(error: any): boolean {
  return !!error?.isAxiosError && !error.response;
}
