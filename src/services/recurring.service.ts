import { api } from '@/lib/api';
import type { SingleResponse, SuccessResponse } from '@/types';
import type {
  CreateRecurringTransactionRequest,
  RecurringTransactionResponse,
  UpdateRecurringTransactionRequest,
} from '@/types/recurring';

export const recurringService = {
  list: async (params?: { isActive?: boolean }) => {
    const response = await api.get<SingleResponse<RecurringTransactionResponse[]>>(
      '/recurring-transactions',
      { params },
    );
    return response.data;
  },

  getById: async (id: string) => {
    const response = await api.get<SingleResponse<RecurringTransactionResponse>>(
      `/recurring-transactions/${id}`,
    );
    return response.data;
  },

  create: async (payload: CreateRecurringTransactionRequest) => {
    const response = await api.post<SingleResponse<RecurringTransactionResponse>>(
      '/recurring-transactions',
      payload,
    );
    return response.data;
  },

  update: async (id: string, payload: UpdateRecurringTransactionRequest) => {
    const response = await api.put<SingleResponse<RecurringTransactionResponse>>(
      `/recurring-transactions/${id}`,
      payload,
    );
    return response.data;
  },

  delete: async (id: string) => {
    const response = await api.delete<SuccessResponse>(`/recurring-transactions/${id}`);
    return response.data;
  },

  toggle: async (id: string) => {
    const response = await api.patch<SingleResponse<RecurringTransactionResponse>>(
      `/recurring-transactions/${id}/toggle`,
    );
    return response.data;
  },
};
