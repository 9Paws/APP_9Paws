import { api } from '@/lib/api';
import type { SingleResponse, SuccessResponse } from '@/types';
import type {
  CreateWalletRequest,
  UpdateWalletRequest,
  WalletListResponse,
  WalletResponse,
  WalletTypeApi,
} from '@/types/wallet';

export const walletService = {
  list: async (params?: { type?: WalletTypeApi }) => {
    const response = await api.get<SingleResponse<WalletListResponse>>('/wallets', { params });
    return response.data;
  },

  getById: async (id: string) => {
    const response = await api.get<SingleResponse<WalletResponse>>(`/wallets/${id}`);
    return response.data;
  },

  create: async (payload: CreateWalletRequest) => {
    const response = await api.post<SingleResponse<WalletResponse>>('/wallets', payload);
    return response.data;
  },

  update: async (id: string, payload: UpdateWalletRequest) => {
    const response = await api.put<SingleResponse<WalletResponse>>(`/wallets/${id}`, payload);
    return response.data;
  },

  archive: async (id: string) => {
    const response = await api.delete<SuccessResponse>(`/wallets/${id}`);
    return response.data;
  },

  setDefault: async (id: string) => {
    const response = await api.patch<SingleResponse<WalletResponse>>(`/wallets/${id}/default`);
    return response.data;
  },
};
