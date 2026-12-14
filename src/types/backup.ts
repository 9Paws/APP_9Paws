export interface BackupUserRow {
  id: string;
  full_name: string;
  email: string;
  phone_number: string | null;
  auth_provider: 'LOCAL' | 'GOOGLE';
  oauth_id: string | null;
  avatar_url: string | null;
  email_verified: boolean;
  biometric_enabled: boolean;
  daily_reminder_enabled: boolean;
  daily_reminder_time: string;
  currency: string;
  language: string;
  created_at: string;
  updated_at: string;
}

export interface BackupProviderRow {
  id: string;
  code: string;
  bin_code: string | null;
  short_name: string;
  full_name: string;
  type: 'BANK' | 'E_WALLET';
  logo_url: string | null;
}

export interface BackupWalletRow {
  id: string;
  user_id: string;
  provider_id: string | null;
  name: string;
  type: 'BANK' | 'E_WALLET' | 'CASH' | 'PIGGY_BANK';
  balance: number;
  is_default: boolean;
  target_amount: number | null;
  target_date: string | null;
  icon_url: string | null;
  is_archived: boolean;
  created_at: string;
  updated_at: string;
}

export interface BackupCategoryRow {
  id: string;
  user_id: string | null;
  name: string;
  type: 'EXPENSE' | 'INCOME';
  group_name: string | null;
  icon_url: string;
  color_code: string | null;
  is_popular: boolean;
  created_at: string;
}

export interface BackupTransactionRow {
  id: string;
  wallet_id: string;
  category_id: string;
  type: 'EXPENSE' | 'INCOME';
  amount: number;
  note: string | null;
  transaction_date: string;
  source: 'MANUAL' | 'AI_CHAT' | 'RECURRING' | 'SPLIT_BILL';
  created_at: string;
  updated_at: string;
}

export interface BackupBudgetRow {
  id: string;
  user_id: string;
  category_id: string | null;
  month: number;
  year: number;
  amount_limit: number;
  alert_threshold: number;
  created_at: string;
  updated_at: string;
}

export interface BackupRecurringTransactionRow {
  id: string;
  wallet_id: string;
  category_id: string;
  title: string;
  type: 'EXPENSE' | 'INCOME';
  estimated_amount: number;
  frequency: 'DAILY' | 'WEEKLY' | 'MONTHLY' | 'YEARLY';
  day_of_period: number | null;
  start_date: string;
  end_date: string | null;
  next_occurrence_date: string;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface BackupNotificationRow {
  id: string;
  user_id: string;
  recurring_trans_id: string | null;
  budget_id: string | null;
  created_transaction_id: string | null;
  type: 'RECURRING_DUE' | 'BUDGET_ALERT' | 'DAILY_REMINDER' | 'SYSTEM';
  title: string;
  content: string;
  action_status: 'PENDING' | 'CONFIRMED' | 'SKIPPED' | null;
  is_read: boolean;
  created_at: string;
}

export interface BackupChatMessageRow {
  id: string;
  user_id: string;
  confirmed_transaction_id: string | null;
  sender: 'USER' | 'BOT';
  chat_mode: 'ADVISOR_RAG' | 'ADD_TRANSACTION';
  content: string;
  metadata: Record<string, unknown> | null;
  created_at: string;
}

export interface BackupSplitBillRow {
  id: string;
  receiving_wallet_id: string;
  title: string;
  tag: string | null;
  total_amount: number;
  split_method: 'EQUAL' | 'BY_ITEM' | 'CUSTOM';
  event_date: string;
  location_name: string | null;
  location_address: string | null;
  latitude: number | null;
  longitude: number | null;
  vietqr_bank_bin: string;
  vietqr_account_no: string;
  vietqr_account_name: string;
  vietqr_transfer_message: string | null;
  share_token: string;
  status: 'COLLECTING' | 'COMPLETED';
  created_at: string;
  updated_at: string;
}

export interface BackupBillParticipantRow {
  id: string;
  bill_id: string;
  transaction_id: string | null;
  name: string;
  avatar_url: string | null;
  is_host: boolean;
  is_auto_balanced: boolean;
  amount_owed: number;
  custom_note: string | null;
  payment_status: 'PAID_BY_HOST' | 'UNPAID' | 'PAID_TRANSFER' | 'PAID_CASH';
  paid_at: string | null;
}

export interface BackupBillItemRow {
  id: string;
  bill_id: string;
  name: string;
  quantity: number;
  unit_price: number;
  total_price: number;
}

export interface BackupBillItemShareRow {
  id: string;
  bill_item_id: string;
  participant_id: string;
  shared_amount: number;
}

export interface ServerBackupPayload {
  schemaVersion: 2;
  exportedAt: string;
  users: BackupUserRow[];
  providers: BackupProviderRow[];
  wallets: BackupWalletRow[];
  categories: BackupCategoryRow[];
  transactions: BackupTransactionRow[];
  budgets: BackupBudgetRow[];
  recurring_transactions: BackupRecurringTransactionRow[];
  notifications: BackupNotificationRow[];
  chat_messages: BackupChatMessageRow[];
  split_bills: BackupSplitBillRow[];
  bill_participants: BackupBillParticipantRow[];
  bill_items: BackupBillItemRow[];
  bill_item_shares: BackupBillItemShareRow[];
}
