import { create } from 'zustand';

export interface ScannedReceivingAccount {
  raw: string;
  bankBin?: string;
  bankKey?: string;
  bankName?: string;
  accountNumber?: string;
  accountHolder?: string;
}

interface UiState {
  isTabBarHidden: boolean;
  setTabBarHidden: (hidden: boolean) => void;
  isIncomeVisible: boolean;
  setIncomeVisible: (visible: boolean) => void;
  toggleIncomeVisible: () => void;
  pendingReceivingQr: ScannedReceivingAccount | null;
  setPendingReceivingQr: (data: ScannedReceivingAccount | null) => void;
}

export const useUiStore = create<UiState>((set) => ({
  isTabBarHidden: false,
  setTabBarHidden: (hidden) =>
    set((state) =>
      state.isTabBarHidden === hidden ? state : { isTabBarHidden: hidden },
    ),
  isIncomeVisible: false,
  setIncomeVisible: (visible) => set({ isIncomeVisible: visible }),
  toggleIncomeVisible: () =>
    set((state) => ({ isIncomeVisible: !state.isIncomeVisible })),
  pendingReceivingQr: null,
  setPendingReceivingQr: (data) => set({ pendingReceivingQr: data }),
}));