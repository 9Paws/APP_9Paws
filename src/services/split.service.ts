import { api } from '@/lib/api';
import type { SingleResponse, SuccessResponse } from '@/types';
import type {
  CreateSplitBillRequest,
  ParticipantFilter,
  PublicSplitBillResponse,
  SplitBillDetailResponse,
  SplitBillPageResponse,
  SplitStatus,
  UpdateParticipantPaymentStatusRequest,
} from '@/types/split';

export interface ListSplitBillsParams {
  status?: SplitStatus;
  keyword?: string;
  page?: number;
  size?: number;
}

export const splitService = {
  list: async (params?: ListSplitBillsParams) => {
    const response = await api.get<SingleResponse<SplitBillPageResponse>>('/split-bills', {
      params,
    });
    return response.data;
  },

  getById: async (id: string, participantFilter?: ParticipantFilter) => {
    const response = await api.get<SingleResponse<SplitBillDetailResponse>>(`/split-bills/${id}`, {
      params: participantFilter ? { participantFilter } : undefined,
    });
    return response.data;
  },

  create: async (payload: CreateSplitBillRequest) => {
    const response = await api.post<SingleResponse<SplitBillDetailResponse>>('/split-bills', payload);
    return response.data;
  },

  updateParticipantPaymentStatus: async (
    billId: string,
    participantId: string,
    payload: UpdateParticipantPaymentStatusRequest,
  ) => {
    const response = await api.patch<SingleResponse<SplitBillDetailResponse>>(
      `/split-bills/${billId}/participants/${participantId}/status`,
      payload,
    );
    return response.data;
  },

  delete: async (billId: string) => {
    const response = await api.delete<SuccessResponse>(`/split-bills/${billId}`);
    return response.data;
  },

  getPublic: async (shareToken: string) => {
    const response = await api.get<SingleResponse<PublicSplitBillResponse>>(
      `/public/split-bills/${encodeURIComponent(shareToken)}`,
    );
    return response.data;
  },
};
