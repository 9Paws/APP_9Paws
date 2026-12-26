import { getNetworkStateAsync } from 'expo-network';
import { STORAGE_KEYS } from '@/lib/constants';
import { readLocalJson, writeLocalJson } from '@/lib/local-db';
import { budgetService } from '@/services/budget.service';
import { categoryService } from '@/services/category.service';
import { providerService } from '@/services/provider.service';
import { recurringService } from '@/services/recurring.service';
import { transactionService } from '@/services/transaction.service';
import { walletService } from '@/services/wallet.service';
import { useAuthStore } from '@/stores/auth.store';
import { useSyncStore } from '@/stores/sync.store';
import { useToastStore } from '@/stores/toast.store';
import type { CategoryResponse } from '@/types/category';
import type { ProviderResponse } from '@/types/provider';
import type { RecurringFrequencyApi } from '@/types/recurring';
import type { WalletResponse, WalletTypeApi } from '@/types/wallet';

export type SyncQueueEntity = 'wallet' | 'category' | 'transaction' | 'budget' | 'recurring';
export type SyncQueueAction = 'create' | 'update' | 'delete';

export interface SyncQueueItem {
  id: string;
  entity: SyncQueueEntity;
  action: SyncQueueAction;
  localId: string;
  payload: Record<string, unknown>;
  createdAt: string;
  retryCount: number;
}

type IdMap = Record<string, string>;

let isFlushing = false;

async function readQueue(): Promise<SyncQueueItem[]> {
  const raw = await readLocalJson<SyncQueueItem[]>(STORAGE_KEYS.SYNC_QUEUE);
  return Array.isArray(raw) ? raw : [];
}

async function writeQueue(items: SyncQueueItem[]): Promise<void> {
  await writeLocalJson(STORAGE_KEYS.SYNC_QUEUE, items);
  useSyncStore.getState().setPendingQueueCount(items.length);
}

async function readIdMap(): Promise<IdMap> {
  const raw = await readLocalJson<IdMap>(STORAGE_KEYS.SYNC_ID_MAP);
  return raw && typeof raw === 'object' ? raw : {};
}

async function saveIdMapping(localId: string, serverId: string): Promise<void> {
  if (!localId || !serverId || localId === serverId) return;
  const map = await readIdMap();
  map[localId] = serverId;
  await writeLocalJson(STORAGE_KEYS.SYNC_ID_MAP, map);
}

export async function isNetworkOnline(): Promise<boolean> {
  try {
    const state = await getNetworkStateAsync();
    return state.isConnected !== false && state.isInternetReachable !== false;
  } catch {
    return true;
  }
}

function isNetworkLikeError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  const maybeAxios = err as { response?: { status?: number }; code?: string; message?: string };
  if (!maybeAxios.response) return true;
  if (maybeAxios.code === 'ECONNABORTED' || maybeAxios.code === 'ERR_NETWORK') return true;
  const status = maybeAxios.response.status;
  return typeof status === 'number' && status >= 500;
}

function mapWalletType(type: unknown): WalletTypeApi {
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

interface SyncResolutionContext {
  idMap: IdMap;
  serverWallets?: WalletResponse[];
  serverCategories?: CategoryResponse[];
  providers?: ProviderResponse[];
}

async function resolveServerWalletId(
  localWalletId: string | undefined,
  walletName: string | undefined,
  ctx: SyncResolutionContext,
): Promise<string | undefined> {
  if (localWalletId && ctx.idMap[localWalletId]) {
    return ctx.idMap[localWalletId];
  }
  if (!ctx.serverWallets) {
    const res = await walletService.list().catch(() => null);
    ctx.serverWallets = res?.data?.wallets ?? [];
  }
  if (localWalletId && ctx.serverWallets.some((w) => w.id === localWalletId)) {
    return localWalletId;
  }
  if (walletName) {
    const norm = walletName.trim().toLowerCase();
    const matched = ctx.serverWallets.find(
      (w) =>
        w.name.trim().toLowerCase() === norm ||
        w.provider?.shortName?.trim().toLowerCase() === norm,
    );
    if (matched) return matched.id;
  }
  return ctx.serverWallets[0]?.id;
}

async function resolveServerCategoryId(
  localCategoryId: string | undefined,
  typeHint: 'expense' | 'income',
  categoryName: string | undefined,
  ctx: SyncResolutionContext,
): Promise<string | undefined> {
  if (localCategoryId && ctx.idMap[localCategoryId]) {
    return ctx.idMap[localCategoryId];
  }
  if (!ctx.serverCategories) {
    const res = await categoryService.list().catch(() => null);
    ctx.serverCategories = res?.data ?? [];
  }
  if (localCategoryId && ctx.serverCategories.some((c) => c.id === localCategoryId)) {
    return localCategoryId;
  }
  const targetType = typeHint === 'income' ? 'INCOME' : 'EXPENSE';
  if (categoryName) {
    const norm = categoryName.trim().toLowerCase();
    const byName = ctx.serverCategories.find(
      (c) => c.type === targetType && c.name.trim().toLowerCase() === norm,
    );
    if (byName) return byName.id;
  }
  return ctx.serverCategories.find((c) => c.type === targetType)?.id;
}

async function executeSyncItem(
  item: SyncQueueItem,
  ctx: SyncResolutionContext,
): Promise<void> {
  const { entity, action, localId, payload } = item;

  if (action === 'create' && ctx.idMap[localId]) {
    return;
  }

  if (entity === 'wallet') {
    if (action === 'create') {
      if (!ctx.providers) {
        const res = await providerService.list().catch(() => null);
        ctx.providers = res?.data ?? [];
      }
      const key = String(payload.icon || payload.bankName || payload.name || '')
        .trim()
        .toLowerCase();
      const matchedProvider = ctx.providers.find(
        (p) =>
          p.code.toLowerCase() === key ||
          p.shortName.toLowerCase() === key ||
          p.shortName.toLowerCase().includes(key),
      );
      const res = await walletService.create({
        name: String(payload.name || 'Ví mới'),
        type: mapWalletType(payload.type),
        providerId: (payload.providerId as string | undefined) ?? matchedProvider?.id,
        balance: Number(payload.balance ?? 0),
        isDefault: Boolean(payload.isDefault),
        targetAmount:
          typeof payload.targetAmount === 'number' ? payload.targetAmount : undefined,
        targetDate:
          typeof payload.targetDate === 'string' ? payload.targetDate : undefined,
      });
      if (res.data?.id) {
        ctx.idMap[localId] = res.data.id;
        await saveIdMapping(localId, res.data.id);
      }
      return;
    }

    const serverId = await resolveServerWalletId(localId, payload.name as string | undefined, ctx);
    if (!serverId) return;
    if (action === 'update') {
      await walletService.update(serverId, {
        name: String(payload.name || 'Ví'),
        isDefault: typeof payload.isDefault === 'boolean' ? payload.isDefault : undefined,
        targetAmount:
          typeof payload.targetAmount === 'number' ? payload.targetAmount : undefined,
        targetDate:
          typeof payload.targetDate === 'string' ? payload.targetDate : undefined,
      });
    } else if (action === 'delete') {
      await walletService.archive(serverId);
    }
    return;
  }

  if (entity === 'category') {
    if (action === 'create') {
      const res = await categoryService.create({
        name: String(payload.name || 'Danh mục'),
        type: payload.type === 'income' ? 'INCOME' : 'EXPENSE',
        iconUrl: String(payload.icon || 'Package'),
        colorCode: String(payload.color || '#FF6B35'),
      });
      if (res.data?.id) {
        ctx.idMap[localId] = res.data.id;
        await saveIdMapping(localId, res.data.id);
      }
      return;
    }
    const serverId = ctx.idMap[localId] || localId;
    if (action === 'update') {
      await categoryService.update(serverId, {
        name: String(payload.name || 'Danh mục'),
        iconUrl: String(payload.icon || 'Package'),
        colorCode: String(payload.color || '#FF6B35'),
      });
    } else if (action === 'delete') {
      await categoryService.delete(serverId);
    }
    return;
  }

  if (entity === 'transaction') {
    const serverId = ctx.idMap[localId] || localId;
    if (action === 'delete') {
      if (!serverId.startsWith('tx-')) {
        await transactionService.delete(serverId);
      }
      return;
    }

    const typeHint = payload.type === 'income' ? 'income' : 'expense';
    const walletId = await resolveServerWalletId(
      payload.walletId as string | undefined,
      payload.walletName as string | undefined,
      ctx,
    );
    const categoryId = await resolveServerCategoryId(
      payload.categoryId as string | undefined,
      typeHint,
      payload.categoryName as string | undefined,
      ctx,
    );
    if (!walletId || !categoryId) return;

    const dateStr = String(payload.date || new Date().toISOString().slice(0, 10));
    const timeStr = String(payload.time || '12:00').slice(0, 5);
    const transactionDate = `${dateStr}T${timeStr}:00.000Z`;

    if (action === 'create') {
      const res = await transactionService.create({
        walletId,
        categoryId,
        type: typeHint === 'income' ? 'INCOME' : 'EXPENSE',
        amount: Number(payload.amount ?? 0),
        note: payload.note ? String(payload.note) : undefined,
        transactionDate,
      });
      if (res.data?.id) {
        ctx.idMap[localId] = res.data.id;
        await saveIdMapping(localId, res.data.id);
      }
    } else if (action === 'update' && !serverId.startsWith('tx-')) {
      await transactionService.update(serverId, {
        walletId,
        categoryId,
        type: typeHint === 'income' ? 'INCOME' : 'EXPENSE',
        amount: Number(payload.amount ?? 0),
        note: payload.note ? String(payload.note) : undefined,
        transactionDate,
      });
    }
    return;
  }

  if (entity === 'budget') {
    const serverId = ctx.idMap[localId] || localId;
    if (action === 'delete') {
      if (!serverId.startsWith('bud-')) {
        await budgetService.delete(serverId);
      }
      return;
    }

    const now = new Date();
    const month = typeof payload.month === 'number' ? payload.month : now.getMonth() + 1;
    const year = typeof payload.year === 'number' ? payload.year : now.getFullYear();

    if (action === 'update' && !serverId.startsWith('bud-')) {
      await budgetService.update(serverId, {
        amountLimit: Number(payload.limit ?? 0),
        alertThreshold:
          typeof payload.alertThreshold === 'number' ? payload.alertThreshold : 80,
      });
      return;
    }

    const catId = payload.categoryId
      ? await resolveServerCategoryId(
          String(payload.categoryId),
          'expense',
          payload.categoryName as string | undefined,
          ctx,
        )
      : undefined;

    const res = await budgetService.create({
      categoryId: catId,
      month,
      year,
      amountLimit: Number(payload.limit ?? 0),
      alertThreshold:
        typeof payload.alertThreshold === 'number' ? payload.alertThreshold : 80,
    });
    if (res.data?.id) {
      ctx.idMap[localId] = res.data.id;
      await saveIdMapping(localId, res.data.id);
    }
    return;
  }

  if (entity === 'recurring') {
    const serverId = ctx.idMap[localId] || localId;
    if (action === 'delete') {
      if (!serverId.startsWith('rec-')) {
        await recurringService.delete(serverId);
      }
      return;
    }

    const typeHint = payload.type === 'income' ? 'income' : 'expense';
    const walletId = await resolveServerWalletId(
      payload.walletId as string | undefined,
      payload.walletName as string | undefined,
      ctx,
    );
    const categoryId = await resolveServerCategoryId(
      payload.categoryId as string | undefined,
      typeHint,
      payload.categoryName as string | undefined,
      ctx,
    );
    if (!walletId || !categoryId) return;

    const freq = String(payload.frequency || 'monthly').toUpperCase() as RecurringFrequencyApi;

    if (action === 'create') {
      const res = await recurringService.create({
        walletId,
        categoryId,
        title: String(payload.name || 'Giao dịch định kỳ'),
        type: typeHint === 'income' ? 'INCOME' : 'EXPENSE',
        estimatedAmount: Number(payload.amount ?? 0),
        frequency: freq,
        dayOfPeriod:
          typeof payload.dayOfPeriod === 'number' ? payload.dayOfPeriod : undefined,
        startDate: String(payload.startDate || new Date().toISOString().slice(0, 10)),
        isActive: Boolean(payload.isEnabled ?? true),
      });
      if (res.data?.id) {
        ctx.idMap[localId] = res.data.id;
        await saveIdMapping(localId, res.data.id);
      }
    } else if (action === 'update' && !serverId.startsWith('rec-')) {
      await recurringService.update(serverId, {
        walletId,
        categoryId,
        title: String(payload.name || 'Giao dịch định kỳ'),
        type: typeHint === 'income' ? 'INCOME' : 'EXPENSE',
        estimatedAmount: Number(payload.amount ?? 0),
        frequency: freq,
        dayOfPeriod:
          typeof payload.dayOfPeriod === 'number' ? payload.dayOfPeriod : undefined,
        startDate: String(payload.startDate || new Date().toISOString().slice(0, 10)),
        isActive: Boolean(payload.isEnabled ?? true),
      });
    }
  }
}

export async function loadPendingQueueCount(): Promise<number> {
  const queue = await readQueue();
  useSyncStore.getState().setPendingQueueCount(queue.length);
  return queue.length;
}

export async function enqueueOrSyncMutation(
  item: Omit<SyncQueueItem, 'id' | 'createdAt' | 'retryCount'>,
): Promise<void> {
  if (!useAuthStore.getState().isAuthenticated) return;

  const fullItem: SyncQueueItem = {
    ...item,
    id: `sq-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    createdAt: new Date().toISOString(),
    retryCount: 0,
  };

  const online = await isNetworkOnline();
  if (!online) {
    const queue = await readQueue();
    queue.push(fullItem);
    await writeQueue(queue);
    return;
  }

  try {
    const idMap = await readIdMap();
    await executeSyncItem(fullItem, { idMap });
  } catch (err) {
    if (isNetworkLikeError(err)) {
      const queue = await readQueue();
      queue.push(fullItem);
      await writeQueue(queue);
    }
  }
}

const ENTITY_ORDER: Record<SyncQueueEntity, number> = {
  wallet: 0,
  category: 1,
  transaction: 2,
  budget: 3,
  recurring: 4,
};

export async function flushSyncQueue(): Promise<{ synced: number; remaining: number }> {
  if (isFlushing || !useAuthStore.getState().isAuthenticated) {
    return { synced: 0, remaining: useSyncStore.getState().pendingQueueCount };
  }

  const queue = await readQueue();
  if (queue.length === 0) {
    useSyncStore.getState().setPendingQueueCount(0);
    return { synced: 0, remaining: 0 };
  }

  const online = await isNetworkOnline();
  if (!online) {
    useSyncStore.getState().setPendingQueueCount(queue.length);
    return { synced: 0, remaining: queue.length };
  }

  isFlushing = true;
  useSyncStore.getState().setIsFlushingQueue(true);

  let synced = 0;
  const remainingItems: SyncQueueItem[] = [];

  try {
    const sorted = [...queue].sort(
      (a, b) => ENTITY_ORDER[a.entity] - ENTITY_ORDER[b.entity],
    );
    const idMap = await readIdMap();
    const ctx: SyncResolutionContext = { idMap };

    for (const item of sorted) {
      try {
        await executeSyncItem(item, ctx);
        synced += 1;
      } catch (err) {
        if (isNetworkLikeError(err)) {
          remainingItems.push({ ...item, retryCount: item.retryCount + 1 });
        }
        // Drop unrecoverable 4xx errors so the queue does not stall permanently
      }
    }

    await writeQueue(remainingItems);

    if (synced > 0) {
      useToastStore.getState().showToast({
        type: 'success',
        message: `Đã tự động đồng bộ ${synced} thay đổi từ hàng đợi lên server.`,
      });
    }

    return { synced, remaining: remainingItems.length };
  } finally {
    isFlushing = false;
    useSyncStore.getState().setIsFlushingQueue(false);
  }
}
