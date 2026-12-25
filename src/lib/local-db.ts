import { Platform } from 'react-native';
import { Directory, File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { z } from 'zod';
import { api } from '@/lib/api';
import { STORAGE_KEYS } from '@/lib/constants';
import { getItem, removeItem, setItem } from '@/lib/secure-storage';
import { isValidRealShareToken } from '@/lib/split-url';
import type { UserResponse } from '@/types';
import type {
  BackupBillItemRow,
  BackupBillItemShareRow,
  BackupBillParticipantRow,
  BackupBudgetRow,
  BackupCategoryRow,
  BackupRecurringTransactionRow,
  BackupSplitBillRow,
  BackupTransactionRow,
  BackupUserRow,
  BackupWalletRow,
  ServerBackupPayload,
} from '@/types/backup';
import type {
  BudgetItem,
  CategoryItem,
  RecurringTransaction,
  SplitBill,
  SplitDish,
  SplitMember,
  TransactionItem,
} from '@/stores/finance.store';
import type { WalletItem } from '@/stores/settings.store';

const CHUNK_SIZE = 1800;

const jsonCache = new Map<string, unknown>();
const serializedCache = new Map<string, string>();
const chunkCache = new Map<string, string>();

export async function writeLocalJson<T>(key: string, data: T): Promise<void> {
  jsonCache.set(key, data);
  const serialized = JSON.stringify(data);
  if (serializedCache.get(key) === serialized) {
    return;
  }
  serializedCache.set(key, serialized);

  if (Platform.OS === 'web') {
    await setItem(key, serialized);
    return;
  }

  const prevCountRaw = await getItem(`${key}__chunks`);
  const prevCount = prevCountRaw ? Number.parseInt(prevCountRaw, 10) || 0 : 0;

  if (serialized.length <= CHUNK_SIZE) {
    await setItem(key, serialized);
    if (prevCount > 0) {
      await removeItem(`${key}__chunks`);
      const removals: Promise<void>[] = [];
      for (let i = 0; i < prevCount; i++) {
        const chunkKey = `${key}__chunk_${i}`;
        chunkCache.delete(chunkKey);
        removals.push(removeItem(chunkKey));
      }
      await Promise.all(removals);
    }
    return;
  }

  const chunkCount = Math.ceil(serialized.length / CHUNK_SIZE);
  const writes: Promise<void>[] = [];
  if (prevCount !== chunkCount) {
    writes.push(setItem(`${key}__chunks`, String(chunkCount)));
  }
  for (let i = 0; i < chunkCount; i++) {
    const chunkKey = `${key}__chunk_${i}`;
    const slice = serialized.slice(i * CHUNK_SIZE, (i + 1) * CHUNK_SIZE);
    if (chunkCache.get(chunkKey) !== slice) {
      chunkCache.set(chunkKey, slice);
      writes.push(setItem(chunkKey, slice));
    }
  }
  if (writes.length > 0) {
    await Promise.all(writes);
  }

  if (prevCount > chunkCount) {
    const removals: Promise<void>[] = [];
    for (let i = chunkCount; i < prevCount; i++) {
      const chunkKey = `${key}__chunk_${i}`;
      chunkCache.delete(chunkKey);
      removals.push(removeItem(chunkKey));
    }
    await Promise.all(removals);
  }
}

export async function readLocalJson<T>(key: string): Promise<T | null> {
  if (jsonCache.has(key)) {
    return jsonCache.get(key) as T;
  }

  try {
    if (Platform.OS === 'web') {
      const raw = await getItem(key);
      if (!raw) return null;
      const parsed = JSON.parse(raw) as T;
      serializedCache.set(key, raw);
      jsonCache.set(key, parsed);
      return parsed;
    }

    const chunkCountRaw = await getItem(`${key}__chunks`);
    if (chunkCountRaw) {
      const chunkCount = Number.parseInt(chunkCountRaw, 10) || 0;
      if (chunkCount > 0) {
        const parts = await Promise.all(
          Array.from({ length: chunkCount }, (_, i) => getItem(`${key}__chunk_${i}`)),
        );
        if (parts.every((p) => p !== null)) {
          parts.forEach((p, i) => {
            if (p !== null) chunkCache.set(`${key}__chunk_${i}`, p);
          });
          const joined = parts.join('');
          const parsed = JSON.parse(joined) as T;
          serializedCache.set(key, joined);
          jsonCache.set(key, parsed);
          return parsed;
        }
      }
    }

    const raw = await getItem(key);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as T;
    serializedCache.set(key, raw);
    jsonCache.set(key, parsed);
    return parsed;
  } catch {
    return null;
  }
}

export async function clearLocalKey(key: string): Promise<void> {
  jsonCache.delete(key);
  serializedCache.delete(key);
  try {
    if (Platform.OS === 'web') {
      await removeItem(key);
      return;
    }
    const chunkCountRaw = await getItem(`${key}__chunks`);
    const chunkCount = chunkCountRaw ? Number.parseInt(chunkCountRaw, 10) || 0 : 0;
    await removeItem(key);
    if (chunkCount > 0) {
      await removeItem(`${key}__chunks`);
      const removals: Promise<void>[] = [];
      for (let i = 0; i < chunkCount; i++) {
        const chunkKey = `${key}__chunk_${i}`;
        chunkCache.delete(chunkKey);
        removals.push(removeItem(chunkKey));
      }
      await Promise.all(removals);
    }
  } catch {
    // ignore cleanup error
  }
}

export interface LocalBackupPayload {
  schemaVersion: 1;
  exportedAt: string;
  currency: string;
  wallets: WalletItem[];
  categories: CategoryItem[];
  transactions: TransactionItem[];
  budgets: BudgetItem[];
  recurringPlans: RecurringTransaction[];
  splitBills?: SplitBill[];
}

const BackupPayloadSchema = z.object({
  schemaVersion: z.number().optional(),
  exportedAt: z.string().optional(),
  currency: z.string().optional(),
  wallets: z.array(z.unknown()).optional(),
  categories: z.array(z.unknown()).optional(),
  transactions: z.array(z.unknown()).optional(),
  budgets: z.array(z.unknown()).optional(),
  recurringPlans: z.array(z.unknown()).optional(),
  splitBills: z.array(z.unknown()).optional(),
});

const ServerBackupPayloadSchema = z.object({
  schemaVersion: z.literal(2),
  exportedAt: z.string().optional(),
  users: z.array(z.record(z.string(), z.unknown())).optional(),
  providers: z.array(z.record(z.string(), z.unknown())).optional(),
  wallets: z.array(z.record(z.string(), z.unknown())).optional(),
  categories: z.array(z.record(z.string(), z.unknown())).optional(),
  transactions: z.array(z.record(z.string(), z.unknown())).optional(),
  budgets: z.array(z.record(z.string(), z.unknown())).optional(),
  recurring_transactions: z.array(z.record(z.string(), z.unknown())).optional(),
  notifications: z.array(z.record(z.string(), z.unknown())).optional(),
  chat_messages: z.array(z.record(z.string(), z.unknown())).optional(),
  split_bills: z.array(z.record(z.string(), z.unknown())).optional(),
  bill_participants: z.array(z.record(z.string(), z.unknown())).optional(),
  bill_items: z.array(z.record(z.string(), z.unknown())).optional(),
  bill_item_shares: z.array(z.record(z.string(), z.unknown())).optional(),
});

export interface BuildServerBackupInput {
  user: UserResponse | null;
  currency: string;
  language?: string;
  biometricEnabled?: boolean;
  dailyReminderEnabled?: boolean;
  wallets: WalletItem[];
  categories: CategoryItem[];
  transactions: TransactionItem[];
  budgets: BudgetItem[];
  recurringPlans: RecurringTransaction[];
  splitBills: SplitBill[];
}

function mapWalletTypeToBe(type: WalletItem['type']): BackupWalletRow['type'] {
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

function mapWalletTypeFromBe(type: BackupWalletRow['type']): WalletItem['type'] {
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

function mapSplitMethodToBe(mode: SplitBill['mode']): BackupSplitBillRow['split_method'] {
  switch (mode) {
    case 'equal':
      return 'EQUAL';
    case 'itemized':
      return 'BY_ITEM';
    case 'custom':
    default:
      return 'CUSTOM';
  }
}

function mapSplitMethodFromBe(method: BackupSplitBillRow['split_method']): SplitBill['mode'] {
  switch (method) {
    case 'EQUAL':
      return 'equal';
    case 'BY_ITEM':
      return 'itemized';
    case 'CUSTOM':
    default:
      return 'custom';
  }
}

export function buildServerBackupPayload(input: BuildServerBackupInput): ServerBackupPayload {
  const nowIso = new Date().toISOString();
  const nowDate = nowIso.slice(0, 10);
  const nowDateObj = new Date();
  const defaultMonth = nowDateObj.getMonth() + 1;
  const defaultYear = nowDateObj.getFullYear();

  const userId = input.user?.id || 'local-user';
  const users: BackupUserRow[] = [
    {
      id: userId,
      full_name: input.user?.fullName || '9Paws User',
      email: input.user?.email || '',
      phone_number: input.user?.phoneNumber ?? null,
      auth_provider: input.user?.authProvider === 'GOOGLE' ? 'GOOGLE' : 'LOCAL',
      oauth_id: null,
      avatar_url: input.user?.avatarUrl ?? null,
      email_verified: input.user?.emailVerified ?? false,
      biometric_enabled: input.biometricEnabled ?? false,
      daily_reminder_enabled: input.dailyReminderEnabled ?? true,
      daily_reminder_time: '21:00:00',
      currency: input.currency || 'VND',
      language: input.language || 'vi',
      created_at: input.user?.createdAt || nowIso,
      updated_at: nowIso,
    },
  ];

  const walletByName = new Map<string, string>();
  const wallets: BackupWalletRow[] = input.wallets.map((w) => {
    walletByName.set(w.name, w.id);
    return {
      id: w.id,
      user_id: userId,
      provider_id: w.providerId ?? null,
      name: w.name,
      type: mapWalletTypeToBe(w.type),
      balance: w.balance,
      is_default: Boolean(w.isDefault),
      target_amount: w.targetAmount ?? null,
      target_date: w.targetDate ?? null,
      icon_url: w.icon ?? w.iconBase64 ?? null,
      is_archived: Boolean(w.isArchived),
      created_at: w.createdAt || nowIso,
      updated_at: w.updatedAt || nowIso,
    };
  });

  const defaultWalletId =
    wallets.find((w) => w.is_default)?.id ?? wallets[0]?.id ?? 'default-wallet';

  const categories: BackupCategoryRow[] = input.categories.map((c) => ({
    id: c.id,
    user_id: c.isDefault ? null : (c.userId ?? userId),
    name: c.name,
    type: c.type === 'income' ? 'INCOME' : 'EXPENSE',
    group_name: c.groupName ?? null,
    icon_url: c.icon,
    color_code: c.color ?? null,
    is_popular: Boolean(c.isPopular ?? c.isDefault),
    created_at: c.createdAt || nowIso,
  }));

  const transactions: BackupTransactionRow[] = input.transactions.map((tx) => {
    const resolvedWalletId = tx.walletId || walletByName.get(tx.walletName) || defaultWalletId;
    const txIso = tx.date
      ? `${tx.date}T${(tx.time || '00:00').slice(0, 5)}:00.000Z`
      : tx.createdAt || nowIso;
    return {
      id: tx.id,
      wallet_id: resolvedWalletId,
      category_id: tx.categoryId,
      type: tx.type === 'income' ? 'INCOME' : 'EXPENSE',
      amount: tx.amount,
      note: tx.note || null,
      transaction_date: txIso,
      source: tx.source ?? 'MANUAL',
      created_at: tx.createdAt || nowIso,
      updated_at: tx.updatedAt || tx.createdAt || nowIso,
    };
  });

  const budgets: BackupBudgetRow[] = input.budgets.map((b) => ({
    id: b.id,
    user_id: userId,
    category_id: b.categoryId,
    month: b.month ?? defaultMonth,
    year: b.year ?? defaultYear,
    amount_limit: b.limit,
    alert_threshold: b.alertThreshold ?? 80,
    created_at: b.createdAt || nowIso,
    updated_at: b.updatedAt || nowIso,
  }));

  const recurring_transactions: BackupRecurringTransactionRow[] = input.recurringPlans.map((r) => ({
    id: r.id,
    wallet_id: r.walletId || defaultWalletId,
    category_id: r.categoryId,
    title: r.name,
    type: r.type === 'income' ? 'INCOME' : 'EXPENSE',
    estimated_amount: r.amount,
    frequency: r.frequency.toUpperCase() as BackupRecurringTransactionRow['frequency'],
    day_of_period: r.dayOfPeriod ?? null,
    start_date: r.startDate || nowDate,
    end_date: r.endDate ?? null,
    next_occurrence_date: r.nextOccurrenceDate || r.startDate || nowDate,
    is_active: r.isEnabled,
    created_at: r.createdAt || nowIso,
    updated_at: r.updatedAt || nowIso,
  }));

  const split_bills: BackupSplitBillRow[] = [];
  const bill_participants: BackupBillParticipantRow[] = [];
  const bill_items: BackupBillItemRow[] = [];
  const bill_item_shares: BackupBillItemShareRow[] = [];

  for (const bill of input.splitBills) {
    const receivingWalletId =
      bill.receivingWalletId ||
      (bill.walletName ? walletByName.get(bill.walletName) : undefined) ||
      defaultWalletId;
    const eventIso = bill.date
      ? `${bill.date}T${(bill.time || '00:00').slice(0, 5)}:00.000Z`
      : bill.createdAt || nowIso;
    const allSettled = bill.members.filter((m) => !m.isHost).every((m) => m.paid);

    split_bills.push({
      id: bill.id,
      receiving_wallet_id: receivingWalletId,
      title: bill.title,
      tag: bill.tag ?? null,
      total_amount: bill.totalAmount,
      split_method: mapSplitMethodToBe(bill.mode),
      event_date: eventIso,
      location_name: bill.location || null,
      location_address: bill.locationAddress ?? null,
      latitude: bill.latitude ?? null,
      longitude: bill.longitude ?? null,
      vietqr_bank_bin: bill.bankBin || bill.bankName || '',
      vietqr_account_no: bill.accountNumber,
      vietqr_account_name: bill.accountHolder,
      vietqr_transfer_message: bill.transferNote ?? null,
      share_token: isValidRealShareToken(bill.shareToken, bill.id) ? bill.shareToken : '',
      status: bill.status ?? (allSettled ? 'COMPLETED' : 'COLLECTING'),
      created_at: bill.createdAt || nowIso,
      updated_at: bill.updatedAt || bill.createdAt || nowIso,
    });

    for (const m of bill.members) {
      let paymentStatus: BackupBillParticipantRow['payment_status'] = 'UNPAID';
      if (m.isHost) {
        paymentStatus = 'PAID_BY_HOST';
      } else if (m.paid) {
        paymentStatus = m.paidMethod === 'cash' ? 'PAID_CASH' : 'PAID_TRANSFER';
      }

      bill_participants.push({
        id: m.id,
        bill_id: bill.id,
        transaction_id: m.linkedTxId ?? null,
        name: m.name,
        avatar_url: m.avatarUrl ?? null,
        is_host: m.isHost,
        is_auto_balanced: Boolean(m.isAutoBalanced),
        amount_owed: m.amount,
        custom_note: m.customNote ?? null,
        payment_status: paymentStatus,
        paid_at: m.paidAt ?? null,
      });
    }

    for (const dish of bill.dishes) {
      const qty = dish.quantity ?? 1;
      const unitPrice = dish.unitPrice ?? dish.price;
      bill_items.push({
        id: dish.id,
        bill_id: bill.id,
        name: dish.name,
        quantity: qty,
        unit_price: unitPrice,
        total_price: dish.price,
      });

      const shareCount = dish.memberIds.length || 1;
      const sharedAmount = Math.round(dish.price / shareCount);
      for (const participantId of dish.memberIds) {
        bill_item_shares.push({
          id: `${dish.id}__${participantId}`,
          bill_item_id: dish.id,
          participant_id: participantId,
          shared_amount: sharedAmount,
        });
      }
    }
  }

  return {
    schemaVersion: 2,
    exportedAt: nowIso,
    users,
    providers: [],
    wallets,
    categories,
    transactions,
    budgets,
    recurring_transactions,
    notifications: [],
    chat_messages: [],
    split_bills,
    bill_participants,
    bill_items,
    bill_item_shares,
  };
}

export function parseServerBackupToLocal(server: ServerBackupPayload): LocalBackupPayload {
  const currency = server.users?.[0]?.currency || 'VND';
  const walletNameById = new Map<string, string>();

  const wallets: WalletItem[] = (server.wallets ?? []).map((w) => {
    walletNameById.set(w.id, w.name);
    return {
      id: w.id,
      name: w.name,
      type: mapWalletTypeFromBe(w.type),
      balance: Number(w.balance ?? 0),
      icon: w.icon_url ?? undefined,
      isDefault: Boolean(w.is_default),
      providerId: w.provider_id,
      targetAmount: w.target_amount,
      targetDate: w.target_date,
      isArchived: Boolean(w.is_archived),
      createdAt: w.created_at,
      updatedAt: w.updated_at,
    };
  });

  const categories: CategoryItem[] = (server.categories ?? []).map((c) => ({
    id: c.id,
    name: c.name,
    icon: c.icon_url || 'tag',
    color: c.color_code || '#FF6B35',
    type: c.type === 'INCOME' ? 'income' : 'expense',
    isDefault: c.user_id === null,
    userId: c.user_id,
    groupName: c.group_name,
    isPopular: c.is_popular,
    createdAt: c.created_at,
  }));

  const transactions: TransactionItem[] = (server.transactions ?? []).map((tx) => {
    const rawDate = tx.transaction_date || tx.created_at || new Date().toISOString();
    const datePart = rawDate.slice(0, 10);
    const timePart = rawDate.length >= 16 ? rawDate.slice(11, 16) : '00:00';
    return {
      id: tx.id,
      type: tx.type === 'INCOME' ? 'income' : 'expense',
      amount: Number(tx.amount ?? 0),
      categoryId: tx.category_id,
      walletId: tx.wallet_id,
      walletName: walletNameById.get(tx.wallet_id) || 'Ví mặc định',
      note: tx.note || '',
      date: datePart,
      time: timePart,
      source: tx.source,
      createdAt: tx.created_at || rawDate,
      updatedAt: tx.updated_at,
    };
  });

  const budgets: BudgetItem[] = (server.budgets ?? []).map((b) => ({
    id: b.id,
    title: b.category_id ? `Ngân sách ${b.month}/${b.year}` : `Tổng ngân sách ${b.month}/${b.year}`,
    categoryId: b.category_id,
    limit: Number(b.amount_limit ?? 0),
    color: '#FF6B35',
    month: b.month,
    year: b.year,
    alertThreshold: b.alert_threshold,
    createdAt: b.created_at,
    updatedAt: b.updated_at,
  }));

  const recurringPlans: RecurringTransaction[] = (server.recurring_transactions ?? []).map((r) => ({
    id: r.id,
    name: r.title,
    type: r.type === 'INCOME' ? 'income' : 'expense',
    categoryId: r.category_id,
    walletId: r.wallet_id,
    frequency: r.frequency.toLowerCase() as RecurringTransaction['frequency'],
    startDate: r.start_date,
    amount: Number(r.estimated_amount ?? 0),
    repeatCount: null,
    note: '',
    isEnabled: Boolean(r.is_active),
    dayOfPeriod: r.day_of_period,
    endDate: r.end_date,
    nextOccurrenceDate: r.next_occurrence_date,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  }));

  const participantsByBill = new Map<string, SplitMember[]>();
  for (const p of server.bill_participants ?? []) {
    const list = participantsByBill.get(p.bill_id) ?? [];
    const paid = p.payment_status !== 'UNPAID';
    const paidMethod: SplitMember['paidMethod'] =
      p.payment_status === 'PAID_CASH'
        ? 'cash'
        : p.payment_status === 'PAID_TRANSFER' || p.payment_status === 'PAID_BY_HOST'
          ? 'transfer'
          : null;
    list.push({
      id: p.id,
      name: p.name,
      isHost: Boolean(p.is_host),
      amount: Number(p.amount_owed ?? 0),
      paid,
      paidAt: p.paid_at,
      paidMethod,
      linkedTxId: p.transaction_id,
      avatarUrl: p.avatar_url,
      isAutoBalanced: p.is_auto_balanced,
      customNote: p.custom_note,
    });
    participantsByBill.set(p.bill_id, list);
  }

  const sharesByItem = new Map<string, string[]>();
  for (const s of server.bill_item_shares ?? []) {
    const list = sharesByItem.get(s.bill_item_id) ?? [];
    list.push(s.participant_id);
    sharesByItem.set(s.bill_item_id, list);
  }

  const dishesByBill = new Map<string, SplitDish[]>();
  for (const it of server.bill_items ?? []) {
    const list = dishesByBill.get(it.bill_id) ?? [];
    list.push({
      id: it.id,
      name: it.name,
      price: Number(it.total_price ?? 0),
      quantity: it.quantity,
      unitPrice: Number(it.unit_price ?? 0),
      memberIds: sharesByItem.get(it.id) ?? [],
    });
    dishesByBill.set(it.bill_id, list);
  }

  const splitBills: SplitBill[] = (server.split_bills ?? []).map((sb) => {
    const members = participantsByBill.get(sb.id) ?? [];
    const hostId = members.find((m) => m.isHost)?.id ?? members[0]?.id ?? '';
    const rawEvent = sb.event_date || sb.created_at || new Date().toISOString();
    return {
      id: sb.id,
      title: sb.title,
      totalAmount: Number(sb.total_amount ?? 0),
      date: rawEvent.slice(0, 10),
      time: rawEvent.length >= 16 ? rawEvent.slice(11, 16) : '00:00',
      location: sb.location_name || '',
      locationAddress: sb.location_address,
      latitude: sb.latitude,
      longitude: sb.longitude,
      tag: sb.tag,
      hostId,
      mode: mapSplitMethodFromBe(sb.split_method),
      members,
      dishes: dishesByBill.get(sb.id) ?? [],
      bankName: sb.vietqr_bank_bin || '',
      bankBin: sb.vietqr_bank_bin,
      accountNumber: sb.vietqr_account_no,
      accountHolder: sb.vietqr_account_name,
      transferNote: sb.vietqr_transfer_message ?? undefined,
      receivingWalletId: sb.receiving_wallet_id,
      walletName: walletNameById.get(sb.receiving_wallet_id),
      shareToken: isValidRealShareToken(sb.share_token, sb.id) ? sb.share_token : undefined,
      status: sb.status,
      createdAt: sb.created_at || rawEvent,
      updatedAt: sb.updated_at,
    };
  });

  return {
    schemaVersion: 1,
    exportedAt: server.exportedAt,
    currency,
    wallets,
    categories,
    transactions,
    budgets,
    recurringPlans,
    splitBills,
  };
}

export function validateBackupJson(
  rawText: string,
): { ok: true; payload: LocalBackupPayload } | { ok: false } {
  try {
    const cleaned = rawText.replace(/^\uFEFF/, '').trim();
    if (!cleaned) return { ok: false };
    const parsedJson: unknown = JSON.parse(cleaned);

    const serverParsed = ServerBackupPayloadSchema.safeParse(parsedJson);
    if (serverParsed.success) {
      return {
        ok: true,
        payload: parseServerBackupToLocal(parsedJson as ServerBackupPayload),
      };
    }

    const parsed = BackupPayloadSchema.safeParse(parsedJson);
    if (!parsed.success) return { ok: false };
    const data = parsed.data;
    const hasCoreField =
      Array.isArray(data.wallets) ||
      Array.isArray(data.categories) ||
      Array.isArray(data.transactions) ||
      Array.isArray(data.budgets) ||
      Array.isArray(data.splitBills);
    if (!hasCoreField) return { ok: false };
    return {
      ok: true,
      payload: {
        schemaVersion: 1,
        exportedAt: data.exportedAt ?? new Date().toISOString(),
        currency: data.currency ?? 'VND',
        wallets: (data.wallets ?? []) as WalletItem[],
        categories: (data.categories ?? []) as CategoryItem[],
        transactions: (data.transactions ?? []) as TransactionItem[],
        budgets: (data.budgets ?? []) as BudgetItem[],
        recurringPlans: (data.recurringPlans ?? []) as RecurringTransaction[],
        splitBills: (data.splitBills ?? []) as SplitBill[],
      },
    };
  } catch {
    return { ok: false };
  }
}

export async function exportBackupJsonFile(
  payload: ServerBackupPayload | LocalBackupPayload,
): Promise<{ ok: boolean; filename: string; savedPath?: string; cancelled?: boolean }> {
  const datePart = new Date().toISOString().slice(0, 10);
  const filename = `9paws-backup-${datePart}.json`;
  const jsonContent = JSON.stringify(payload, null, 2);

  try {
    if (Platform.OS === 'web') {
      const blob = new Blob([jsonContent], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = filename;
      document.body.appendChild(anchor);
      anchor.click();
      document.body.removeChild(anchor);
      URL.revokeObjectURL(url);
      await setItem(STORAGE_KEYS.LAST_BACKUP_AT, new Date().toISOString());
      return { ok: true, filename };
    }

    if (Platform.OS === 'android') {
      let dir: Directory;
      try {
        dir = await Directory.pickDirectoryAsync();
      } catch {
        return { ok: false, filename, cancelled: true };
      }
      const outFile = dir.createFile(filename, 'application/json');
      await outFile.write(jsonContent);
      await setItem(STORAGE_KEYS.LAST_BACKUP_AT, new Date().toISOString());
      return { ok: true, filename, savedPath: outFile.uri };
    }

    const file = new File(Paths.document, filename);
    file.create({ intermediates: true, overwrite: true });
    await file.write(jsonContent);
    if (Platform.OS === 'ios' && (await Sharing.isAvailableAsync())) {
      await Sharing.shareAsync(file.uri, {
        mimeType: 'application/json',
        dialogTitle: filename,
        UTI: 'public.json',
      });
    }
    await setItem(STORAGE_KEYS.LAST_BACKUP_AT, new Date().toISOString());
    return { ok: true, filename, savedPath: file.uri };
  } catch {
    return { ok: false, filename };
  }
}

export async function shareBackupJsonFile(
  payload: ServerBackupPayload | LocalBackupPayload,
): Promise<{ ok: boolean; filename: string }> {
  if (Platform.OS === 'web') {
    const res = await exportBackupJsonFile(payload);
    return { ok: res.ok, filename: res.filename };
  }

  const datePart = new Date().toISOString().slice(0, 10);
  const filename = `9paws-backup-${datePart}.json`;
  const jsonContent = JSON.stringify(payload, null, 2);

  try {
    const file = new File(Paths.cache, filename);
    file.create({ intermediates: true, overwrite: true });
    await file.write(jsonContent);

    if (!(await Sharing.isAvailableAsync())) {
      return { ok: false, filename };
    }

    await Sharing.shareAsync(file.uri, {
      mimeType: 'application/json',
      dialogTitle: filename,
      UTI: 'public.json',
    });
    await setItem(STORAGE_KEYS.LAST_BACKUP_AT, new Date().toISOString());
    return { ok: true, filename };
  } catch {
    return { ok: false, filename };
  }
}

export interface BackupSyncResult {
  syncedToServer: boolean;
  savedAt: string;
  message: string;
}

export interface BackupImportResult {
  ok: boolean;
  payload?: LocalBackupPayload;
  message: string;
}

export async function getLastBackupAt(): Promise<string | null> {
  return getItem(STORAGE_KEYS.LAST_BACKUP_AT);
}

export async function uploadBackupToServer(
  payload: ServerBackupPayload | LocalBackupPayload,
): Promise<BackupSyncResult> {
  const savedAt = new Date().toISOString();
  try {
    await api.post('/backup/sync', payload, {
      timeout: 6000,
      skipGlobalLoading: true,
    });
    await setItem(STORAGE_KEYS.LAST_BACKUP_AT, savedAt);
    return {
      syncedToServer: true,
      savedAt,
      message: 'Đã đồng bộ bản sao lưu lên máy chủ thành công!',
    };
  } catch {
    await setItem(STORAGE_KEYS.LAST_BACKUP_AT, savedAt);
    return {
      syncedToServer: false,
      savedAt,
      message:
        'Máy chủ sao lưu hiện chưa phản hồi — bản sao lưu cục bộ đã được ghi nhận.',
    };
  }
}

export async function fetchBackupFromServer(): Promise<BackupImportResult> {
  try {
    const res = await api.get<unknown>('/backup/latest', {
      timeout: 6000,
      skipGlobalLoading: true,
    });
    const serverParsed = ServerBackupPayloadSchema.safeParse(res.data);
    if (serverParsed.success) {
      return {
        ok: true,
        payload: parseServerBackupToLocal(res.data as ServerBackupPayload),
        message: 'Đã nhập dữ liệu từ máy chủ thành công!',
      };
    }
    const parsed = BackupPayloadSchema.safeParse(res.data);
    if (!parsed.success) {
      return {
        ok: false,
        message: 'Dữ liệu sao lưu từ máy chủ không hợp lệ.',
      };
    }
    return {
      ok: true,
      payload: parsed.data as LocalBackupPayload,
      message: 'Đã nhập dữ liệu từ máy chủ thành công!',
    };
  } catch {
    return {
      ok: false,
      message: 'Không tìm thấy bản sao lưu trên máy chủ hoặc máy chủ chưa sẵn sàng.',
    };
  }
}