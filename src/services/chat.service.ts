import { api } from '@/lib/api';
import type { SingleResponse, SuccessResponse } from '@/types';
import type {
  ChatHistoryResponse,
  ChatMessageResponse,
  ChatMode,
  ConfirmChatDraftRequest,
  ConfirmChatDraftResponse,
  SendChatMessageRequest,
  SendChatMessageResponse,
  UpdateChatDraftRequest,
} from '@/types/chat';

export const chatService = {
  getMessages: async (params?: { mode?: ChatMode; page?: number; size?: number }) => {
    const response = await api.get<SingleResponse<ChatHistoryResponse>>('/chat/messages', { params });
    return response.data;
  },

  sendMessage: async (payload: SendChatMessageRequest) => {
    const response = await api.post<SingleResponse<SendChatMessageResponse>>('/chat/messages', payload);
    return response.data;
  },

  clearHistory: async (mode?: ChatMode) => {
    const response = await api.delete<SuccessResponse>('/chat/messages', {
      params: mode ? { mode } : undefined,
    });
    return response.data;
  },

  confirmTransactionDraft: async (
    messageId: string,
    payload: ConfirmChatDraftRequest,
  ) => {
    const response = await api.post<SingleResponse<ConfirmChatDraftResponse>>(
      `/chat/messages/${messageId}/confirm-transaction`,
      payload,
    );
    return response.data;
  },

  updateDraft: async (messageId: string, payload: UpdateChatDraftRequest) => {
    const response = await api.patch<SingleResponse<ChatMessageResponse>>(
      `/chat/messages/${messageId}/draft`,
      payload,
    );
    return response.data;
  },

  getSuggestions: async () => {
    const response = await api.get<
      SingleResponse<{
        advisorSuggestions: string[];
        addTransactionSuggestions: string[];
      }>
    >('/chat/suggestions');
    return response.data;
  },
};
