import { Platform } from 'react-native';
import { z } from 'zod';
import { api } from '@/lib/api';
import { STORAGE_KEYS } from '@/lib/constants';
import { getItem, removeItem, setItem } from '@/lib/secure-storage';
import type {
  BudgetItem,
  CategoryItem,
  RecurringTransaction,
  SplitBill,
  TransactionItem,
} from '@/stores/finance.store';
import type { WalletItem } from '@/stores/settings.store';

const CHUNK_SIZE = 1800;

export async function writeLocalJson<T>(key: string, data: T): Promise<void> {
  const serialized = JSON.stringify(data);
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
      await Promise.all(
        Array.from({ length: prevCount }, (_, i) => removeItem(`${key}__chunk_${i}`)),
      );
    }
    return;
  }

  const chunkCount = Math.ceil(serialized.length / CHUNK_SIZE);
  const writes: Promise<void>[] = [setItem(`${key}__chunks`, String(chunkCount))];
  for (let i = 0; i < chunkCount; i++) {
    writes.push(
      setItem(`${key}__chunk_${i}`, serialized.slice(i * CHUNK_SIZE, (i + 1) * CHUNK_SIZE)),
    );
  }
  await Promise.all(writes);

  if (prevCount > chunkCount) {
    await Promise.all(
      Array.from({ length: prevCount - chunkCount }, (_, i) =>
        removeItem(`${key}__chunk_${chunkCount + i}`),
      ),
    );
  }
}

export async function readLocalJson<T>(key: string): Promise<T | null> {
  try {
    if (Platform.OS === 'web') {
      const raw = await getItem(key);
      return raw ? (JSON.parse(raw) as T) : null;
    }

    const chunkCountRaw = await getItem(`${key}__chunks`);
    if (chunkCountRaw) {
      const chunkCount = Number.parseInt(chunkCountRaw, 10) || 0;
      if (chunkCount > 0) {
        const parts = await Promise.all(
          Array.from({ length: chunkCount }, (_, i) => getItem(`${key}__chunk_${i}`)),
        );
        if (parts.every((p) => p !== null)) {
          return JSON.parse(parts.join('')) as T;
        }
      }
    }

    const raw = await getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

export async function clearLocalKey(key: string): Promise<void> {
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
      await Promise.all(
        Array.from({ length: chunkCount }, (_, i) => removeItem(`${key}__chunk_${i}`)),
      );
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
  wallets: z.array(z.any()).optional(),
  categories: z.array(z.any()).optional(),
  transactions: z.array(z.any()).optional(),
  budgets: z.array(z.any()).optional(),
  recurringPlans: z.array(z.any()).optional(),
  splitBills: z.array(z.any()).optional(),
});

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
  payload: LocalBackupPayload,
): Promise<BackupSyncResult> {
  const savedAt = new Date().toISOString();
  try {
    await api.post('/api/v1/backup/sync', payload, {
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
    const res = await api.get<unknown>('/api/v1/backup/latest', {
      timeout: 6000,
      skipGlobalLoading: true,
    });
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