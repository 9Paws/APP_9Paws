export const APP_CONFIG = {
  DEFAULT_CURRENCY: 'VND',
  DEFAULT_LANGUAGE: 'en',
  OTP_LENGTH: 6,
  OTP_COUNTDOWN_SECONDS: 105,
} as const;

export const STORAGE_KEYS = {
  ACCESS_TOKEN: 'ninepaws_access_token',
  REFRESH_TOKEN: 'ninepaws_refresh_token',
  SAVED_EMAIL: 'ninepaws_saved_email',
  LANGUAGE: 'ninepaws_language',
  USER: 'ninepaws_user',
  BIOMETRIC_ENABLED: 'ninepaws_biometric_enabled',
  REMINDER_ENABLED: 'ninepaws_reminder_enabled',
  REMINDER_TIME: 'ninepaws_reminder_time',
  PUSH_NOTIFICATIONS_ENABLED: 'ninepaws_push_notifications_enabled',
  PUSH_PERMISSION_REQUESTED: 'ninepaws_push_permission_requested',
  WALLETS: 'ninepaws_wallets',
  CURRENCY: 'ninepaws_currency',
  AVATAR: 'ninepaws_avatar',
  CATEGORIES: 'ninepaws_categories',
  RECURRING_TRANSACTIONS: 'ninepaws_recurring_transactions',
  TRANSACTIONS: 'ninepaws_transactions',
  BUDGETS: 'ninepaws_budgets',
  SPLIT_BILLS: 'ninepaws_split_bills',
  DATA_VERSION: 'ninepaws_data_version',
  LAST_BACKUP_AT: 'ninepaws_last_backup_at',
} as const;
