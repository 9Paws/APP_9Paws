import type {
  TransactionCategorySummary,
  TransactionTypeApi,
  TransactionWalletSummary,
} from './transaction';

export type NotificationTypeApi = 'RECURRING_DUE' | 'BUDGET_ALERT' | 'DAILY_REMINDER' | 'SYSTEM';
export type NotificationActionStatusApi = 'PENDING' | 'CONFIRMED' | 'SKIPPED';

export interface NotificationResponse {
  id: string;
  type: NotificationTypeApi;
  title: string;
  content: string;
  actionStatus?: NotificationActionStatusApi;
  isRead: boolean;
  recurringTemplateId?: string;
  budgetId?: string;
  createdTransactionId?: string;
  recurringType?: TransactionTypeApi;
  estimatedAmount?: number;
  wallet?: TransactionWalletSummary;
  category?: TransactionCategorySummary;
  createdAt: string;
}

export interface NotificationPageResponse {
  items: NotificationResponse[];
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
  last: boolean;
}

export interface UnreadCountResponse {
  unreadCount: number;
}
