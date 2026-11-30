import { Platform } from 'react-native';
import Constants, { ExecutionEnvironment } from 'expo-constants';
import * as Notifications from 'expo-notifications';

export const isExpoGo = Constants.executionEnvironment === ExecutionEnvironment.StoreClient;

let expoNotificationsModule: typeof Notifications | null = null;

try {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  expoNotificationsModule = require('expo-notifications');
} catch {
  // Expo Go on Android does not bundle ExpoTopicSubscriptionModule.
  // Gracefully fallback so the app does not crash at startup.
  expoNotificationsModule = null;
}

export const setupNotificationHandler = (): void => {
  if (!expoNotificationsModule || Platform.OS === 'web') return;
  try {
    expoNotificationsModule.setNotificationHandler({
      handleNotification: async () => ({
        shouldShowBanner: true,
        shouldShowList: true,
        shouldPlaySound: true,
        shouldSetBadge: false,
      }),
    });
  } catch {
    // Native handler unavailable in current environment
  }
};

export const requestPushPermissions = async (): Promise<boolean> => {
  if (Platform.OS === 'web') return false;
  if (!expoNotificationsModule) {
    // In Expo Go or environment without native push module
    return false;
  }

  try {
    const { status } = await expoNotificationsModule.requestPermissionsAsync();
    return status === 'granted';
  } catch {
    return false;
  }
};

export const getPushPermissions = async (): Promise<boolean> => {
  if (Platform.OS === 'web') return false;
  if (!expoNotificationsModule) {
    return false;
  }

  try {
    const { status } = await expoNotificationsModule.getPermissionsAsync();
    return status === 'granted';
  } catch {
    return false;
  }
};

export const scheduleFixedReminders = async (): Promise<void> => {
  if (Platform.OS === 'web' || !expoNotificationsModule) return;

  try {
    // Cancel existing fixed reminders first
    await expoNotificationsModule.cancelAllScheduledNotificationsAsync();

    // Schedule daily 20:30 reminder using DAILY trigger
    await expoNotificationsModule.scheduleNotificationAsync({
      content: {
        title: 'Nhắc nhở ghi chép',
        body: 'Đã đến giờ ghi chép chi tiêu hôm nay! 🐾',
        sound: true,
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DAILY,
        hour: 20,
        minute: 30,
      },
    });
  } catch {
    // Silently fail - notifications are best effort
  }
};
