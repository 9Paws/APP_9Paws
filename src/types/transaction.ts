export type TransactionTypeApi = 'EXPENSE' | 'INCOME';
export type TransactionSourceApi = 'MANUAL' | 'AI_CHAT' | 'RECURRING' | 'SPLIT_BILL';

export interface TransactionWalletSummary {
  id: string;
  name: string;
  type: string;
  isArchived?: boolean;
  providerShortName?: string;
  providerLogoUrl?: string;
}

export interface TransactionCategorySummary {
  id: string;
  name: string;
  type: TransactionTypeApi;
  iconUrl?: string;
  colorCode?: string;
}

export interface TransactionResponse {
  id: string;
  type: TransactionTypeApi;
  amount: number;
  note?: string;
  transactionDate: string;
  source?: TransactionSourceApi;
  wallet?: TransactionWalletSummary;
  category?: TransactionCategorySummary;
  createdAt?: string;
  updatedAt?: string;
}

export interface TransactionDailyGroup {
  date: string;
  totalExpense: number;
  totalIncome: number;
  transactions: TransactionResponse[];
}

export interface MonthlyTransactionHistoryResponse {
  month: number;
  year: number;
  totalCount: number;
  totalExpense: number;
  totalIncome: number;
  dailyGroups: TransactionDailyGroup[];
}

export interface CreateTransactionRequest {
  walletId: string;
  categoryId: string;
  type: TransactionTypeApi;
  amount: number;
  note?: string;
  transactionDate?: string;
}

export interface UpdateTransactionRequest {
  walletId?: string;
  categoryId: string;
  type: TransactionTypeApi;
  amount: number;
  note?: string;
  transactionDate: string;
}

export interface QuickChangeCategoryRequest {
  categoryId: string;
}

export interface GetMonthlyHistoryParams {
  month?: number;
  year?: number;
  type?: TransactionTypeApi;
  categoryId?: string;
  walletId?: string;
  keyword?: string;
}
