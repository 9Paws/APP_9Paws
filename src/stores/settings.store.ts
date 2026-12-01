import { create } from 'zustand';
import { Platform } from 'react-native';
import * as LocalAuthentication from 'expo-local-authentication';
import { STORAGE_KEYS } from '@/lib/constants';
import { getItem, setItem } from '@/lib/secure-storage';
import { getPushPermissions, scheduleFixedReminders } from '@/services/notification.service';

export interface WalletItem {
  id: string;
  name: string;
  type: 'bank' | 'wallet' | 'cash' | 'payment_account';
  balance: number;
  badge?: string;
  color?: string;
  icon?: string;
  isDefault?: boolean;
  linkedAppPackage?: string;
  accountNumber?: string;
}

interface SettingsState {
  isLoaded: boolean;
  faceIdEnabled: boolean;
  isBiometricSupported: boolean;
  pushNotificationEnabled: boolean;
  currentCurrency: string;
  wallets: WalletItem[];

  loadSettings: () => Promise<void>;
  setFaceIdEnabled: (enabled: boolean) => Promise<void>;
  setPushNotificationEnabled: (enabled: boolean) => Promise<void>;
  setCurrentCurrency: (currency: string) => Promise<void>;
  setWallets: (wallets: WalletItem[]) => Promise<void>;
  addWallet: (wallet: WalletItem) => Promise<void>;
}

export const useSettingsStore = create<SettingsState>((set, get) => ({
  isLoaded: false,
  faceIdEnabled: false,
  isBiometricSupported: true,
  pushNotificationEnabled: false,
  currentCurrency: 'VND',
  wallets: [],

  loadSettings: async () => {
    try {
      const [
        hasHardware,
        isEnrolled,
        bioVal,
        pushGranted,
        currencyVal,
        walletsVal,
      ] = await Promise.all([
        LocalAuthentication.hasHardwareAsync().catch(() => false),
        LocalAuthentication.isEnrolledAsync().catch(() => false),
        getItem(STORAGE_KEYS.BIOMETRIC_ENABLED),
        Platform.OS === 'web'
          ? getItem(STORAGE_KEYS.PUSH_NOTIFICATIONS_ENABLED).then((v) => v === 'true')
          : getPushPermissions().catch(() => false),
        getItem(STORAGE_KEYS.CURRENCY),
        getItem(STORAGE_KEYS.WALLETS),
      ]);

      const isBiometricSupported = hasHardware && isEnrolled;
      const faceIdEnabled = isBiometricSupported && bioVal === 'true';

      const pushNotificationEnabled = Boolean(pushGranted);
      const currentCurrency = currencyVal || 'VND';

      let wallets: WalletItem[] = [];
      if (walletsVal) {
        try {
          const parsed = JSON.parse(walletsVal);
          if (Array.isArray(parsed)) {
            wallets = parsed;
          }
        } catch {
          // ignore parse error
        }
      }

      set({
        isLoaded: true,
        faceIdEnabled,
        isBiometricSupported,
        pushNotificationEnabled,
        currentCurrency,
        wallets,
      });

      // Schedule fixed 20:30 reminder if push notifications enabled
      if (pushNotificationEnabled) {
        scheduleFixedReminders();
      }
    } catch {
      set({ isLoaded: true });
    }
  },

  setFaceIdEnabled: async (enabled) => {
    set({ faceIdEnabled: enabled });
    await setItem(STORAGE_KEYS.BIOMETRIC_ENABLED, enabled ? 'true' : 'false');
  },

  setPushNotificationEnabled: async (enabled) => {
    set({ pushNotificationEnabled: enabled });
    await setItem(STORAGE_KEYS.PUSH_NOTIFICATIONS_ENABLED, enabled ? 'true' : 'false');
    if (enabled) {
      scheduleFixedReminders();
    }
  },

  setCurrentCurrency: async (currency) => {
    set({ currentCurrency: currency });
    await setItem(STORAGE_KEYS.CURRENCY, currency);
  },

  setWallets: async (wallets) => {
    set({ wallets });
    await setItem(STORAGE_KEYS.WALLETS, JSON.stringify(wallets));
  },

  addWallet: async (wallet) => {
    const nextWallets = [...get().wallets, wallet];
    set({ wallets: nextWallets });
    await setItem(STORAGE_KEYS.WALLETS, JSON.stringify(nextWallets));
  },
}));
