import i18n from '@/i18n';
import { STORAGE_KEYS } from '@/lib/constants';
import { readLocalJson, writeLocalJson } from '@/lib/local-db';
import { budgetService } from '@/services/budget.service';
import { categoryService } from '@/services/category.service';
import { providerService } from '@/services/provider.service';
import { recurringService } from '@/services/recurring.service';
import { splitService } from '@/services/split.service';
import { transactionService } from '@/services/transaction.service';
import { userService } from '@/services/user.service';
import { walletService } from '@/services/wallet.service';
import { useAuthStore } from '@/stores/auth.store';
import {
  DEFAULT_CATEGORIES,
  useFinanceStore,
  type BudgetItem,
  type CategoryItem,
  type RecurringFrequency,
  type RecurringTransaction,
  type SplitBill,
  type SplitDish,
  type SplitMember,
  type TransactionItem,
} from '@/stores/finance.store';
import { useSettingsStore, type WalletItem } from '@/stores/settings.store';
import type { CategoryResponse } from '@/types/category';
import type { ProviderResponse } from '@/types/provider';
import type { RecurringFrequencyApi } from '@/types/recurring';
import type {
  CreateSplitItemRequest,
  CreateSplitParticipantRequest,
  PaymentStatus,
  SplitBillDetailResponse,
  SplitMethod,
} from '@/types/split';
import type { WalletResponse, WalletTypeApi } from '@/types/wallet';

export interface CloudSyncSummary {
  walletsCreated: number;
  transactionsCreated: number;
  budgetsCreated: number;
  recurringCreated: number;
  splitBillsCreated: number;
  skippedCount: number;
  failedCount: number;
}

export interface PullSyncSummary {
  walletsCount: number;
  categoriesCount: number;
  transactionsCount: number;
  budgetsCount: number;
  recurringCount: number;
  splitBillsCount: number;
}

function mapWalletType(type: WalletItem['type']): WalletTypeApi {
  switch (type) {
    case 'bank':
      return 'BANK';
    case 'wallet':
      return 'E_WALLET';
    case 'payment_account':
      return 'PIGGY_BANK';
    case 'cash':
    default:
      return 'CASH';
  }
}

function mapApiWalletType(type: WalletTypeApi): WalletItem['type'] {
  switch (type) {
    case 'BANK':
      return 'bank';
    case 'E_WALLET':
      return 'wallet';
    case 'PIGGY_BANK':
      return 'payment_account';
    case 'CASH':
    default:
      return 'cash';
  }
}

function matchProviderId(
  wallet: WalletItem,
  providers: ProviderResponse[],
): string | undefined {
  if (wallet.providerId) return wallet.providerId;
  const key = (wallet.icon || wallet.bankName || wallet.name).trim().toLowerCase();
  const match = providers.find(
    (p) =>
      p.code.toLowerCase() === key ||
      p.shortName.toLowerCase() === key ||
      p.shortName.toLowerCase().includes(key) ||
      p.fullName.toLowerCase().includes(key),
  );
  return match?.id;
}

function buildCategoryLookup(
  serverCategories: CategoryResponse[],
  localCategories: { id: string; name: string; type: 'expense' | 'income' }[],
): Map<string, string> {
  const map = new Map<string, string>();
  const fallbackExpense = serverCategories.find((c) => c.type === 'EXPENSE')?.id;
  const fallbackIncome = serverCategories.find((c) => c.type === 'INCOME')?.id;

  for (const local of localCategories) {
    if (serverCategories.some((sc) => sc.id === local.id)) {
      map.set(local.id, local.id);
      continue;
    }
    const targetType = local.type === 'income' ? 'INCOME' : 'EXPENSE';
    const normName = local.name.trim().toLowerCase();
    const matched = serverCategories.find(
      (sc) => sc.type === targetType && sc.name.trim().toLowerCase() === normName,
    );
    const resolvedId = matched?.id ?? (targetType === 'INCOME' ? fallbackIncome : fallbackExpense);
    if (resolvedId) {
      map.set(local.id, resolvedId);
    }
  }

  return map;
}

function mapSplitMethod(mode: SplitBill['mode']): SplitMethod {
  if (mode === 'itemized') return 'BY_ITEM';
  if (mode === 'custom') return 'CUSTOM';
  return 'EQUAL';
}

function mapApiSplitMethod(method: SplitMethod): SplitBill['mode'] {
  if (method === 'BY_ITEM') return 'itemized';
  if (method === 'CUSTOM') return 'custom';
  return 'equal';
}

function mapApiWalletToLocal(
  sw: WalletResponse,
  existingLocalWallets: WalletItem[],
): WalletItem {
  const localMatch = existingLocalWallets.find(
    (lw) => lw.id === sw.id || lw.name.trim().toLowerCase() === sw.name.trim().toLowerCase(),
  );
  return {
    id: sw.id,
    name: sw.name,
    bankName: sw.provider?.shortName ?? localMatch?.bankName,
    nickname: localMatch?.nickname,
    type: mapApiWalletType(sw.type),
    balance: Number(sw.balance ?? 0),
    color: localMatch?.color,
    icon: sw.provider?.code?.toLowerCase() ?? localMatch?.icon,
    iconBase64: localMatch?.iconBase64,
    isDefault: Boolean(sw.isDefault),
    linkedAppPackage: localMatch?.linkedAppPackage,
    accountNumber: localMatch?.accountNumber,
    accountHolder: localMatch?.accountHolder,
    providerId: sw.provider?.id ?? localMatch?.providerId ?? null,
    targetAmount: sw.targetAmount ?? null,
    targetDate: sw.targetDate ?? null,
    isArchived: Boolean(sw.isArchived),
    createdAt: sw.createdAt,
    updatedAt: sw.updatedAt,
  };
}

function mapApiSplitDetailToLocal(remote: SplitBillDetailResponse): SplitBill {
  const eventIso = remote.eventDate || remote.createdAt || new Date().toISOString();
  const dateKey = eventIso.slice(0, 10);
  const timeStr = eventIso.length >= 16 ? eventIso.slice(11, 16) : '19:00';
  const host = remote.participants.find((p) => p.isHost);

  const members: SplitMember[] = remote.participants.map((p) => {
    const status = p.paymentStatus;
    const paid = Boolean(p.isHost || status === 'PAID_TRANSFER' || status === 'PAID_CASH' || status === 'PAID_BY_HOST');
    const paidMethod: 'transfer' | 'cash' | null =
      status === 'PAID_CASH' ? 'cash' : paid ? 'transfer' : null;
    return {
      id: p.id,
      name: p.name,
      isHost: Boolean(p.isHost),
      amount: Math.round(Number(p.amountOwed ?? 0)),
      paid,
      paidAt: p.paidAt ?? null,
      paidMethod,
      linkedTxId: p.transactionId ?? null,
      pendingConfirmation: status === 'PENDING_CONFIRMATION',
      avatarUrl: p.avatarUrl ?? null,
      vietqrPayload: p.vietqrPayload ?? null,
      isAutoBalanced: p.isAutoBalanced,
      customNote: p.customNote ?? null,
    };
  });

  const dishes: SplitDish[] = (remote.items ?? []).map((item) => ({
    id: item.id,
    name: item.name,
    price: Math.round(Number(item.totalPrice ?? item.unitPrice ?? 0)),
    quantity: item.quantity ?? 1,
    unitPrice: item.unitPrice ?? undefined,
    memberIds: (item.shares ?? [])
      .map((s) => s.participantId)
      .filter((id): id is string => Boolean(id)),
  }));

  return {
    id: remote.id,
    title: remote.title,
    totalAmount: Math.round(Number(remote.totalAmount ?? 0)),
    date: dateKey,
    time: timeStr,
    location: remote.locationName || '',
    hostId: host?.id || remote.participants[0]?.id || '',
    isOwnerHost: true,
    mode: mapApiSplitMethod(remote.splitMethod),
    members,
    dishes,
    bankName: remote.vietqrBankName || remote.receivingWallet?.providerShortName || '',
    bankBin: remote.vietqrBankBin || undefined,
    accountNumber: remote.vietqrAccountNo || '',
    accountHolder: remote.vietqrAccountName || '',
    transferNote: remote.vietqrTransferMessage || undefined,
    walletName: remote.receivingWallet?.name || undefined,
    receivingWalletId: remote.receivingWallet?.id || undefined,
    tag: remote.tag ?? null,
    locationAddress: remote.locationAddress ?? null,
    latitude: remote.latitude ?? null,
    longitude: remote.longitude ?? null,
    shareToken: remote.shareToken || undefined,
    status: remote.status,
    createdAt: remote.createdAt || eventIso,
    updatedAt: remote.updatedAt,
  };
}

export async function pullServerDataToLocal(
  onProgress?: (progress: number, message: string) => void,
): Promise<PullSyncSummary> {
  if (!useAuthStore.getState().isAuthenticated) {
    throw new Error('UNAUTHENTICATED');
  }

  const summary: PullSyncSummary = {
    walletsCount: 0,
    categoriesCount: 0,
    transactionsCount: 0,
    budgetsCount: 0,
    recurringCount: 0,
    splitBillsCount: 0,
  };

  onProgress?.(10, i18n.t('sync.pullStepProfile'));
  try {
    const profileRes = await userService.getProfile();
    if (profileRes?.data) {
      useAuthStore.getState().updateUser(profileRes.data);
      if (profileRes.data.settings) {
        await useSettingsStore.getState().hydrateFromServerSettings(profileRes.data.settings);
      }
    }
  } catch {
    // Non-fatal: continue pulling domain entities
  }

  onProgress?.(25, i18n.t('sync.pullStepWallets'));
  const localWallets = useSettingsStore.getState().wallets;
  const walletRes = await walletService.list().catch(() => null);
  if (walletRes?.data?.wallets) {
    const activeWallets = walletRes.data.wallets.filter((w) => !w.isArchived);
    const mappedWallets = activeWallets.map((sw) => mapApiWalletToLocal(sw, localWallets));
    await useSettingsStore.getState().setWallets(mappedWallets);
    summary.walletsCount = mappedWallets.length;
  }

  onProgress?.(40, i18n.t('sync.pullStepCategories'));
  let pulledCategories: CategoryItem[] | undefined;
  const catRes = await categoryService.list().catch(() => null);
  if (Array.isArray(catRes?.data) && catRes.data.length > 0) {
    pulledCategories = catRes.data.map((sc) => {
      const defMatch = DEFAULT_CATEGORIES.find(
        (d) =>
          d.type === (sc.type === 'INCOME' ? 'income' : 'expense') &&
          d.name.trim().toLowerCase() === sc.name.trim().toLowerCase(),
      );
      return {
        id: sc.id,
        name: sc.name,
        icon: sc.iconUrl || defMatch?.icon || 'Package',
        color: sc.colorCode || defMatch?.color || '#FF6B35',
        type: sc.type === 'INCOME' ? 'income' : 'expense',
        isDefault: Boolean(sc.isSystem),
        groupName: sc.groupName ?? null,
        isPopular: sc.isPopular,
        createdAt: sc.createdAt,
      };
    });
    summary.categoriesCount = pulledCategories.length;
  }

  onProgress?.(60, i18n.t('sync.pullStepTransactions'));
  let pulledTransactions: TransactionItem[] | undefined;
  const now = new Date();
  const txPromises = Array.from({ length: 6 }, (_, offset) => {
    const d = new Date(now.getFullYear(), now.getMonth() - offset, 1);
    return transactionService
      .list({ month: d.getMonth() + 1, year: d.getFullYear() })
      .catch(() => null);
  });
  const txMonthResults = await Promise.all(txPromises);
  const validTxMonths = txMonthResults.filter((r) => r?.data?.dailyGroups);
  if (validTxMonths.length > 0) {
    const txMap = new Map<string, TransactionItem>();
    for (const monthRes of validTxMonths) {
      for (const group of monthRes?.data?.dailyGroups ?? []) {
        for (const tx of group.transactions ?? []) {
          const iso = tx.transactionDate || `${group.date}T12:00:00.000Z`;
          const dateKey = iso.slice(0, 10) || group.date;
          const timeStr = iso.length >= 16 ? iso.slice(11, 16) : '12:00';
          txMap.set(tx.id, {
            id: tx.id,
            type: tx.type === 'INCOME' ? 'income' : 'expense',
            amount: Number(tx.amount ?? 0),
            categoryId: tx.category?.id || (tx.type === 'INCOME' ? 'inc-other' : 'exp-other'),
            walletId: tx.wallet?.id,
            walletName: tx.wallet?.name || i18n.t('profile.cash'),
            note: tx.note || tx.category?.name || '',
            date: dateKey,
            time: timeStr,
            source: tx.source,
            createdAt: tx.createdAt || iso,
            updatedAt: tx.updatedAt,
          });
        }
      }
    }
    pulledTransactions = Array.from(txMap.values()).sort((a, b) =>
      `${b.date}T${b.time}`.localeCompare(`${a.date}T${a.time}`),
    );
    summary.transactionsCount = pulledTransactions.length;
  }

  onProgress?.(76, i18n.t('sync.pullStepBudgets'));
  let pulledBudgets: BudgetItem[] | undefined;
  const curMonth = now.getMonth() + 1;
  const curYear = now.getFullYear();
  const budgetRes = await budgetService
    .getMonthlyOverview({ month: curMonth, year: curYear })
    .catch(() => null);
  if (budgetRes?.data) {
    const nextBudgets: BudgetItem[] = [];
    if (budgetRes.data.totalBudget) {
      const tb = budgetRes.data.totalBudget;
      nextBudgets.push({
        id: tb.id,
        title: i18n.t('budget.totalBudget'),
        categoryId: null,
        limit: Number(tb.amountLimit ?? 0),
        color: '#FF6B35',
        month: tb.month,
        year: tb.year,
        alertThreshold: tb.alertThreshold,
      });
    }
    for (const cb of budgetRes.data.categoryBudgets ?? []) {
      nextBudgets.push({
        id: cb.id,
        title: cb.category?.name || i18n.t('sync.categoryBudgetFallback'),
        categoryId: cb.category?.id ?? null,
        limit: Number(cb.amountLimit ?? 0),
        color: cb.category?.colorCode || '#FF6B35',
        month: cb.month,
        year: cb.year,
        alertThreshold: cb.alertThreshold,
      });
    }
    pulledBudgets = nextBudgets;
    summary.budgetsCount = nextBudgets.length;
  }

  onProgress?.(86, i18n.t('sync.pullStepRecurring'));
  let pulledRecurring: RecurringTransaction[] | undefined;
  const recRes = await recurringService.list().catch(() => null);
  if (Array.isArray(recRes?.data)) {
    pulledRecurring = recRes.data.map((r) => ({
      id: r.id,
      name: r.title,
      type: r.type === 'INCOME' ? 'income' : 'expense',
      categoryId: r.category?.id || (r.type === 'INCOME' ? 'inc-other' : 'exp-other'),
      frequency: r.frequency.toLowerCase() as RecurringFrequency,
      startDate: r.startDate,
      amount: Number(r.estimatedAmount ?? 0),
      repeatCount: null,
      note: r.title,
      isEnabled: Boolean(r.isActive),
      walletId: r.wallet?.id,
      dayOfPeriod: r.dayOfPeriod ?? null,
      endDate: r.endDate ?? null,
      nextOccurrenceDate: r.nextOccurrenceDate,
      createdAt: r.createdAt,
      updatedAt: r.updatedAt,
    }));
    summary.recurringCount = pulledRecurring.length;
  }

  onProgress?.(94, i18n.t('sync.pullStepSplits'));
  let pulledSplits: SplitBill[] | undefined;
  const splitListRes = await splitService.list({ page: 0, size: 20 }).catch(() => null);
  if (splitListRes?.data?.items) {
    const detailResults = await Promise.all(
      splitListRes.data.items.slice(0, 15).map((item) =>
        splitService.getById(item.id).catch(() => null),
      ),
    );
    pulledSplits = detailResults
      .map((r) => r?.data)
      .filter((d): d is SplitBillDetailResponse => Boolean(d))
      .map(mapApiSplitDetailToLocal);
    summary.splitBillsCount = pulledSplits.length;
  }

  onProgress?.(99, i18n.t('sync.pullStepSaving'));
  await useFinanceStore.getState().hydrateFromServer({
    categories: pulledCategories,
    transactions: pulledTransactions,
    budgets: pulledBudgets,
    recurringPlans: pulledRecurring,
    splitBills: pulledSplits,
  });

  onProgress?.(100, i18n.t('sync.pullStepDone'));
  return summary;
}

export async function syncLocalDataToServer(
  onProgress?: (progress: number, message: string, summary: CloudSyncSummary) => void,
): Promise<CloudSyncSummary> {
  if (!useAuthStore.getState().isAuthenticated) {
    throw new Error('UNAUTHENTICATED');
  }

  const summary: CloudSyncSummary = {
    walletsCreated: 0,
    transactionsCreated: 0,
    budgetsCreated: 0,
    recurringCreated: 0,
    splitBillsCreated: 0,
    skippedCount: 0,
    failedCount: 0,
  };

  const rawIdMap = await readLocalJson<Record<string, string>>(STORAGE_KEYS.SYNC_ID_MAP);
  const idMap: Record<string, string> =
    rawIdMap && typeof rawIdMap === 'object' ? { ...rawIdMap } : {};
  let idMapDirty = false;

  const localWallets = useSettingsStore.getState().wallets;
  const { categories: localCategories, transactions, budgets, recurringPlans, splitBills } =
    useFinanceStore.getState();

  onProgress?.(8, i18n.t('sync.pushStepChecking'), summary);

  const [providersRes, serverWalletsRes, serverCatsRes] = await Promise.all([
    providerService.list().catch(() => ({ data: [] as ProviderResponse[] })),
    walletService.list().catch(() => ({ data: { wallets: [] } })),
    categoryService.list().catch(() => ({ data: [] as CategoryResponse[] })),
  ]);

  const providers = providersRes.data ?? [];
  const serverWallets = serverWalletsRes.data?.wallets ?? [];
  const serverCategories = serverCatsRes.data ?? [];
  const serverWalletIds = new Set(serverWallets.map((sw) => sw.id));

  // 1. Sync Wallets (15% -> 30%)
  const walletIdMap = new Map<string, string>();
  const walletNameMap = new Map<string, string>();

  for (const sw of serverWallets) {
    walletNameMap.set(sw.name.trim().toLowerCase(), sw.id);
    if (sw.provider?.shortName) {
      walletNameMap.set(sw.provider.shortName.trim().toLowerCase(), sw.id);
    }
  }

  for (let i = 0; i < localWallets.length; i++) {
    const lw = localWallets[i];
    const progress = 15 + ((i + 1) / Math.max(1, localWallets.length)) * 15;
    onProgress?.(
      progress,
      i18n.t('sync.pushStepWallets', { current: i + 1, total: localWallets.length }),
      summary,
    );

    const mappedId = idMap[lw.id];
    const existing = serverWallets.find(
      (sw) =>
        sw.id === lw.id ||
        (mappedId && sw.id === mappedId) ||
        sw.name.trim().toLowerCase() === lw.name.trim().toLowerCase() ||
        (lw.bankName &&
          sw.provider?.shortName.trim().toLowerCase() === lw.bankName.trim().toLowerCase()),
    );
    if (existing) {
      walletIdMap.set(lw.id, existing.id);
      walletNameMap.set(lw.name.trim().toLowerCase(), existing.id);
      if (idMap[lw.id] !== existing.id) {
        idMap[lw.id] = existing.id;
        idMapDirty = true;
      }
      summary.skippedCount += 1;
      continue;
    }

    try {
      const created = await walletService.create({
        name: lw.name,
        type: mapWalletType(lw.type),
        providerId: matchProviderId(lw, providers),
        balance: lw.balance,
        isDefault: Boolean(lw.isDefault),
      });
      const createdWallet = created.data;
      if (createdWallet?.id) {
        walletIdMap.set(lw.id, createdWallet.id);
        walletNameMap.set(lw.name.trim().toLowerCase(), createdWallet.id);
        idMap[lw.id] = createdWallet.id;
        idMapDirty = true;
        serverWalletIds.add(createdWallet.id);
        summary.walletsCreated += 1;
      }
    } catch {
      summary.failedCount += 1;
    }
  }

  const defaultServerWalletId =
    Array.from(walletIdMap.values())[0] ?? serverWallets[0]?.id;

  const resolveServerWalletId = (localId?: string, localName?: string): string | undefined => {
    if (localId && walletIdMap.has(localId)) return walletIdMap.get(localId);
    if (localId && idMap[localId] && serverWalletIds.has(idMap[localId])) {
      return idMap[localId];
    }
    if (localName && walletNameMap.has(localName.trim().toLowerCase())) {
      return walletNameMap.get(localName.trim().toLowerCase());
    }
    return defaultServerWalletId;
  };

  // 2. Map Categories
  const categoryIdMap = buildCategoryLookup(serverCategories, localCategories);

  // 3. Sync Transactions (30% -> 62%)
  onProgress?.(32, i18n.t('sync.pushStepComparingTx'), summary);
  const existingTxKeys = new Set<string>();
  const existingTxIds = new Set<string>();
  const now = new Date();

  const txMonthPairs = new Map<string, { month: number; year: number }>();
  for (const tx of transactions) {
    const parts = tx.date.split('-');
    const year = Number.parseInt(parts[0] ?? '', 10);
    const month = Number.parseInt(parts[1] ?? '', 10);
    if (Number.isFinite(year) && Number.isFinite(month) && month >= 1 && month <= 12) {
      txMonthPairs.set(`${year}-${month}`, { month, year });
    }
  }

  const txMonthResults = await Promise.all(
    Array.from(txMonthPairs.values()).map(({ month, year }) =>
      transactionService.list({ month, year }).catch(() => null),
    ),
  );
  for (const res of txMonthResults) {
    for (const group of res?.data?.dailyGroups ?? []) {
      for (const tx of group.transactions) {
        existingTxIds.add(tx.id);
        const txType = tx.type === 'INCOME' ? 'income' : 'expense';
        const txDate = (tx.transactionDate || group.date).slice(0, 10);
        existingTxKeys.add(
          `${txDate}|${txType}|${Math.round(Number(tx.amount))}|${(tx.note || '').trim().toLowerCase()}`,
        );
      }
    }
  }

  for (let i = 0; i < transactions.length; i++) {
    const tx = transactions[i];
    if (i % 3 === 0 || i === transactions.length - 1) {
      const progress = 34 + ((i + 1) / Math.max(1, transactions.length)) * 28;
      onProgress?.(
        progress,
        i18n.t('sync.pushStepTransactions', { current: i + 1, total: transactions.length }),
        summary,
      );
    }

    const mappedTxId = idMap[tx.id];
    const dedupeKey = `${tx.date}|${tx.type}|${Math.round(tx.amount)}|${tx.note.trim().toLowerCase()}`;
    if (
      existingTxIds.has(tx.id) ||
      (mappedTxId && existingTxIds.has(mappedTxId)) ||
      existingTxKeys.has(dedupeKey)
    ) {
      summary.skippedCount += 1;
      continue;
    }
    const walletId = resolveServerWalletId(tx.walletId, tx.walletName);
    const categoryId = categoryIdMap.get(tx.categoryId);
    if (!walletId || !categoryId) {
      summary.failedCount += 1;
      continue;
    }
    try {
      const createdRes = await transactionService.create({
        walletId,
        categoryId,
        type: tx.type === 'income' ? 'INCOME' : 'EXPENSE',
        amount: tx.amount,
        note: tx.note || undefined,
        transactionDate: `${tx.date}T${(tx.time || '12:00').slice(0, 5)}:00.000Z`,
      });
      if (createdRes.data?.id) {
        existingTxIds.add(createdRes.data.id);
        idMap[tx.id] = createdRes.data.id;
        idMapDirty = true;
      }
      existingTxKeys.add(dedupeKey);
      summary.transactionsCreated += 1;
    } catch {
      summary.failedCount += 1;
    }
  }

  // 4. Sync Budgets (62% -> 76%)
  onProgress?.(66, i18n.t('sync.pushStepBudgets'), summary);
  const curMonth = now.getMonth() + 1;
  const curYear = now.getFullYear();

  const budgetMonthPairs = new Map<string, { month: number; year: number }>();
  budgetMonthPairs.set(`${curYear}-${curMonth}`, { month: curMonth, year: curYear });
  for (const b of budgets) {
    const m = b.month ?? curMonth;
    const y = b.year ?? curYear;
    budgetMonthPairs.set(`${y}-${m}`, { month: m, year: y });
  }

  const existingBudgetIds = new Set<string>();
  const existingBudgetKeys = new Set<string>();
  const budgetOverviews = await Promise.all(
    Array.from(budgetMonthPairs.values()).map(({ month, year }) =>
      budgetService.getMonthlyOverview({ month, year }).catch(() => null),
    ),
  );
  for (const overview of budgetOverviews) {
    const data = overview?.data;
    if (!data) continue;
    if (data.totalBudget) {
      existingBudgetIds.add(data.totalBudget.id);
      existingBudgetKeys.add(`${data.year}-${data.month}|__TOTAL__`);
    }
    for (const cb of data.categoryBudgets ?? []) {
      existingBudgetIds.add(cb.id);
      if (cb.category?.id) {
        existingBudgetKeys.add(`${data.year}-${data.month}|${cb.category.id}`);
      }
    }
  }

  for (const b of budgets) {
    const m = b.month ?? curMonth;
    const y = b.year ?? curYear;
    const serverCatId = b.categoryId ? categoryIdMap.get(b.categoryId) : undefined;
    const key = `${y}-${m}|${serverCatId ?? '__TOTAL__'}`;
    const mappedBudgetId = idMap[b.id];
    if (
      existingBudgetIds.has(b.id) ||
      (mappedBudgetId && existingBudgetIds.has(mappedBudgetId)) ||
      existingBudgetKeys.has(key)
    ) {
      summary.skippedCount += 1;
      continue;
    }
    if (b.categoryId && !serverCatId) {
      summary.failedCount += 1;
      continue;
    }
    try {
      const createdRes = await budgetService.create({
        categoryId: serverCatId,
        month: m,
        year: y,
        amountLimit: b.limit,
        alertThreshold: b.alertThreshold ?? 80,
      });
      if (createdRes.data?.id) {
        existingBudgetIds.add(createdRes.data.id);
        idMap[b.id] = createdRes.data.id;
        idMapDirty = true;
      }
      existingBudgetKeys.add(key);
      summary.budgetsCreated += 1;
    } catch {
      summary.failedCount += 1;
    }
  }

  // 5. Sync Recurring Plans (76% -> 88%)
  onProgress?.(78, i18n.t('sync.pushStepRecurring'), summary);
  const existingRecRes = await recurringService.list().catch(() => null);
  const existingRecIds = new Set((existingRecRes?.data ?? []).map((r) => r.id));
  const existingRecTitles = new Set(
    (existingRecRes?.data ?? []).map((r) => r.title.trim().toLowerCase()),
  );

  for (const plan of recurringPlans) {
    const mappedRecId = idMap[plan.id];
    if (
      existingRecIds.has(plan.id) ||
      (mappedRecId && existingRecIds.has(mappedRecId)) ||
      existingRecTitles.has(plan.name.trim().toLowerCase())
    ) {
      summary.skippedCount += 1;
      continue;
    }
    const walletId = resolveServerWalletId(plan.walletId);
    const categoryId = categoryIdMap.get(plan.categoryId);
    if (!walletId || !categoryId) {
      summary.failedCount += 1;
      continue;
    }
    try {
      const createdRes = await recurringService.create({
        walletId,
        categoryId,
        title: plan.name,
        type: plan.type === 'income' ? 'INCOME' : 'EXPENSE',
        estimatedAmount: plan.amount,
        frequency: plan.frequency.toUpperCase() as RecurringFrequencyApi,
        dayOfPeriod: plan.dayOfPeriod ?? undefined,
        startDate: plan.startDate,
        isActive: plan.isEnabled,
      });
      if (createdRes.data?.id) {
        existingRecIds.add(createdRes.data.id);
        idMap[plan.id] = createdRes.data.id;
        idMapDirty = true;
      }
      existingRecTitles.add(plan.name.trim().toLowerCase());
      summary.recurringCreated += 1;
    } catch {
      summary.failedCount += 1;
    }
  }

  // 6. Sync Split Bills (88% -> 99%)
  onProgress?.(90, i18n.t('sync.pushStepSplits'), summary);
  const existingSplitsRes = await splitService.list({ page: 0, size: 100 }).catch(() => null);
  const existingSplitIds = new Set((existingSplitsRes?.data?.items ?? []).map((b) => b.id));
  const existingShareTokens = new Set(
    (existingSplitsRes?.data?.items ?? [])
      .map((b) => b.shareToken?.trim())
      .filter((t): t is string => Boolean(t)),
  );
  const existingSplitTitles = new Set(
    (existingSplitsRes?.data?.items ?? []).map((b) => b.title.trim().toLowerCase()),
  );

  for (const bill of splitBills) {
    const mappedSplitId = idMap[bill.id];
    const cleanToken = bill.shareToken?.trim();
    if (
      existingSplitIds.has(bill.id) ||
      (mappedSplitId && existingSplitIds.has(mappedSplitId)) ||
      (cleanToken && existingShareTokens.has(cleanToken)) ||
      existingSplitTitles.has(bill.title.trim().toLowerCase())
    ) {
      summary.skippedCount += 1;
      continue;
    }
    const receivingWalletId = resolveServerWalletId(bill.receivingWalletId, bill.walletName);
    if (!receivingWalletId) {
      summary.failedCount += 1;
      continue;
    }

    const memberIndexById = new Map<string, number>();
    const participants: CreateSplitParticipantRequest[] = bill.members.map((m, idx) => {
      memberIndexById.set(m.id, idx);
      return {
        name: m.name,
        isHost: m.isHost,
        amountOwed: m.amount,
        customNote: m.customNote ?? undefined,
      };
    });

    const items: CreateSplitItemRequest[] | undefined =
      bill.mode === 'itemized' && bill.dishes.length > 0
        ? bill.dishes.map((d) => ({
            name: d.name,
            quantity: d.quantity ?? 1,
            unitPrice: d.unitPrice ?? d.price,
            sharedParticipantIndexes: d.memberIds
              .map((mid) => memberIndexById.get(mid))
              .filter((idx): idx is number => typeof idx === 'number'),
          }))
        : undefined;

    try {
      const createdRes = await splitService.create({
        receivingWalletId,
        title: bill.title,
        tag: bill.tag ?? undefined,
        totalAmount: bill.totalAmount,
        splitMethod: mapSplitMethod(bill.mode),
        eventDate: `${bill.date}T${(bill.time || '19:00').slice(0, 5)}:00.000Z`,
        locationName: bill.location || undefined,
        locationAddress: bill.locationAddress ?? undefined,
        vietqrBankBin: bill.bankBin || undefined,
        vietqrAccountNo: bill.accountNumber,
        vietqrAccountName: bill.accountHolder,
        vietqrTransferMessage: bill.transferNote || undefined,
        participants,
        items,
      });

      const createdBill = createdRes.data;
      if (createdBill?.id) {
        existingSplitIds.add(createdBill.id);
        idMap[bill.id] = createdBill.id;
        idMapDirty = true;
        if (createdBill.shareToken) {
          existingShareTokens.add(createdBill.shareToken.trim());
        }
      }
      if (createdBill?.id && createdBill.participants?.length) {
        for (const localMember of bill.members) {
          if (localMember.isHost) continue;
          let targetStatus: PaymentStatus | null = null;
          if (localMember.paid) {
            targetStatus = localMember.paidMethod === 'cash' ? 'PAID_CASH' : 'PAID_TRANSFER';
          } else if (localMember.pendingConfirmation) {
            targetStatus = 'PENDING_CONFIRMATION';
          }
          if (!targetStatus) continue;

          const matchedParticipant = createdBill.participants.find(
            (p) => !p.isHost && p.name.trim().toLowerCase() === localMember.name.trim().toLowerCase(),
          );
          if (matchedParticipant?.id) {
            await splitService
              .updateParticipantPaymentStatus(createdBill.id, matchedParticipant.id, {
                paymentStatus: targetStatus,
              })
              .catch(() => {});
          }
        }
      }

      existingSplitTitles.add(bill.title.trim().toLowerCase());
      summary.splitBillsCreated += 1;
    } catch {
      summary.failedCount += 1;
    }
  }

  if (idMapDirty) {
    await writeLocalJson(STORAGE_KEYS.SYNC_ID_MAP, idMap).catch(() => {});
  }

  onProgress?.(100, 'Hoàn tất đồng bộ dữ liệu lên server!', summary);
  return summary;
}

export const syncLocalDataToAccount = syncLocalDataToServer;
