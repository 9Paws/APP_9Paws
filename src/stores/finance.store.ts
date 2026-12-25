import { create } from 'zustand';
import { z } from 'zod';
import { STORAGE_KEYS } from '@/lib/constants';
import {
  DEMO_DATA_VERSION,
  buildDemoBudgets,
  buildDemoRecurringPlans,
  buildDemoSplitBills,
  buildDemoTransactions,
} from '@/lib/demo-seed';
import { formatShortTime, toDateKey } from '@/lib/format';
import { readLocalJson, writeLocalJson } from '@/lib/local-db';
import { getItem, setItem } from '@/lib/secure-storage';
import { isValidRealShareToken } from '@/lib/split-url';
import { enqueueOrSyncMutation } from '@/lib/sync-queue';
import { useSettingsStore } from '@/stores/settings.store';
import {
  cancelRecurringNotification,
  scheduleRecurringNotification,
} from '@/services/notification.service';

export type TransactionKind = 'expense' | 'income';
export type RecurringFrequency = 'daily' | 'weekly' | 'monthly' | 'yearly';
export type SplitMode = 'equal' | 'itemized' | 'custom';

export interface CategoryItem {
  id: string;
  name: string;
  icon: string;
  color: string;
  type: TransactionKind;
  isDefault?: boolean;
  userId?: string | null;
  groupName?: string | null;
  isPopular?: boolean;
  createdAt?: string;
}

export interface RecurringTransaction {
  id: string;
  name: string;
  type: TransactionKind;
  categoryId: string;
  frequency: RecurringFrequency;
  startDate: string;
  amount: number;
  repeatCount: number | null;
  note: string;
  isEnabled: boolean;
  walletId?: string;
  dayOfPeriod?: number | null;
  endDate?: string | null;
  nextOccurrenceDate?: string;
  createdAt?: string;
  updatedAt?: string;
}

export const TransactionSchema = z.object({
  id: z.string(),
  type: z.enum(['expense', 'income']),
  amount: z.number().positive(),
  categoryId: z.string(),
  walletName: z.string(),
  walletId: z.string().optional(),
  note: z.string(),
  date: z.string(), // YYYY-MM-DD
  time: z.string(), // HH:mm
  source: z.enum(['MANUAL', 'AI_CHAT', 'RECURRING', 'SPLIT_BILL']).optional(),
  createdAt: z.string(),
  updatedAt: z.string().optional(),
});

export type TransactionItem = z.infer<typeof TransactionSchema>;

export const BudgetSchema = z.object({
  id: z.string(),
  title: z.string(),
  categoryId: z.string().nullable(), // null = total budget
  limit: z.number().positive(),
  color: z.string(),
  month: z.number().int().min(1).max(12).optional(),
  year: z.number().int().optional(),
  alertThreshold: z.number().int().optional(),
  createdAt: z.string().optional(),
  updatedAt: z.string().optional(),
});

export type BudgetItem = z.infer<typeof BudgetSchema>;

export const SplitMemberSchema = z.object({
  id: z.string(),
  name: z.string(),
  isHost: z.boolean(),
  amount: z.number().nonnegative(),
  paid: z.boolean(),
  paidAt: z.string().nullable(),
  paidMethod: z.enum(['transfer', 'cash']).nullable(),
  linkedTxId: z.string().nullable().optional(),
  paidWalletName: z.string().nullable().optional(),
  pendingConfirmation: z.boolean().optional(),
  pendingConfirmedAt: z.string().nullable().optional(),
  avatarUrl: z.string().nullable().optional(),
  vietqrPayload: z.string().nullable().optional(),
  isAutoBalanced: z.boolean().optional(),
  customNote: z.string().nullable().optional(),
});

export type SplitMember = z.infer<typeof SplitMemberSchema>;

export interface SplitPaymentTxOptions {
  recordTx?: boolean;
  txType?: TransactionKind;
  walletName?: string;
  categoryId?: string;
  note?: string;
  date?: string;
  time?: string;
}

export const SplitDishSchema = z.object({
  id: z.string(),
  name: z.string(),
  price: z.number().nonnegative(),
  quantity: z.number().int().positive().optional(),
  unitPrice: z.number().nonnegative().optional(),
  memberIds: z.array(z.string()),
});

export type SplitDish = z.infer<typeof SplitDishSchema>;

export const SplitBillSchema = z.object({
  id: z.string(),
  title: z.string(),
  totalAmount: z.number().positive(),
  date: z.string(),
  time: z.string(),
  location: z.string(),
  hostId: z.string(),
  isOwnerHost: z.boolean().optional(),
  mode: z.enum(['equal', 'itemized', 'custom']),
  members: z.array(SplitMemberSchema),
  dishes: z.array(SplitDishSchema),
  bankName: z.string(),
  bankBin: z.string().optional(),
  accountNumber: z.string(),
  accountHolder: z.string(),
  transferNote: z.string().optional(),
  categoryId: z.string().optional(),
  walletName: z.string().optional(),
  receivingWalletId: z.string().optional(),
  tag: z.string().nullable().optional(),
  locationAddress: z.string().nullable().optional(),
  latitude: z.number().nullable().optional(),
  longitude: z.number().nullable().optional(),
  shareToken: z.string().optional(),
  status: z.enum(['COLLECTING', 'COMPLETED']).optional(),
  createdAt: z.string(),
  updatedAt: z.string().optional(),
});

export type SplitBill = z.infer<typeof SplitBillSchema>;

export const DEFAULT_CATEGORIES: readonly CategoryItem[] = [
  // Primary 8 Expense categories
  { id: 'exp-food', name: 'Ẩm thực', icon: 'Utensils', color: '#FF6B35', type: 'expense', isDefault: true },
  { id: 'exp-shopping', name: 'Mua sắm', icon: 'ShoppingBag', color: '#F59E0B', type: 'expense', isDefault: true },
  { id: 'exp-transport', name: 'Đi lại', icon: 'Bus', color: '#0EA5E9', type: 'expense', isDefault: true },
  { id: 'exp-education', name: 'Học tập', icon: 'GraduationCap', color: '#8B5CF6', type: 'expense', isDefault: true },
  { id: 'exp-health', name: 'Y tế', icon: 'HeartPulse', color: '#EC4899', type: 'expense', isDefault: true },
  { id: 'exp-entertainment', name: 'Giải trí', icon: 'Gamepad2', color: '#22C55E', type: 'expense', isDefault: true },
  { id: 'exp-bills', name: 'Hóa đơn', icon: 'Zap', color: '#6366F1', type: 'expense', isDefault: true },
  { id: 'exp-savings', name: 'Tiết kiệm', icon: 'Wallet', color: '#D97706', type: 'expense', isDefault: true },
  // Secondary Expense categories
  { id: 'exp-phone', name: 'Điện thoại', icon: 'Smartphone', color: '#EC4899', type: 'expense', isDefault: true },
  { id: 'exp-beauty', name: 'Làm đẹp', icon: 'Scissors', color: '#FB7185', type: 'expense', isDefault: true },
  { id: 'exp-sport', name: 'Thể thao', icon: 'Dumbbell', color: '#A855F7', type: 'expense', isDefault: true },
  { id: 'exp-social', name: 'Giao lưu', icon: 'Users', color: '#38BDF8', type: 'expense', isDefault: true },
  { id: 'exp-clothes', name: 'Quần áo', icon: 'Shirt', color: '#FB923C', type: 'expense', isDefault: true },
  { id: 'exp-coffee', name: 'Cà phê', icon: 'Coffee', color: '#B45309', type: 'expense', isDefault: true },
  { id: 'exp-home', name: 'Gia đình', icon: 'Home', color: '#EC4899', type: 'expense', isDefault: true },
  { id: 'exp-other', name: 'Khác', icon: 'Package', color: '#6B7280', type: 'expense', isDefault: true },
  // Primary 8 Income categories
  { id: 'inc-salary', name: 'Tiền lương', icon: 'Briefcase', color: '#10B981', type: 'income', isDefault: true },
  { id: 'inc-bonus', name: 'Thưởng KPI', icon: 'Sparkles', color: '#F59E0B', type: 'income', isDefault: true },
  { id: 'inc-freelance', name: 'Làm thêm', icon: 'Laptop', color: '#6366F1', type: 'income', isDefault: true },
  { id: 'inc-invest', name: 'Đầu tư', icon: 'TrendingUp', color: '#059669', type: 'income', isDefault: true },
  { id: 'inc-debt-collect', name: 'Thu nợ bill', icon: 'Users', color: '#0EA5E9', type: 'income', isDefault: true },
  { id: 'inc-interest', name: 'Tiền lãi', icon: 'Wallet', color: '#EC4899', type: 'income', isDefault: true },
  { id: 'inc-gift', name: 'Quà tặng', icon: 'Gift', color: '#FB7185', type: 'income', isDefault: true },
  { id: 'inc-other', name: 'Thu khác', icon: 'Package', color: '#6B7280', type: 'income', isDefault: true },
] as const;

const DATA_VERSION_FRESH = DEMO_DATA_VERSION;

interface FinanceState {
  isLoaded: boolean;
  categories: CategoryItem[];
  recurringPlans: RecurringTransaction[];
  transactions: TransactionItem[];
  budgets: BudgetItem[];
  splitBills: SplitBill[];

  loadFinanceData: () => Promise<void>;
  addCategory: (cat: Omit<CategoryItem, 'id'>) => Promise<void>;
  updateCategory: (id: string, updates: Partial<CategoryItem>) => Promise<void>;
  deleteCategory: (id: string) => Promise<void>;
  reorderCategories: (type: TransactionKind, fromIndex: number, toIndex: number) => Promise<void>;

  addTransaction: (tx: Omit<TransactionItem, 'id' | 'createdAt'>) => Promise<TransactionItem>;
  updateTransaction: (id: string, updates: Partial<Omit<TransactionItem, 'id' | 'createdAt'>>) => Promise<void>;
  deleteTransaction: (id: string) => Promise<void>;

  upsertBudget: (budget: Omit<BudgetItem, 'id'> & { id?: string }) => Promise<void>;
  deleteBudget: (id: string) => Promise<void>;

  addSplitBill: (
    bill: Omit<SplitBill, 'id' | 'createdAt'> & { id?: string; createdAt?: string },
  ) => Promise<SplitBill>;
  upsertSplitBill: (bill: SplitBill) => Promise<void>;
  toggleSplitMemberPaid: (
    billId: string,
    memberId: string,
    method: 'transfer' | 'cash' | null,
    txOptions?: SplitPaymentTxOptions,
  ) => Promise<void>;
  markSplitMemberPendingConfirmation: (billId: string, memberId: string) => Promise<void>;
  setSplitMemberPendingConfirmation: (
    billId: string,
    memberId: string,
    pending: boolean,
  ) => Promise<void>;
  deleteSplitBill: (billId: string) => Promise<void>;

  restoreFinanceBackup: (data: {
    categories?: CategoryItem[];
    transactions?: TransactionItem[];
    budgets?: BudgetItem[];
    recurringPlans?: RecurringTransaction[];
    splitBills?: SplitBill[];
  }) => Promise<void>;
  hydrateFromServer: (data: {
    categories?: CategoryItem[];
    transactions?: TransactionItem[];
    budgets?: BudgetItem[];
    recurringPlans?: RecurringTransaction[];
    splitBills?: SplitBill[];
  }) => Promise<void>;

  addRecurringPlan: (plan: Omit<RecurringTransaction, 'id'>) => Promise<void>;
  updateRecurringPlan: (id: string, updates: Partial<RecurringTransaction>) => Promise<void>;
  deleteRecurringPlan: (id: string) => Promise<void>;
  toggleRecurringPlan: (id: string, isEnabled: boolean) => Promise<void>;
}

export const useFinanceStore = create<FinanceState>((set, get) => ({
  isLoaded: false,
  categories: [...DEFAULT_CATEGORIES],
  recurringPlans: [],
  transactions: [],
  budgets: [],
  splitBills: [],

  loadFinanceData: async () => {
    try {
      const version = await getItem(STORAGE_KEYS.DATA_VERSION);
      if (version !== DATA_VERSION_FRESH) {
        await Promise.all([
          writeLocalJson(STORAGE_KEYS.TRANSACTIONS, buildDemoTransactions()),
          writeLocalJson(STORAGE_KEYS.BUDGETS, buildDemoBudgets()),
          writeLocalJson(STORAGE_KEYS.RECURRING_TRANSACTIONS, buildDemoRecurringPlans()),
          writeLocalJson(STORAGE_KEYS.SPLIT_BILLS, buildDemoSplitBills()),
          setItem(STORAGE_KEYS.DATA_VERSION, DATA_VERSION_FRESH),
        ]);
      }

      const [rawCategories, rawPlans, rawTransactions, rawBudgets, rawSplits] = await Promise.all([
        readLocalJson<CategoryItem[]>(STORAGE_KEYS.CATEGORIES),
        readLocalJson<RecurringTransaction[]>(STORAGE_KEYS.RECURRING_TRANSACTIONS),
        readLocalJson<unknown>(STORAGE_KEYS.TRANSACTIONS),
        readLocalJson<unknown>(STORAGE_KEYS.BUDGETS),
        readLocalJson<unknown>(STORAGE_KEYS.SPLIT_BILLS),
      ]);

      let categories: CategoryItem[] = [...DEFAULT_CATEGORIES];
      if (Array.isArray(rawCategories) && rawCategories.length > 0) {
        categories = rawCategories;
      }

      let recurringPlans: RecurringTransaction[] = [];
      if (Array.isArray(rawPlans)) {
        recurringPlans = rawPlans;
      }

      let transactions: TransactionItem[] = [];
      if (rawTransactions) {
        const parsed = z.array(TransactionSchema).safeParse(rawTransactions);
        if (parsed.success) {
          transactions = parsed.data;
        }
      }

      let budgets: BudgetItem[] = [];
      if (rawBudgets) {
        const parsed = z.array(BudgetSchema).safeParse(rawBudgets);
        if (parsed.success) {
          budgets = parsed.data;
        }
      }

      let splitBills: SplitBill[] = [];
      if (rawSplits) {
        const parsed = z.array(SplitBillSchema).safeParse(rawSplits);
        if (parsed.success) {
          splitBills = parsed.data;
        }
      }

      set({
        isLoaded: true,
        categories,
        recurringPlans,
        transactions,
        budgets,
        splitBills,
      });
    } catch {
      set({ isLoaded: true });
    }
  },

  addCategory: async (cat) => {
    const newCat: CategoryItem = {
      ...cat,
      id: `cat-${Date.now()}`,
      isDefault: false,
    };
    const next = [...get().categories, newCat];
    set({ categories: next });
    await writeLocalJson(STORAGE_KEYS.CATEGORIES, next);
    void enqueueOrSyncMutation({
      entity: 'category',
      action: 'create',
      localId: newCat.id,
      payload: { ...newCat },
    });
  },

  updateCategory: async (id, updates) => {
    const next = get().categories.map((c) => (c.id === id ? { ...c, ...updates } : c));
    set({ categories: next });
    await writeLocalJson(STORAGE_KEYS.CATEGORIES, next);
    const updated = next.find((c) => c.id === id);
    if (updated) {
      void enqueueOrSyncMutation({
        entity: 'category',
        action: 'update',
        localId: id,
        payload: { ...updated },
      });
    }
  },

  deleteCategory: async (id) => {
    const next = get().categories.filter((c) => c.id !== id);
    set({ categories: next });
    await writeLocalJson(STORAGE_KEYS.CATEGORIES, next);
    void enqueueOrSyncMutation({
      entity: 'category',
      action: 'delete',
      localId: id,
      payload: {},
    });
  },

  reorderCategories: async (type, fromIndex, toIndex) => {
    const all = get().categories;
    const sameType = all.filter((c) => c.type === type);
    const otherType = all.filter((c) => c.type !== type);

    if (
      fromIndex < 0 ||
      toIndex < 0 ||
      fromIndex >= sameType.length ||
      toIndex >= sameType.length ||
      fromIndex === toIndex
    ) {
      return;
    }

    const [moved] = sameType.splice(fromIndex, 1);
    sameType.splice(toIndex, 0, moved);

    const next = type === 'expense' ? [...sameType, ...otherType] : [...otherType, ...sameType];
    set({ categories: next });
    await writeLocalJson(STORAGE_KEYS.CATEGORIES, next);
  },

  addTransaction: async (tx) => {
    const newTx: TransactionItem = {
      ...tx,
      id: `tx-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      createdAt: new Date().toISOString(),
    };
    const next = [newTx, ...get().transactions];
    set({ transactions: next });
    await writeLocalJson(STORAGE_KEYS.TRANSACTIONS, next);
    const delta = tx.type === 'income' ? tx.amount : -tx.amount;
    await useSettingsStore.getState().adjustWalletBalance(tx.walletName, delta);

    const cat = get().categories.find((c) => c.id === newTx.categoryId);
    void enqueueOrSyncMutation({
      entity: 'transaction',
      action: 'create',
      localId: newTx.id,
      payload: {
        ...newTx,
        categoryName: cat?.name,
      },
    });
    return newTx;
  },

  updateTransaction: async (id, updates) => {
    const existing = get().transactions.find((t) => t.id === id);
    if (!existing) return;

    const updated: TransactionItem = { ...existing, ...updates };
    const next = get().transactions.map((t) => (t.id === id ? updated : t));
    set({ transactions: next });
    await writeLocalJson(STORAGE_KEYS.TRANSACTIONS, next);

    const oldDelta = existing.type === 'income' ? existing.amount : -existing.amount;
    const newDelta = updated.type === 'income' ? updated.amount : -updated.amount;
    const walletCtrl = useSettingsStore.getState();

    if (existing.walletName === updated.walletName) {
      const diff = newDelta - oldDelta;
      if (diff !== 0) {
        await walletCtrl.adjustWalletBalance(updated.walletName, diff);
      }
    } else {
      await walletCtrl.adjustWalletBalance(existing.walletName, -oldDelta);
      await walletCtrl.adjustWalletBalance(updated.walletName, newDelta);
    }

    const cat = get().categories.find((c) => c.id === updated.categoryId);
    void enqueueOrSyncMutation({
      entity: 'transaction',
      action: 'update',
      localId: id,
      payload: {
        ...updated,
        categoryName: cat?.name,
      },
    });
  },

  deleteTransaction: async (id) => {
    const existing = get().transactions.find((t) => t.id === id);
    const next = get().transactions.filter((t) => t.id !== id);
    set({ transactions: next });
    await writeLocalJson(STORAGE_KEYS.TRANSACTIONS, next);

    if (existing) {
      const reverseDelta = existing.type === 'income' ? -existing.amount : existing.amount;
      await useSettingsStore.getState().adjustWalletBalance(existing.walletName, reverseDelta);
    }

    void enqueueOrSyncMutation({
      entity: 'transaction',
      action: 'delete',
      localId: id,
      payload: {},
    });
  },

  upsertBudget: async (budget) => {
    const current = get().budgets;
    const targetIdx = budget.id
      ? current.findIndex((b) => b.id === budget.id)
      : current.findIndex((b) => b.categoryId === budget.categoryId);

    let next: BudgetItem[];
    let syncedBudget: BudgetItem;
    let action: 'create' | 'update';

    if (targetIdx >= 0) {
      action = 'update';
      syncedBudget = {
        ...current[targetIdx],
        title: budget.title,
        categoryId: budget.categoryId,
        limit: budget.limit,
        color: budget.color,
      };
      next = current.map((b, idx) => (idx === targetIdx ? syncedBudget : b));
    } else {
      action = 'create';
      syncedBudget = {
        id: `bud-${Date.now()}`,
        title: budget.title,
        categoryId: budget.categoryId,
        limit: budget.limit,
        color: budget.color,
      };
      next = [...current, syncedBudget];
    }

    set({ budgets: next });
    await writeLocalJson(STORAGE_KEYS.BUDGETS, next);
    const cat = syncedBudget.categoryId
      ? get().categories.find((c) => c.id === syncedBudget.categoryId)
      : undefined;
    void enqueueOrSyncMutation({
      entity: 'budget',
      action,
      localId: syncedBudget.id,
      payload: {
        ...syncedBudget,
        categoryName: cat?.name,
      },
    });
  },

  deleteBudget: async (id) => {
    const next = get().budgets.filter((b) => b.id !== id);
    set({ budgets: next });
    await writeLocalJson(STORAGE_KEYS.BUDGETS, next);
    void enqueueOrSyncMutation({
      entity: 'budget',
      action: 'delete',
      localId: id,
      payload: {},
    });
  },

  addSplitBill: async (bill) => {
    const trimmedId = bill.id?.trim();
    if (!trimmedId || trimmedId.startsWith('split-')) {
      throw new Error('Split bill requires a valid server ID.');
    }
    if (!isValidRealShareToken(bill.shareToken, trimmedId)) {
      throw new Error('Split bill requires a valid server shareToken.');
    }
    const created: SplitBill = {
      ...bill,
      id: trimmedId,
      shareToken: bill.shareToken.trim(),
      createdAt: bill.createdAt || new Date().toISOString(),
    };
    const next = [created, ...get().splitBills.filter((b) => b.id !== created.id)];
    set({ splitBills: next });
    await writeLocalJson(STORAGE_KEYS.SPLIT_BILLS, next);
    return created;
  },

  upsertSplitBill: async (bill) => {
    const existing = get().splitBills;
    const exists = existing.some((b) => b.id === bill.id);
    const next = exists
      ? existing.map((b) => (b.id === bill.id ? { ...b, ...bill } : b))
      : [bill, ...existing];
    set({ splitBills: next });
    await writeLocalJson(STORAGE_KEYS.SPLIT_BILLS, next);
  },

  toggleSplitMemberPaid: async (billId, memberId, method, txOptions) => {
    const targetBill = get().splitBills.find((b) => b.id === billId);
    const targetMember = targetBill?.members.find((m) => m.id === memberId);
    if (!targetBill || !targetMember) return;

    const now = new Date();
    const nowIso = now.toISOString();
    const nextPaid = method !== null ? true : !targetMember.paid;
    let linkedTxId: string | null = targetMember.linkedTxId ?? null;
    let paidWalletName: string | null = targetMember.paidWalletName ?? null;

    if (nextPaid) {
      if (txOptions?.recordTx && targetMember.amount > 0 && txOptions.walletName) {
        if (targetMember.linkedTxId) {
          await get().deleteTransaction(targetMember.linkedTxId);
        }
        const createdTx = await get().addTransaction({
          type: txOptions.txType ?? 'expense',
          amount: targetMember.amount,
          categoryId: txOptions.categoryId ?? 'exp-food',
          walletName: txOptions.walletName,
          note: txOptions.note ?? targetBill.title,
          date: txOptions.date ?? toDateKey(now),
          time: txOptions.time ?? formatShortTime(now),
        });
        linkedTxId = createdTx.id;
        paidWalletName = txOptions.walletName;
      }
    } else {
      if (targetMember.linkedTxId) {
        await get().deleteTransaction(targetMember.linkedTxId);
      }
      linkedTxId = null;
      paidWalletName = null;
    }

    const next = get().splitBills.map((bill) => {
      if (bill.id !== billId) return bill;
      return {
        ...bill,
        members: bill.members.map((m) => {
          if (m.id !== memberId) return m;
          return {
            ...m,
            paid: nextPaid,
            paidAt: nextPaid ? nowIso : null,
            paidMethod: nextPaid ? (method ?? 'transfer') : null,
            linkedTxId,
            paidWalletName,
            pendingConfirmation: false,
            pendingConfirmedAt: null,
          };
        }),
      };
    });
    set({ splitBills: next });
    await writeLocalJson(STORAGE_KEYS.SPLIT_BILLS, next);
  },

  markSplitMemberPendingConfirmation: async (billId, memberId) => {
    await get().setSplitMemberPendingConfirmation(billId, memberId, true);
  },

  setSplitMemberPendingConfirmation: async (billId, memberId, pending) => {
    const nowIso = new Date().toISOString();
    const next = get().splitBills.map((bill) => {
      if (bill.id !== billId) return bill;
      return {
        ...bill,
        members: bill.members.map((m) => {
          if (m.id !== memberId) return m;
          return {
            ...m,
            pendingConfirmation: pending,
            pendingConfirmedAt: pending ? nowIso : null,
          };
        }),
      };
    });
    set({ splitBills: next });
    await writeLocalJson(STORAGE_KEYS.SPLIT_BILLS, next);
  },

  deleteSplitBill: async (billId) => {
    const next = get().splitBills.filter((b) => b.id !== billId);
    set({ splitBills: next });
    await writeLocalJson(STORAGE_KEYS.SPLIT_BILLS, next);
  },

  restoreFinanceBackup: async (data) => {
    const categories =
      Array.isArray(data.categories) && data.categories.length > 0
        ? data.categories
        : [...DEFAULT_CATEGORIES];
    const transactions = Array.isArray(data.transactions) ? data.transactions : [];
    const budgets = Array.isArray(data.budgets) ? data.budgets : [];
    const recurringPlans = Array.isArray(data.recurringPlans) ? data.recurringPlans : [];
    const splitBills = Array.isArray(data.splitBills) ? data.splitBills : [];

    set({
      categories,
      transactions,
      budgets,
      recurringPlans,
      splitBills,
    });

    await Promise.all([
      writeLocalJson(STORAGE_KEYS.CATEGORIES, categories),
      writeLocalJson(STORAGE_KEYS.TRANSACTIONS, transactions),
      writeLocalJson(STORAGE_KEYS.BUDGETS, budgets),
      writeLocalJson(STORAGE_KEYS.RECURRING_TRANSACTIONS, recurringPlans),
      writeLocalJson(STORAGE_KEYS.SPLIT_BILLS, splitBills),
    ]);
  },

  hydrateFromServer: async (data) => {
    const current = get();
    const nextState: Partial<FinanceState> = {};
    const writes: Promise<void>[] = [];

    if (Array.isArray(data.categories) && data.categories.length > 0) {
      nextState.categories = data.categories;
      writes.push(writeLocalJson(STORAGE_KEYS.CATEGORIES, data.categories));
    }
    if (Array.isArray(data.transactions)) {
      nextState.transactions = data.transactions;
      writes.push(writeLocalJson(STORAGE_KEYS.TRANSACTIONS, data.transactions));
    }
    if (Array.isArray(data.budgets)) {
      nextState.budgets = data.budgets;
      writes.push(writeLocalJson(STORAGE_KEYS.BUDGETS, data.budgets));
    }
    if (Array.isArray(data.recurringPlans)) {
      nextState.recurringPlans = data.recurringPlans;
      writes.push(writeLocalJson(STORAGE_KEYS.RECURRING_TRANSACTIONS, data.recurringPlans));
    }
    if (Array.isArray(data.splitBills)) {
      nextState.splitBills = data.splitBills;
      writes.push(writeLocalJson(STORAGE_KEYS.SPLIT_BILLS, data.splitBills));
    }

    if (Object.keys(nextState).length > 0) {
      set({ ...current, ...nextState });
      await Promise.all(writes);
    }
  },

  addRecurringPlan: async (plan) => {
    const newPlan: RecurringTransaction = {
      ...plan,
      id: `rec-${Date.now()}`,
    };
    const next = [newPlan, ...get().recurringPlans];
    set({ recurringPlans: next });
    await writeLocalJson(STORAGE_KEYS.RECURRING_TRANSACTIONS, next);

    const cat = get().categories.find((c) => c.id === newPlan.categoryId);
    const catName = cat?.name || newPlan.name;
    await scheduleRecurringNotification(newPlan, catName);
    void enqueueOrSyncMutation({
      entity: 'recurring',
      action: 'create',
      localId: newPlan.id,
      payload: { ...newPlan, categoryName: cat?.name },
    });
  },

  updateRecurringPlan: async (id, updates) => {
    let updatedPlan: RecurringTransaction | undefined;
    const next = get().recurringPlans.map((p) => {
      if (p.id !== id) return p;
      updatedPlan = { ...p, ...updates };
      return updatedPlan;
    });
    set({ recurringPlans: next });
    await writeLocalJson(STORAGE_KEYS.RECURRING_TRANSACTIONS, next);

    if (updatedPlan) {
      const cat = get().categories.find((c) => c.id === updatedPlan?.categoryId);
      const catName = cat?.name || updatedPlan.name;
      await scheduleRecurringNotification(updatedPlan, catName);
      void enqueueOrSyncMutation({
        entity: 'recurring',
        action: 'update',
        localId: id,
        payload: { ...updatedPlan, categoryName: cat?.name },
      });
    }
  },

  deleteRecurringPlan: async (id) => {
    const next = get().recurringPlans.filter((p) => p.id !== id);
    set({ recurringPlans: next });
    await writeLocalJson(STORAGE_KEYS.RECURRING_TRANSACTIONS, next);
    await cancelRecurringNotification(id);
    void enqueueOrSyncMutation({
      entity: 'recurring',
      action: 'delete',
      localId: id,
      payload: {},
    });
  },

  toggleRecurringPlan: async (id, isEnabled) => {
    await get().updateRecurringPlan(id, { isEnabled });
  },
}));