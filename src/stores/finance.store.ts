import { create } from 'zustand';
import { STORAGE_KEYS } from '@/lib/constants';
import { getItem, setItem } from '@/lib/secure-storage';
import {
  cancelRecurringNotification,
  scheduleRecurringNotification,
} from '@/services/notification.service';

export type TransactionKind = 'expense' | 'income';
export type RecurringFrequency = 'daily' | 'weekly' | 'monthly' | 'yearly';

export interface CategoryItem {
  id: string;
  name: string;
  icon: string;
  color: string;
  type: TransactionKind;
  isDefault?: boolean;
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
}

export const DEFAULT_CATEGORIES: readonly CategoryItem[] = [
  // Expense categories
  { id: 'exp-shopping', name: 'Mua sắm', icon: 'ShoppingBag', color: '#F59E0B', type: 'expense', isDefault: true },
  { id: 'exp-food', name: 'Đồ ăn', icon: 'Utensils', color: '#10B981', type: 'expense', isDefault: true },
  { id: 'exp-phone', name: 'Điện thoại', icon: 'Smartphone', color: '#EC4899', type: 'expense', isDefault: true },
  { id: 'exp-entertainment', name: 'Giải trí', icon: 'Gamepad2', color: '#22C55E', type: 'expense', isDefault: true },
  { id: 'exp-education', name: 'Giáo dục', icon: 'GraduationCap', color: '#F15C22', type: 'expense', isDefault: true },
  { id: 'exp-beauty', name: 'Làm đẹp', icon: 'Scissors', color: '#FB7185', type: 'expense', isDefault: true },
  { id: 'exp-sport', name: 'Thể thao', icon: 'Dumbbell', color: '#A855F7', type: 'expense', isDefault: true },
  { id: 'exp-social', name: 'Giao lưu', icon: 'Users', color: '#38BDF8', type: 'expense', isDefault: true },
  { id: 'exp-transport', name: 'Đi lại', icon: 'Bus', color: '#D97706', type: 'expense', isDefault: true },
  { id: 'exp-clothes', name: 'Quần áo', icon: 'Shirt', color: '#FB923C', type: 'expense', isDefault: true },
  { id: 'exp-coffee', name: 'Cà phê', icon: 'Coffee', color: '#B45309', type: 'expense', isDefault: true },
  { id: 'exp-health', name: 'Sức khỏe', icon: 'HeartPulse', color: '#EF4444', type: 'expense', isDefault: true },
  { id: 'exp-home', name: 'Nhà ở', icon: 'Home', color: '#14B8A6', type: 'expense', isDefault: true },
  { id: 'exp-other', name: 'Khác', icon: 'Package', color: '#6B7280', type: 'expense', isDefault: true },
  // Income categories
  { id: 'inc-salary', name: 'Lương', icon: 'Briefcase', color: '#10B981', type: 'income', isDefault: true },
  { id: 'inc-bonus', name: 'Thưởng', icon: 'Sparkles', color: '#F59E0B', type: 'income', isDefault: true },
  { id: 'inc-freelance', name: 'Freelance', icon: 'Laptop', color: '#6366F1', type: 'income', isDefault: true },
  { id: 'inc-invest', name: 'Đầu tư', icon: 'TrendingUp', color: '#059669', type: 'income', isDefault: true },
  { id: 'inc-gift', name: 'Quà tặng', icon: 'Gift', color: '#EC4899', type: 'income', isDefault: true },
  { id: 'inc-other', name: 'Khác', icon: 'Wallet', color: '#6B7280', type: 'income', isDefault: true },
] as const;

interface FinanceState {
  isLoaded: boolean;
  categories: CategoryItem[];
  recurringPlans: RecurringTransaction[];

  loadFinanceData: () => Promise<void>;
  addCategory: (cat: Omit<CategoryItem, 'id'>) => Promise<void>;
  updateCategory: (id: string, updates: Partial<CategoryItem>) => Promise<void>;
  deleteCategory: (id: string) => Promise<void>;
  reorderCategories: (type: TransactionKind, fromIndex: number, toIndex: number) => Promise<void>;

  addRecurringPlan: (plan: Omit<RecurringTransaction, 'id'>) => Promise<void>;
  updateRecurringPlan: (id: string, updates: Partial<RecurringTransaction>) => Promise<void>;
  deleteRecurringPlan: (id: string) => Promise<void>;
  toggleRecurringPlan: (id: string, isEnabled: boolean) => Promise<void>;
}

export const useFinanceStore = create<FinanceState>((set, get) => ({
  isLoaded: false,
  categories: [...DEFAULT_CATEGORIES],
  recurringPlans: [],

  loadFinanceData: async () => {
    try {
      const [rawCategories, rawPlans] = await Promise.all([
        getItem(STORAGE_KEYS.CATEGORIES),
        getItem(STORAGE_KEYS.RECURRING_TRANSACTIONS),
      ]);

      let categories: CategoryItem[] = [...DEFAULT_CATEGORIES];
      if (rawCategories) {
        try {
          const parsed = JSON.parse(rawCategories);
          if (Array.isArray(parsed) && parsed.length > 0) {
            categories = parsed;
          }
        } catch {
          // Keep defaults
        }
      }

      let recurringPlans: RecurringTransaction[] = [];
      if (rawPlans) {
        try {
          const parsed = JSON.parse(rawPlans);
          if (Array.isArray(parsed)) {
            recurringPlans = parsed;
          }
        } catch {
          // Keep empty
        }
      }

      set({ isLoaded: true, categories, recurringPlans });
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
    await setItem(STORAGE_KEYS.CATEGORIES, JSON.stringify(next));
  },

  updateCategory: async (id, updates) => {
    const next = get().categories.map((c) => (c.id === id ? { ...c, ...updates } : c));
    set({ categories: next });
    await setItem(STORAGE_KEYS.CATEGORIES, JSON.stringify(next));
  },

  deleteCategory: async (id) => {
    const next = get().categories.filter((c) => c.id !== id);
    set({ categories: next });
    await setItem(STORAGE_KEYS.CATEGORIES, JSON.stringify(next));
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
    await setItem(STORAGE_KEYS.CATEGORIES, JSON.stringify(next));
  },

  addRecurringPlan: async (plan) => {
    const newPlan: RecurringTransaction = {
      ...plan,
      id: `rec-${Date.now()}`,
    };
    const next = [newPlan, ...get().recurringPlans];
    set({ recurringPlans: next });
    await setItem(STORAGE_KEYS.RECURRING_TRANSACTIONS, JSON.stringify(next));

    const catName =
      get().categories.find((c) => c.id === newPlan.categoryId)?.name || newPlan.name;
    await scheduleRecurringNotification(newPlan, catName);
  },

  updateRecurringPlan: async (id, updates) => {
    let updatedPlan: RecurringTransaction | undefined;
    const next = get().recurringPlans.map((p) => {
      if (p.id !== id) return p;
      updatedPlan = { ...p, ...updates };
      return updatedPlan;
    });
    set({ recurringPlans: next });
    await setItem(STORAGE_KEYS.RECURRING_TRANSACTIONS, JSON.stringify(next));

    if (updatedPlan) {
      const catName =
        get().categories.find((c) => c.id === updatedPlan?.categoryId)?.name || updatedPlan.name;
      await scheduleRecurringNotification(updatedPlan, catName);
    }
  },

  deleteRecurringPlan: async (id) => {
    const next = get().recurringPlans.filter((p) => p.id !== id);
    set({ recurringPlans: next });
    await setItem(STORAGE_KEYS.RECURRING_TRANSACTIONS, JSON.stringify(next));
    await cancelRecurringNotification(id);
  },

  toggleRecurringPlan: async (id, isEnabled) => {
    await get().updateRecurringPlan(id, { isEnabled });
  },
}));