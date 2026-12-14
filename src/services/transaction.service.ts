import { api } from '@/lib/api';
import type { SingleResponse, SuccessResponse } from '@/types';
import type {
  CreateTransactionRequest,
  GetMonthlyHistoryParams,
  MonthlyTransactionHistoryResponse,
  QuickChangeCategoryRequest,
  TransactionResponse,
  UpdateTransactionRequest,
} from '@/types/transaction';

export const transactionService = {
  list: async (params?: GetMonthlyHistoryParams) => {
    const response = await api.get<SingleResponse<MonthlyTransactionHistoryResponse>>(
      '/transactions',
      { params },
    );
    return response.data;
  },

  getById: async (id: string) => {
    const response = await api.get<SingleResponse<TransactionResponse>>(`/transactions/${id}`);
    return response.data;
  },

  create: async (payload: CreateTransactionRequest) => {
    const response = await api.post<SingleResponse<TransactionResponse>>('/transactions', payload);
    return response.data;
  },

  update: async (id: string, payload: UpdateTransactionRequest) => {
    const response = await api.put<SingleResponse<TransactionResponse>>(
      `/transactions/${id}`,
      payload,
    );
    return response.data;
  },

  delete: async (id: string) => {
    const response = await api.delete<SuccessResponse>(`/transactions/${id}`);
    return response.data;
  },

  quickChangeCategory: async (id: string, payload: QuickChangeCategoryRequest) => {
    const response = await api.patch<SingleResponse<TransactionResponse>>(
      `/transactions/${id}/category`,
      payload,
    );
    return response.data;
  },
};
