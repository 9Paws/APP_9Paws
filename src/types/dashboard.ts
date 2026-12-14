import type { BudgetSummaryResponse } from './budget';

export interface DashboardSummaryDto {
  totalExpense: number;
  totalIncome: number;
  previousExpense: number;
  previousIncome: number;
  expenseChangePercent?: number;
  incomeChangePercent?: number;
}

export interface DashboardCategoryBreakdownItem {
  categoryId?: string;
  categoryName?: string;
  iconUrl?: string;
  colorCode?: string;
  amount: number;
  percent: number;
}

export interface SpendingTrendPoint {
  label: string;
  amount: number;
}

export interface SpendingTrendDto {
  averageExpense: number;
  points: SpendingTrendPoint[];
}

export interface DashboardBudgetSummaryDto {
  totalBudget?: BudgetSummaryResponse;
  topCategoryBudgets?: BudgetSummaryResponse[];
}

export interface DashboardResponse {
  periodType: 'MONTHLY' | 'YEARLY';
  month?: number;
  year: number;
  summary: DashboardSummaryDto;
  categoryCount: number;
  categoryBreakdown: DashboardCategoryBreakdownItem[];
  trend?: SpendingTrendDto;
  budgetSummary?: DashboardBudgetSummaryDto;
}
