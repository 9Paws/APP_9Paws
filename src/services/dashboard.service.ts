import { api } from '@/lib/api';
import type { SingleResponse } from '@/types';
import type { DashboardResponse } from '@/types/dashboard';

export interface GetDashboardParams {
  periodType?: 'MONTHLY' | 'YEARLY';
  month?: number;
  year?: number;
}

export const dashboardService = {
  getDashboard: async (params?: GetDashboardParams) => {
    const response = await api.get<SingleResponse<DashboardResponse>>('/dashboard', { params });
    return response.data;
  },
};
