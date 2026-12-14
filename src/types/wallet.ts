export type WalletTypeApi = 'BANK' | 'E_WALLET' | 'CASH' | 'PIGGY_BANK';

export interface WalletProviderDto {
  id: string;
  code: string;
  binCode?: string;
  shortName: string;
  fullName: string;
  type: 'BANK' | 'E_WALLET';
  logoUrl?: string;
  vietqrSupported?: boolean;
}

export interface WalletResponse {
  id: string;
  name: string;
  type: WalletTypeApi;
  balance: number;
  isDefault?: boolean;
  targetAmount?: number;
  targetDate?: string;
  progressPercent?: number;
  iconUrl?: string;
  isArchived?: boolean;
  provider?: WalletProviderDto;
  createdAt?: string;
  updatedAt?: string;
}

export interface WalletListResponse {
  totalBalance?: number;
  totalCount?: number;
  wallets: WalletResponse[];
}

export interface CreateWalletRequest {
  name: string;
  type: WalletTypeApi;
  providerId?: string;
  balance?: number;
  isDefault?: boolean;
  targetAmount?: number;
  targetDate?: string;
  iconUrl?: string;
}

export interface UpdateWalletRequest {
  name: string;
  isDefault?: boolean;
  targetAmount?: number;
  targetDate?: string;
  iconUrl?: string;
}
