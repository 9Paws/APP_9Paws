import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

const memoryCache = new Map<string, string | null>();
const inflightReads = new Map<string, Promise<string | null>>();

const setItem = async (key: string, value: string): Promise<void> => {
  memoryCache.set(key, value);
  if (Platform.OS === 'web') {
    localStorage.setItem(key, value);
    return;
  }
  await SecureStore.setItemAsync(key, value);
};

const getItem = async (key: string): Promise<string | null> => {
  if (memoryCache.has(key)) {
    return memoryCache.get(key) ?? null;
  }

  const inflight = inflightReads.get(key);
  if (inflight) {
    return inflight;
  }

  const readPromise = (async () => {
    try {
      const value =
        Platform.OS === 'web'
          ? localStorage.getItem(key)
          : await SecureStore.getItemAsync(key);
      memoryCache.set(key, value);
      return value;
    } finally {
      inflightReads.delete(key);
    }
  })();

  inflightReads.set(key, readPromise);
  return readPromise;
};

const removeItem = async (key: string): Promise<void> => {
  memoryCache.set(key, null);
  if (Platform.OS === 'web') {
    localStorage.removeItem(key);
    return;
  }
  await SecureStore.deleteItemAsync(key);
};

export { getItem, removeItem, setItem };
