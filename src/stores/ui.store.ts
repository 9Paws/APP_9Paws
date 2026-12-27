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
  hideOverviewAmounts: () => void;
  toggleOverviewAmounts: () => void;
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
  hideOverviewAmounts: () =>
    set((state) =>
      !state.isIncomeVisible && !state.isExpenseVisible
        ? state
        : { isIncomeVisible: false, isExpenseVisible: false },
    ),
  toggleOverviewAmounts: () =>
    set((state) => {
      const next = !(state.isIncomeVisible && state.isExpenseVisible);
      return { isIncomeVisible: next, isExpenseVisible: next };
    }),
  pendingReceivingQr: null,
  setPendingReceivingQr: (data) => set({ pendingReceivingQr: data }),
}));