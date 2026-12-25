import { create } from 'zustand';
import { Platform } from 'react-native';
import * as LocalAuthentication from 'expo-local-authentication';
import { STORAGE_KEYS } from '@/lib/constants';
import { DEMO_DATA_VERSION, DEMO_WALLETS } from '@/lib/demo-seed';
import { setActiveCurrency } from '@/lib/format';
import { clearLocalKey, readLocalJson, writeLocalJson } from '@/lib/local-db';
import { getItem, setItem } from '@/lib/secure-storage';
import { enqueueOrSyncMutation } from '@/lib/sync-queue';
import { getPushPermissions, scheduleFixedReminders } from '@/services/notification.service';
import { userService } from '@/services/user.service';
import { useAuthStore } from '@/stores/auth.store';
import type { UpdateSettingsRequest, UserSettingsDto } from '@/types';

export interface WalletItem {
  id: string;
  name: string;
  bankName?: string;
  nickname?: string;
  type: 'bank' | 'wallet' | 'cash' | 'payment_account';
  balance: number;
  badge?: string;
  color?: string;
  icon?: string;
  iconBase64?: string;
  isDefault?: boolean;
  linkedAppPackage?: string;
  accountNumber?: string;
  accountHolder?: string;
  providerId?: string | null;
  targetAmount?: number | null;
  targetDate?: string | null;
  isArchived?: boolean;
  createdAt?: string;
  updatedAt?: string;
}

function syncSettingsToBackend(payload: UpdateSettingsRequest): void {
  if (!useAuthStore.getState().isAuthenticated) return;
  userService.updateSettings(payload).catch(() => {});
}

function normalizeWalletOrder(list: WalletItem[]): WalletItem[] {
  if (list.length === 0) return [];
  const primaryIdx = list.findIndex((item) => item.isDefault);
  const resolvedPrimaryIdx = primaryIdx >= 0 ? primaryIdx : 0;
  const primaryItem = { ...list[resolvedPrimaryIdx], isDefault: true };
  const others = list
    .filter((_, idx) => idx !== resolvedPrimaryIdx)
    .map((item) => ({ ...item, isDefault: false }));
  return [primaryItem, ...others];
}

const CURRENT_DATA_VERSION = DEMO_DATA_VERSION;

export type AutoBackupFrequency = 'realtime' | 'daily' | 'weekly';

interface SettingsState {
  isLoaded: boolean;
  faceIdEnabled: boolean;
  isBiometricSupported: boolean;
  pushNotificationEnabled: boolean;
  currentCurrency: string;
  autoBackupEnabled: boolean;
  autoBackupFrequency: AutoBackupFrequency;
  wallets: WalletItem[];
  justCreatedWallet: boolean;

  loadSettings: () => Promise<void>;
  setFaceIdEnabled: (enabled: boolean) => Promise<void>;
  setPushNotificationEnabled: (enabled: boolean) => Promise<void>;
  setCurrentCurrency: (currency: string) => Promise<void>;
  hydrateFromServerSettings: (settings?: UserSettingsDto | null) => Promise<void>;
  setAutoBackup: (enabled: boolean, frequency?: AutoBackupFrequency) => Promise<void>;
  setWallets: (wallets: WalletItem[]) => Promise<void>;
  addWallet: (wallet: WalletItem) => Promise<void>;
  updateWallet: (id: string, updates: Partial<WalletItem>) => Promise<void>;
  deleteWallet: (id: string) => Promise<void>;
  reorderWallets: (fromIndex: number, toIndex: number) => Promise<void>;
  adjustWalletBalance: (walletName: string, delta: number) => Promise<void>;
  restoreWallets: (wallets: WalletItem[], currency?: string) => Promise<void>;
  clearJustCreatedWallet: () => void;
}

export const useSettingsStore = create<SettingsState>((set, get) => ({
  isLoaded: false,
  faceIdEnabled: false,
  isBiometricSupported: true,
  pushNotificationEnabled: false,
  currentCurrency: 'VND',
  autoBackupEnabled: false,
  autoBackupFrequency: 'daily',
  wallets: [],
  justCreatedWallet: false,

  loadSettings: async () => {
    try {
      const dataVersion = await getItem(STORAGE_KEYS.DATA_VERSION);
      if (dataVersion !== CURRENT_DATA_VERSION) {
        await Promise.all([
          writeLocalJson(STORAGE_KEYS.WALLETS, DEMO_WALLETS),
          clearLocalKey(STORAGE_KEYS.TRANSACTIONS),
          clearLocalKey(STORAGE_KEYS.BUDGETS),
          clearLocalKey(STORAGE_KEYS.SPLIT_BILLS),
          setItem(STORAGE_KEYS.DATA_VERSION, CURRENT_DATA_VERSION),
        ]);
      }

      const [
        hasHardware,
        isEnrolled,
        bioVal,
        pushGranted,
        currencyVal,
        walletsVal,
        autoBackupVal,
        autoFreqVal,
      ] = await Promise.all([
        LocalAuthentication.hasHardwareAsync().catch(() => false),
        LocalAuthentication.isEnrolledAsync().catch(() => false),
        getItem(STORAGE_KEYS.BIOMETRIC_ENABLED),
        Platform.OS === 'web'
          ? getItem(STORAGE_KEYS.PUSH_NOTIFICATIONS_ENABLED).then((v) => v === 'true')
          : getPushPermissions().catch(() => false),
        getItem(STORAGE_KEYS.CURRENCY),
        readLocalJson<WalletItem[]>(STORAGE_KEYS.WALLETS),
        getItem(STORAGE_KEYS.AUTO_BACKUP_ENABLED),
        getItem(STORAGE_KEYS.AUTO_BACKUP_FREQUENCY),
      ]);

      const isBiometricSupported = hasHardware && isEnrolled;
      const faceIdEnabled = isBiometricSupported && bioVal === 'true';

      const pushNotificationEnabled = Boolean(pushGranted);
      const currentCurrency = currencyVal || 'VND';
      setActiveCurrency(currentCurrency);
      const autoBackupEnabled = autoBackupVal === 'true';
      const autoBackupFrequency: AutoBackupFrequency =
        autoFreqVal === 'realtime' || autoFreqVal === 'daily' || autoFreqVal === 'weekly'
          ? autoFreqVal
          : 'daily';

      const wallets: WalletItem[] =
        Array.isArray(walletsVal) && walletsVal.length > 0
          ? normalizeWalletOrder(walletsVal)
          : [];

      set({
        isLoaded: true,
        faceIdEnabled,
        isBiometricSupported,
        pushNotificationEnabled,
        currentCurrency,
        autoBackupEnabled,
        autoBackupFrequency,
        wallets,
      });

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
    syncSettingsToBackend({ biometricEnabled: enabled });
  },

  setPushNotificationEnabled: async (enabled) => {
    set({ pushNotificationEnabled: enabled });
    await setItem(STORAGE_KEYS.PUSH_NOTIFICATIONS_ENABLED, enabled ? 'true' : 'false');
    if (enabled) {
      scheduleFixedReminders();
    }
    syncSettingsToBackend({ dailyReminderEnabled: enabled });
  },

  setCurrentCurrency: async (currency) => {
    setActiveCurrency(currency);
    set({ currentCurrency: currency });
    await setItem(STORAGE_KEYS.CURRENCY, currency);
    syncSettingsToBackend({ currency });
  },

  hydrateFromServerSettings: async (settings) => {
    if (!settings) return;
    const state = get();
    const updates: Partial<SettingsState> = {};
    const storageWrites: Promise<void>[] = [];

    if (settings.currency && settings.currency !== state.currentCurrency) {
      setActiveCurrency(settings.currency);
      updates.currentCurrency = settings.currency;
      storageWrites.push(setItem(STORAGE_KEYS.CURRENCY, settings.currency));
    }

    if (
      typeof settings.dailyReminderEnabled === 'boolean' &&
      settings.dailyReminderEnabled !== state.pushNotificationEnabled
    ) {
      updates.pushNotificationEnabled = settings.dailyReminderEnabled;
      storageWrites.push(
        setItem(
          STORAGE_KEYS.PUSH_NOTIFICATIONS_ENABLED,
          settings.dailyReminderEnabled ? 'true' : 'false',
        ),
      );
    }

    if (
      typeof settings.biometricEnabled === 'boolean' &&
      state.isBiometricSupported &&
      settings.biometricEnabled !== state.faceIdEnabled
    ) {
      updates.faceIdEnabled = settings.biometricEnabled;
      storageWrites.push(
        setItem(
          STORAGE_KEYS.BIOMETRIC_ENABLED,
          settings.biometricEnabled ? 'true' : 'false',
        ),
      );
    }

    if (Object.keys(updates).length > 0) {
      set(updates);
      await Promise.all(storageWrites);
    }
  },

  setAutoBackup: async (enabled, frequency) => {
    const nextFreq = frequency ?? get().autoBackupFrequency;
    set({ autoBackupEnabled: enabled, autoBackupFrequency: nextFreq });
    await Promise.all([
      setItem(STORAGE_KEYS.AUTO_BACKUP_ENABLED, enabled ? 'true' : 'false'),
      setItem(STORAGE_KEYS.AUTO_BACKUP_FREQUENCY, nextFreq),
    ]);
  },

  setWallets: async (wallets) => {
    const normalized = normalizeWalletOrder(wallets);
    set({ wallets: normalized });
    await writeLocalJson(STORAGE_KEYS.WALLETS, normalized);
  },

  addWallet: async (wallet) => {
    const existing = wallet.isDefault
      ? get().wallets.map((item) => ({ ...item, isDefault: false }))
      : get().wallets;
    const nextWallets = normalizeWalletOrder([...existing, wallet]);
    set({ wallets: nextWallets, justCreatedWallet: true });
    await writeLocalJson(STORAGE_KEYS.WALLETS, nextWallets);
    void enqueueOrSyncMutation({
      entity: 'wallet',
      action: 'create',
      localId: wallet.id,
      payload: { ...wallet },
    });
  },

  updateWallet: async (id, updates) => {
    const mapped = get().wallets.map((item) => {
      if (item.id === id) {
        return { ...item, ...updates };
      }
      if (updates.isDefault) {
        return { ...item, isDefault: false };
      }
      return item;
    });
    const nextWallets = normalizeWalletOrder(mapped);
    set({ wallets: nextWallets });
    await writeLocalJson(STORAGE_KEYS.WALLETS, nextWallets);
    const updated = nextWallets.find((w) => w.id === id);
    if (updated) {
      void enqueueOrSyncMutation({
        entity: 'wallet',
        action: 'update',
        localId: id,
        payload: { ...updated },
      });
    }
  },

  deleteWallet: async (id) => {
    const target = get().wallets.find((w) => w.id === id);
    const remaining = get().wallets.filter((item) => item.id !== id);
    const nextWallets = normalizeWalletOrder(remaining);
    set({ wallets: nextWallets });
    await writeLocalJson(STORAGE_KEYS.WALLETS, nextWallets);
    void enqueueOrSyncMutation({
      entity: 'wallet',
      action: 'delete',
      localId: id,
      payload: { name: target?.name },
    });
  },

  reorderWallets: async (fromIndex, toIndex) => {
    const current = [...get().wallets];
    if (
      fromIndex < 0 ||
      toIndex < 0 ||
      fromIndex >= current.length ||
      toIndex >= current.length ||
      fromIndex === toIndex
    ) {
      return;
    }
    const [moved] = current.splice(fromIndex, 1);
    current.splice(toIndex, 0, moved);

    // Index 0 is always the primary (default) payment source
    const normalized = current.map((item, idx) => ({
      ...item,
      isDefault: idx === 0,
    }));
    set({ wallets: normalized });
    await writeLocalJson(STORAGE_KEYS.WALLETS, normalized);
  },

  adjustWalletBalance: async (walletName, delta) => {
    const current = get().wallets;
    const targetLower = walletName.trim().toLowerCase();
    const idx = current.findIndex((w) => w.name.trim().toLowerCase() === targetLower);
    if (idx < 0) return;

    const updated = current.map((w, i) =>
      i === idx ? { ...w, balance: Math.max(0, w.balance + delta) } : w,
    );
    set({ wallets: updated });
    await writeLocalJson(STORAGE_KEYS.WALLETS, updated);
  },

  restoreWallets: async (wallets, currency) => {
    const normalized = normalizeWalletOrder(wallets);
    if (currency) {
      setActiveCurrency(currency);
    }
    set({
      wallets: normalized,
      ...(currency ? { currentCurrency: currency } : {}),
    });
    await writeLocalJson(STORAGE_KEYS.WALLETS, normalized);
    if (currency) {
      await setItem(STORAGE_KEYS.CURRENCY, currency);
    }
  },

  clearJustCreatedWallet: () => set({ justCreatedWallet: false }),
}));