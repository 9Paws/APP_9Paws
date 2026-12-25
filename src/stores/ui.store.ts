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
  isExpenseVisible: boolean;
  setExpenseVisible: (visible: boolean) => void;
  toggleExpenseVisible: () => void;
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
  isExpenseVisible: false,
  setExpenseVisible: (visible) => set({ isExpenseVisible: visible }),
  toggleExpenseVisible: () =>
    set((state) => ({ isExpenseVisible: !state.isExpenseVisible })),
  pendingReceivingQr: null,
  setPendingReceivingQr: (data) => set({ pendingReceivingQr: data }),
}));