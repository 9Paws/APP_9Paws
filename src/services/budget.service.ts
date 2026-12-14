import { api } from '@/lib/api';
import type { SingleResponse, SuccessResponse } from '@/types';
import type {
  BudgetDetailResponse,
  BudgetSummaryResponse,
  CategorySpendingTrendResponse,
  CreateBudgetRequest,
  MonthlyBudgetOverviewResponse,
  UpdateBudgetRequest,
} from '@/types/budget';

export const budgetService = {
  getMonthlyOverview: async (params?: { month?: number; year?: number }) => {
    const response = await api.get<SingleResponse<MonthlyBudgetOverviewResponse>>('/budgets', {
      params,
    });
    return response.data;
  },

  getById: async (id: string, params?: { filter?: 'ALL' | 'LARGE' }) => {
    const response = await api.get<SingleResponse<BudgetDetailResponse>>(`/budgets/${id}`, {
      params,
    });
    return response.data;
  },

  getCategoryTrend: async (params?: { categoryId?: string; month?: number; year?: number }) => {
    const response = await api.get<SingleResponse<CategorySpendingTrendResponse>>(
      '/budgets/category-trend',
      { params },
    );
    return response.data;
  },

  create: async (payload: CreateBudgetRequest) => {
    const response = await api.post<SingleResponse<BudgetSummaryResponse>>('/budgets', payload);
    return response.data;
  },

  update: async (id: string, payload: UpdateBudgetRequest) => {
    const response = await api.put<SingleResponse<BudgetSummaryResponse>>(
      `/budgets/${id}`,
      payload,
    );
    return response.data;
  },

  delete: async (id: string) => {
    const response = await api.delete<SuccessResponse>(`/budgets/${id}`);
    return response.data;
  },
};
