import { NativeModules, Platform } from 'react-native';

export interface BankingAppInfo {
  packageName: string;
  name: string;
  iconBase64?: string;
  key: string;
}

const { BankingAppsDetector } = NativeModules;

const isNativeModuleAvailable = (): boolean => {
  return !!BankingAppsDetector && typeof BankingAppsDetector.getInstalledBankingApps === 'function';
};

export const getInstalledBankingApps = async (): Promise<BankingAppInfo[]> => {
  if (!isNativeModuleAvailable()) {
    console.warn('[BankingAppsDetector] Native module not available. Running in Expo Go or web.');
    return [];
  }

  try {
    const apps = await BankingAppsDetector.getInstalledBankingApps();
    return apps || [];
  } catch (error) {
    console.error('[BankingAppsDetector] Error getting installed banking apps:', error);
    return [];
  }
};

export const isAvailable = (): boolean => {
  return isNativeModuleAvailable() && Platform.OS !== 'web';
};