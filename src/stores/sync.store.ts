import { create } from 'zustand';
import {
  pullServerDataToLocal,
  syncLocalDataToServer,
  type CloudSyncSummary,
  type PullSyncSummary,
} from '@/lib/cloud-sync';
import { useToastStore } from '@/stores/toast.store';

export type SyncStatus = 'idle' | 'syncing' | 'done' | 'error';

interface SyncState {
  pullStatus: SyncStatus;
  pullProgress: number;
  pullMessage: string;
  pullSummary: PullSyncSummary | null;
  pullError: string | null;

  pushModalVisible: boolean;
  pushStatus: SyncStatus;
  pushProgress: number;
  pushMessage: string;
  pushSummary: CloudSyncSummary | null;
  pushError: string | null;

  pendingQueueCount: number;
  isFlushingQueue: boolean;

  startBackgroundPull: () => Promise<void>;
  dismissPullBanner: () => void;
  openPushModalAndStart: () => Promise<void>;
  minimizePushModal: () => void;
  reopenPushModal: () => void;
  dismissPushBanner: () => void;
  closePushModal: () => void;
  setPendingQueueCount: (count: number) => void;
  setIsFlushingQueue: (flushing: boolean) => void;
}

let pullResetTimer: ReturnType<typeof setTimeout> | null = null;
let pushCloseTimer: ReturnType<typeof setTimeout> | null = null;
let isPullRunning = false;

export const useSyncStore = create<SyncState>((set, get) => ({
  pullStatus: 'idle',
  pullProgress: 0,
  pullMessage: '',
  pullSummary: null,
  pullError: null,

  pushModalVisible: false,
  pushStatus: 'idle',
  pushProgress: 0,
  pushMessage: '',
  pushSummary: null,
  pushError: null,

  pendingQueueCount: 0,
  isFlushingQueue: false,

  startBackgroundPull: async () => {
    if (isPullRunning) return;
    isPullRunning = true;

    if (pullResetTimer) {
      clearTimeout(pullResetTimer);
      pullResetTimer = null;
    }

    set({
      pullStatus: 'syncing',
      pullProgress: 5,
      pullMessage: 'Đang chuẩn bị đồng bộ dữ liệu từ server...',
      pullSummary: null,
      pullError: null,
    });

    try {
      const summary = await pullServerDataToLocal((progress, message) => {
        set({
          pullProgress: Math.min(100, Math.max(0, Math.round(progress))),
          pullMessage: message,
        });
      });

      set({
        pullStatus: 'done',
        pullProgress: 100,
        pullMessage: `Đã đồng bộ ${summary.walletsCount} ví, ${summary.transactionsCount} giao dịch từ server`,
        pullSummary: summary,
        pullError: null,
      });

      pullResetTimer = setTimeout(() => {
        set({ pullStatus: 'idle', pullProgress: 0, pullMessage: '' });
      }, 3200);
    } catch (err) {
      const msg =
        err instanceof Error && err.message !== 'UNAUTHENTICATED'
          ? 'Không thể tải đầy đủ dữ liệu từ server.'
          : 'Phiên đăng nhập chưa sẵn sàng.';
      set({
        pullStatus: 'error',
        pullError: msg,
        pullMessage: msg,
      });

      pullResetTimer = setTimeout(() => {
        set({ pullStatus: 'idle', pullProgress: 0, pullMessage: '', pullError: null });
      }, 4000);
    } finally {
      isPullRunning = false;
    }
  },

  dismissPullBanner: () => {
    if (pullResetTimer) {
      clearTimeout(pullResetTimer);
      pullResetTimer = null;
    }
    set({ pullStatus: 'idle', pullProgress: 0, pullMessage: '', pullError: null });
  },

  openPushModalAndStart: async () => {
    if (pushCloseTimer) {
      clearTimeout(pushCloseTimer);
      pushCloseTimer = null;
    }

    if (get().pushStatus === 'syncing') {
      set({ pushModalVisible: true });
      return;
    }

    set({
      pushModalVisible: true,
      pushStatus: 'syncing',
      pushProgress: 4,
      pushMessage: 'Đang kết nối tới server...',
      pushSummary: null,
      pushError: null,
    });

    try {
      const summary = await syncLocalDataToServer((progress, message, currentSummary) => {
        set({
          pushProgress: Math.min(100, Math.max(0, Math.round(progress))),
          pushMessage: message,
          pushSummary: { ...currentSummary },
        });
      });

      set({
        pushStatus: 'done',
        pushProgress: 100,
        pushMessage: 'Đồng bộ hoàn tất!',
        pushSummary: summary,
        pushError: null,
      });

      const totalSynced =
        summary.walletsCreated +
        summary.transactionsCreated +
        summary.budgetsCreated +
        summary.recurringCreated +
        summary.splitBillsCreated;

      useToastStore.getState().showToast({
        type: summary.failedCount > 0 && totalSynced === 0 ? 'error' : 'success',
        message: `Đã đồng bộ ${summary.walletsCreated} ví, ${summary.transactionsCreated} giao dịch, ${summary.budgetsCreated} ngân sách, ${summary.recurringCreated} định kỳ, ${summary.splitBillsCreated} bill lên server.`,
      });

      const closeDelay = get().pushModalVisible ? 900 : 2200;
      pushCloseTimer = setTimeout(() => {
        set({ pushModalVisible: false, pushStatus: 'idle' });
        pushCloseTimer = null;
      }, closeDelay);
    } catch {
      set({
        pushStatus: 'error',
        pushMessage: 'Không thể đồng bộ dữ liệu lên server. Vui lòng thử lại.',
        pushError: 'Không thể đồng bộ dữ liệu lên server. Vui lòng kiểm tra kết nối mạng.',
      });
    }
  },

  minimizePushModal: () => {
    set({ pushModalVisible: false });
  },

  reopenPushModal: () => {
    if (get().pushStatus === 'idle') return;
    set({ pushModalVisible: true });
  },

  dismissPushBanner: () => {
    if (get().pushStatus === 'syncing') return;
    if (pushCloseTimer) {
      clearTimeout(pushCloseTimer);
      pushCloseTimer = null;
    }
    set({ pushModalVisible: false, pushStatus: 'idle' });
  },

  closePushModal: () => {
    if (get().pushStatus === 'syncing') {
      set({ pushModalVisible: false });
      return;
    }
    if (pushCloseTimer) {
      clearTimeout(pushCloseTimer);
      pushCloseTimer = null;
    }
    set({ pushModalVisible: false, pushStatus: 'idle' });
  },

  setPendingQueueCount: (count) => set({ pendingQueueCount: count }),
  setIsFlushingQueue: (flushing) => set({ isFlushingQueue: flushing }),
}));
