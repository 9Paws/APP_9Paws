import type {
  TransactionCategorySummary,
  TransactionDailyGroup,
  TransactionResponse,
} from './transaction';

export interface BudgetSummaryResponse {
  id: string;
  month: number;
  year: number;
  amountLimit: number;
  alertThreshold?: number;
  category?: TransactionCategorySummary;
  isTotalBudget?: boolean;
  spentAmount?: number;
  remainingAmount?: number;
  usedPercent?: number;
  status?: string;
}

export interface MonthlyBudgetOverviewResponse {
  month: number;
  year: number;
  daysRemainingInMonth: number;
  totalBudget?: BudgetSummaryResponse;
  categoryBudgetCount: number;
  categoryBudgets: BudgetSummaryResponse[];
}

export interface CategorySpendingTrendPoint {
  month: number;
  year: number;
  spentAmount: number;
}

export interface CategorySpendingTrendResponse {
  categoryId?: string;
  categoryName?: string;
  averageFivePreviousMonths: number;
  points: CategorySpendingTrendPoint[];
}

export interface BudgetDetailResponse {
  budget: BudgetSummaryResponse;
  sixMonthTrend?: CategorySpendingTrendResponse;
  filter?: 'ALL' | 'LARGE';
  dailyGroups?: TransactionDailyGroup[];
  largeTransactions?: TransactionResponse[];
}

export interface CreateBudgetRequest {
  categoryId?: string;
  month: number;
  year: number;
  amountLimit: number;
  alertThreshold?: number;
}

export interface UpdateBudgetRequest {
  amountLimit: number;
  alertThreshold?: number;
}
