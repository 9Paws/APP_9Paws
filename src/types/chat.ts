import type { SingleResponse } from './common/api.types';

export type ChatMode = 'ADVISOR_RAG' | 'ADD_TRANSACTION';
export type ChatSender = 'USER' | 'BOT';
export type TransactionType = 'EXPENSE' | 'INCOME';

export interface SendChatMessageRequest {
  chatMode: ChatMode;
  content: string;
}

export interface ChatMessageResponse {
  id: string;
  sender: ChatSender;
  chatMode: ChatMode;
  content: string;
  metadata?: Record<string, unknown>;
  confirmedTransactionId?: string;
  createdAt: string;
}

export interface SendChatMessageResponse {
  userMessage: ChatMessageResponse;
  botMessage: ChatMessageResponse;
}

export interface ConfirmChatDraftRequest {
  type?: TransactionType;
  amount?: number;
  categoryId?: string;
  walletId?: string;
  transactionDate?: string;
  note?: string;
}

export interface ConfirmChatDraftResponse {
  chatMessage: ChatMessageResponse;
  transaction?: Record<string, unknown>;
  walletBalanceAfter?: number;
}

export type UpdateChatDraftRequest = ConfirmChatDraftRequest;

export type ChatHistoryResponse = {
  items: ChatMessageResponse[];
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
  last: boolean;
};

export type ChatHistoryEnvelope = SingleResponse<ChatHistoryResponse>;
