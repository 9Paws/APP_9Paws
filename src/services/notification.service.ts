import { Platform } from 'react-native';
import Constants, { ExecutionEnvironment } from 'expo-constants';
import * as Notifications from 'expo-notifications';
import i18n from '@/i18n';

export const isExpoGo = Constants.executionEnvironment === ExecutionEnvironment.StoreClient;

export type RecurringNotificationFrequency = 'daily' | 'weekly' | 'monthly' | 'yearly';

export interface RecurringNotificationPayload {
  action: 'add_recurring_transaction';
  planId: string;
  type: 'expense' | 'income';
  amount: string;
  categoryId: string;
  note: string;
  planName: string;
}

export interface SplitTransferNotificationPayload {
  action: 'confirm_split_transfer';
  billId: string;
  participantId: string;
  participantName: string;
  amount: number;
  billTitle: string;
}

export interface RecurringNotificationPlan {
  id: string;
  name: string;
  type: 'expense' | 'income';
  categoryId: string;
  frequency: RecurringNotificationFrequency;
  startDate: string;
  amount: number;
  note: string;
  isEnabled: boolean;
}

const DAILY_REMINDER_ID = 'daily-expense-reminder';

let expoNotificationsModule: typeof Notifications | null = null;

try {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  expoNotificationsModule = require('expo-notifications');
} catch {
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
  if (Platform.OS === 'web' || !expoNotificationsModule) return false;
  try {
    const { status } = await expoNotificationsModule.requestPermissionsAsync();
    return status === 'granted';
  } catch {
    return false;
  }
};

export const getPushPermissions = async (): Promise<boolean> => {
  if (Platform.OS === 'web' || !expoNotificationsModule) return false;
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
    await expoNotificationsModule.cancelScheduledNotificationAsync(DAILY_REMINDER_ID).catch(() => {});

    await expoNotificationsModule.scheduleNotificationAsync({
      identifier: DAILY_REMINDER_ID,
      content: {
        title: i18n.t('notifications.dailyReminderTitle'),
        body: i18n.t('notifications.dailyReminderBody'),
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

function buildTriggerForPlan(
  frequency: RecurringNotificationFrequency,
  startDateStr: string,
): Notifications.NotificationTriggerInput {
  const parsed = new Date(startDateStr);
  const baseDate = Number.isNaN(parsed.getTime()) ? new Date() : parsed;
  const hour = 9;
  const minute = 0;

  switch (frequency) {
    case 'daily':
      return {
        type: Notifications.SchedulableTriggerInputTypes.DAILY,
        hour,
        minute,
      };
    case 'weekly':
      return {
        type: Notifications.SchedulableTriggerInputTypes.WEEKLY,
        weekday: baseDate.getDay() + 1,
        hour,
        minute,
      };
    case 'monthly':
      return {
        type: Notifications.SchedulableTriggerInputTypes.MONTHLY,
        day: Math.min(Math.max(baseDate.getDate(), 1), 28),
        hour,
        minute,
      };
    case 'yearly':
      return {
        type: Notifications.SchedulableTriggerInputTypes.YEARLY,
        month: baseDate.getMonth(),
        day: Math.min(Math.max(baseDate.getDate(), 1), 28),
        hour,
        minute,
      };
  }
}

export const cancelRecurringNotification = async (planId: string): Promise<void> => {
  if (Platform.OS === 'web' || !expoNotificationsModule) return;
  try {
    await expoNotificationsModule.cancelScheduledNotificationAsync(`recurring-${planId}`);
  } catch {
    // Ignore if not scheduled
  }
};

export const scheduleRecurringNotification = async (
  plan: RecurringNotificationPlan,
  categoryName: string,
): Promise<void> => {
  if (Platform.OS === 'web' || !expoNotificationsModule) return;

  await cancelRecurringNotification(plan.id);
  if (!plan.isEnabled) return;

  try {
    const formattedAmount = new Intl.NumberFormat('vi-VN').format(plan.amount);
    const typeLabel = plan.type === 'income' ? 'thu nhập' : 'chi tiêu';
    const payload: RecurringNotificationPayload = {
      action: 'add_recurring_transaction',
      planId: plan.id,
      type: plan.type,
      amount: String(plan.amount),
      categoryId: plan.categoryId,
      note: plan.note || plan.name,
      planName: plan.name,
    };

    await expoNotificationsModule.scheduleNotificationAsync({
      identifier: `recurring-${plan.id}`,
      content: {
        title: `Giao dịch định kỳ: ${plan.name}`,
        body: `Nhấn để ghi ${typeLabel} ${formattedAmount} ₫ (${categoryName})`,
        sound: true,
        data: payload as unknown as Record<string, unknown>,
      },
      trigger: buildTriggerForPlan(plan.frequency, plan.startDate),
    });
  } catch {
    // Best effort in environments without full notification support
  }
};

function parseRecurringPayload(data: unknown): RecurringNotificationPayload | null {
  if (!data || typeof data !== 'object') return null;
  const record = data as Record<string, unknown>;
  if (record.action !== 'add_recurring_transaction' || typeof record.planId !== 'string') {
    return null;
  }
  return {
    action: 'add_recurring_transaction',
    planId: record.planId,
    type: record.type === 'income' ? 'income' : 'expense',
    amount: typeof record.amount === 'string' ? record.amount : '',
    categoryId: typeof record.categoryId === 'string' ? record.categoryId : '',
    note: typeof record.note === 'string' ? record.note : '',
    planName: typeof record.planName === 'string' ? record.planName : '',
  };
}

export const notifyHostTransferPending = async (
  payload: Omit<SplitTransferNotificationPayload, 'action'>,
): Promise<void> => {
  if (Platform.OS === 'web' || !expoNotificationsModule) return;
  try {
    const formattedAmount = new Intl.NumberFormat('vi-VN').format(payload.amount);
    const fullPayload: SplitTransferNotificationPayload = {
      action: 'confirm_split_transfer',
      ...payload,
    };

    await expoNotificationsModule.scheduleNotificationAsync({
      identifier: `split-pending-${payload.billId}-${payload.participantId}`,
      content: {
        title: `Có người báo đã chuyển khoản`,
        body: `${payload.participantName} đã báo chuyển khoản ${formattedAmount} ₫ cho bill ${payload.billTitle}. Vui lòng kiểm tra tài khoản và xác nhận.`,
        sound: true,
        data: fullPayload as unknown as Record<string, unknown>,
      },
      trigger: null,
    });
  } catch {
    // Best effort in environments without full notification support
  }
};

export function parseSplitTransferPayload(data: unknown): SplitTransferNotificationPayload | null {
  if (!data || typeof data !== 'object') return null;
  const record = data as Record<string, unknown>;
  if (
    record.action !== 'confirm_split_transfer' ||
    typeof record.billId !== 'string' ||
    typeof record.participantId !== 'string'
  ) {
    return null;
  }
  return {
    action: 'confirm_split_transfer',
    billId: record.billId,
    participantId: record.participantId,
    participantName: typeof record.participantName === 'string' ? record.participantName : '',
    amount: typeof record.amount === 'number' ? record.amount : 0,
    billTitle: typeof record.billTitle === 'string' ? record.billTitle : '',
  };
}

export const subscribeToNotificationResponses = (
  onRecurringTap: (payload: RecurringNotificationPayload) => void,
  onSplitTransferTap?: (payload: SplitTransferNotificationPayload) => void,
): (() => void) => {
  if (Platform.OS === 'web' || !expoNotificationsModule) {
    return () => {};
  }

  let isMounted = true;

  expoNotificationsModule
    .getLastNotificationResponseAsync()
    .then((response) => {
      if (!isMounted || !response) return;
      const data = response.notification.request.content.data;
      const payload = parseRecurringPayload(data);
      if (payload) {
        onRecurringTap(payload);
        return;
      }
      const splitPayload = parseSplitTransferPayload(data);
      if (splitPayload && onSplitTransferTap) {
        onSplitTransferTap(splitPayload);
      }
    })
    .catch(() => {});

  const subscription = expoNotificationsModule.addNotificationResponseReceivedListener(
    (response) => {
      const data = response.notification.request.content.data;
      const payload = parseRecurringPayload(data);
      if (payload) {
        onRecurringTap(payload);
        return;
      }
      const splitPayload = parseSplitTransferPayload(data);
      if (splitPayload && onSplitTransferTap) {
        onSplitTransferTap(splitPayload);
      }
    },
  );

  return () => {
    isMounted = false;
    subscription.remove();
  };
};