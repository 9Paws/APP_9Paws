import type {
  TransactionCategorySummary,
  TransactionTypeApi,
  TransactionWalletSummary,
} from './transaction';

export type RecurringFrequencyApi = 'DAILY' | 'WEEKLY' | 'MONTHLY' | 'YEARLY';

export interface RecurringTransactionResponse {
  id: string;
  title: string;
  type: TransactionTypeApi;
  estimatedAmount: number;
  frequency: RecurringFrequencyApi;
  dayOfPeriod?: number;
  startDate: string;
  endDate?: string;
  nextOccurrenceDate?: string;
  isActive: boolean;
  wallet?: TransactionWalletSummary;
  category?: TransactionCategorySummary;
  createdAt?: string;
  updatedAt?: string;
}

export interface CreateRecurringTransactionRequest {
  walletId: string;
  categoryId: string;
  title: string;
  type: TransactionTypeApi;
  estimatedAmount: number;
  frequency: RecurringFrequencyApi;
  dayOfPeriod?: number;
  startDate: string;
  endDate?: string;
  isActive?: boolean;
}

export interface UpdateRecurringTransactionRequest {
  walletId: string;
  categoryId: string;
  title: string;
  type: TransactionTypeApi;
  estimatedAmount: number;
  frequency: RecurringFrequencyApi;
  dayOfPeriod?: number;
  startDate: string;
  endDate?: string;
  isActive?: boolean;
}
