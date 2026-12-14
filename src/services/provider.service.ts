import { api } from '@/lib/api';
import type { SingleResponse } from '@/types';
import type { ProviderResponse, ProviderTypeApi } from '@/types/provider';

export const providerService = {
  list: async (params?: { type?: ProviderTypeApi }) => {
    const response = await api.get<SingleResponse<ProviderResponse[]>>('/providers', { params });
    return response.data;
  },
};
