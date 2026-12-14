import type { SingleResponse } from './common/api.types';
import type { TransactionWalletSummary } from './transaction';

export type SplitMethod = 'EQUAL' | 'BY_ITEM' | 'CUSTOM';
export type SplitStatus = 'COLLECTING' | 'COMPLETED';
export type ParticipantFilter = 'ALL' | 'UNPAID' | 'PAID';
export type PaymentStatus =
  | 'PAID_BY_HOST'
  | 'UNPAID'
  | 'PENDING_CONFIRMATION'
  | 'PAID_TRANSFER'
  | 'PAID_CASH';

export interface CreateSplitParticipantRequest {
  name: string;
  avatarUrl?: string;
  isHost?: boolean;
  amountOwed?: number;
  customNote?: string;
}

export interface CreateSplitItemRequest {
  name: string;
  quantity?: number;
  unitPrice: number;
  sharedParticipantIndexes: number[];
}

export interface CreateSplitBillRequest {
  receivingWalletId: string;
  title: string;
  tag?: string;
  totalAmount: number;
  splitMethod: SplitMethod;
  eventDate: string;
  locationName?: string;
  locationAddress?: string;
  latitude?: number;
  longitude?: number;
  vietqrProviderId?: string;
  vietqrBankBin?: string;
  vietqrAccountNo: string;
  vietqrAccountName: string;
  vietqrTransferMessage?: string;
  autoBalanceHost?: boolean;
  recordHostExpense?: boolean;
  hostExpenseWalletId?: string;
  hostExpenseCategoryId?: string;
  participants: CreateSplitParticipantRequest[];
  items?: CreateSplitItemRequest[];
}

export interface UpdateParticipantPaymentStatusRequest {
  paymentStatus: PaymentStatus;
}

export interface SplitBillParticipantResponse {
  id: string;
  name: string;
  avatarUrl?: string;
  isHost?: boolean;
  isAutoBalanced?: boolean;
  amountOwed?: number;
  customNote?: string;
  paymentStatus?: PaymentStatus;
  paidAt?: string;
  transactionId?: string;
  vietqrPayload?: string;
}

export interface SplitBillItemResponse {
  id: string;
  name: string;
  quantity?: number;
  unitPrice?: number;
  totalPrice?: number;
  shares?: { participantId?: string; participantName?: string; sharedAmount?: number }[];
}

export interface SplitBillDetailResponse {
  id: string;
  title: string;
  tag?: string;
  totalAmount: number;
  splitMethod: SplitMethod;
  eventDate?: string;
  locationName?: string;
  locationAddress?: string;
  latitude?: number;
  longitude?: number;
  status?: SplitStatus;
  shareToken?: string;
  receivingWallet?: TransactionWalletSummary;
  vietqrBankBin?: string;
  vietqrBankName?: string;
  vietqrAccountNo: string;
  vietqrAccountName: string;
  vietqrTransferMessage?: string;
  totalToCollect?: number;
  collectedAmount?: number;
  remainingToCollect?: number;
  paidFriendsCount?: number;
  totalFriendsCount?: number;
  progressPercent?: number;
  allCount?: number;
  unpaidCount?: number;
  paidCount?: number;
  participants: SplitBillParticipantResponse[];
  items: SplitBillItemResponse[];
  createdAt?: string;
  updatedAt?: string;
}

export interface SplitBillSummaryResponse {
  id: string;
  title: string;
  tag?: string;
  totalAmount: number;
  splitMethod?: SplitMethod;
  status?: SplitStatus;
  eventDate?: string;
  locationName?: string;
  shareToken?: string;
  totalToCollect?: number;
  collectedAmount?: number;
  remainingToCollect?: number;
  progressPercent?: number;
  paidFriendsCount?: number;
  totalFriendsCount?: number;
  createdAt?: string;
}

export interface PublicParticipant {
  id: string;
  name: string;
  avatarUrl?: string;
  isHost?: boolean;
  amountOwed?: number;
  customNote?: string;
  paymentStatus?: PaymentStatus;
  paidAt?: string;
  vietqrPayload?: string;
}

export interface PublicSplitBillResponse {
  title: string;
  tag?: string;
  totalAmount: number;
  splitMethod: SplitMethod;
  eventDate?: string;
  locationName?: string;
  locationAddress?: string;
  latitude?: number;
  longitude?: number;
  status?: SplitStatus;
  vietqrBankBin?: string;
  vietqrBankName?: string;
  vietqrAccountNo?: string;
  vietqrAccountName?: string;
  vietqrTransferMessage?: string;
  totalToCollect?: number;
  collectedAmount?: number;
  remainingToCollect?: number;
  paidFriendsCount?: number;
  totalFriendsCount?: number;
  progressPercent?: number;
  participants: PublicParticipant[];
  items: SplitBillItemResponse[];
}

export interface SplitBillPageResponse {
  items: SplitBillSummaryResponse[];
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
  last: boolean;
}

export type SplitBillDetailEnvelope = SingleResponse<SplitBillDetailResponse>;
