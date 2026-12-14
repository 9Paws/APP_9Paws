export type ProviderTypeApi = 'BANK' | 'E_WALLET';

export interface ProviderResponse {
  id: string;
  code: string;
  binCode?: string;
  shortName: string;
  fullName: string;
  type: ProviderTypeApi;
  logoUrl?: string;
  vietqrSupported?: boolean;
}
