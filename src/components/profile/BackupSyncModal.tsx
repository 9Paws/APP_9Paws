import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useTranslation } from 'react-i18next';
import * as Clipboard from 'expo-clipboard';
import {
  CheckCircle2,
  CloudDownload,
  CloudUpload,
  Copy,
  Database,
  Lock,
  X,
} from 'lucide-react-native';

import { useAuthStore } from '@/stores/auth.store';
import { useFinanceStore } from '@/stores/finance.store';
import { useSettingsStore } from '@/stores/settings.store';
import { useToastStore } from '@/stores/toast.store';
import { LoginRequiredModal } from '@/components/ui/LoginRequiredModal';
import {
  fetchBackupFromServer,
  getLastBackupAt,
  uploadBackupToServer,
  type LocalBackupPayload,
} from '@/lib/local-db';

interface BackupSyncModalProps {
  visible: boolean;
  onClose: () => void;
}

function formatBackupTimestamp(iso: string | null, fallback: string): string {
  if (!iso) return fallback;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return fallback;
  const dd = String(d.getDate()).padStart(2, '0');
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const yyyy = d.getFullYear();
  const hh = String(d.getHours()).padStart(2, '0');
  const min = String(d.getMinutes()).padStart(2, '0');
  return `${hh}:${min} • ${dd}/${mm}/${yyyy}`;
}

export const BackupSyncModal = React.memo(function BackupSyncModal({
  visible,
  onClose,
}: BackupSyncModalProps) {
  const { t } = useTranslation();
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const transactions = useFinanceStore((s) => s.transactions);
  const categories = useFinanceStore((s) => s.categories);
  const budgets = useFinanceStore((s) => s.budgets);
  const recurringPlans = useFinanceStore((s) => s.recurringPlans);
  const splitBills = useFinanceStore((s) => s.splitBills);
  const restoreFinanceBackup = useFinanceStore((s) => s.restoreFinanceBackup);

  const wallets = useSettingsStore((s) => s.wallets);
  const currentCurrency = useSettingsStore((s) => s.currentCurrency);
  const restoreWallets = useSettingsStore((s) => s.restoreWallets);
  const showToast = useToastStore((s) => s.showToast);

  const [lastBackupAt, setLastBackupAt] = useState<string | null>(null);
  const [isSyncing, setIsSyncing] = useState(false);
  const [isImporting, setIsImporting] = useState(false);
  const [showLoginModal, setShowLoginModal] = useState(false);
  const [statusBanner, setStatusBanner] = useState<{
    synced: boolean;
    text: string;
  } | null>(null);

  useEffect(() => {
    if (!visible) return;
    let active = true;
    getLastBackupAt()
      .then((val) => {
        if (active) setLastBackupAt(val);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [visible]);

  const buildPayload = (): LocalBackupPayload => ({
    schemaVersion: 1,
    exportedAt: new Date().toISOString(),
    currency: currentCurrency,
    wallets,
    categories,
    transactions,
    budgets,
    recurringPlans,
    splitBills,
  });

  const requireAuthOrRun = (action: () => Promise<void>) => {
    if (!isAuthenticated) {
      onClose();
      setShowLoginModal(true);
      return;
    }
    action();
  };

  const handleUploadToServer = () => {
    requireAuthOrRun(async () => {
      if (isSyncing || isImporting) return;
      setIsSyncing(true);
      setStatusBanner(null);

      const payload = buildPayload();
      const result = await uploadBackupToServer(payload);

      setLastBackupAt(result.savedAt);
      setStatusBanner({ synced: result.syncedToServer, text: result.message });
      setIsSyncing(false);
      showToast({
        type: result.syncedToServer ? 'success' : 'info',
        message: result.message,
      });
    });
  };

  const handleImportFromServer = () => {
    requireAuthOrRun(async () => {
      if (isSyncing || isImporting) return;
      setIsImporting(true);
      setStatusBanner(null);

      const result = await fetchBackupFromServer();
      if (result.ok && result.payload) {
        await Promise.all([
          restoreFinanceBackup({
            categories: result.payload.categories,
            transactions: result.payload.transactions,
            budgets: result.payload.budgets,
            recurringPlans: result.payload.recurringPlans,
            splitBills: result.payload.splitBills,
          }),
          restoreWallets(result.payload.wallets ?? [], result.payload.currency),
        ]);
      }

      setStatusBanner({ synced: result.ok, text: result.message });
      setIsImporting(false);
      showToast({
        type: result.ok ? 'success' : 'error',
        message: result.message,
      });
    });
  };

  const handleCopyJson = async () => {
    const payload = buildPayload();
    await Clipboard.setStringAsync(JSON.stringify(payload, null, 2));
    showToast({
      type: 'success',
      message: t('backup.copiedJsonToast'),
    });
  };

  return (
    <>
      <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
        <Pressable onPress={onClose} style={styles.backdrop}>
          <Pressable onPress={() => {}} style={styles.card}>
            <View style={styles.header}>
              <View style={styles.headerTitleGroup}>
                <View style={styles.iconBadge}>
                  <Database size={20} color="#FF6B35" strokeWidth={2.2} />
                </View>
                <View>
                  <Text style={styles.title}>{t('backup.modalTitle')}</Text>
                  <Text style={styles.subtitle}>{t('backup.modalSub')}</Text>
                </View>
              </View>
              <Pressable onPress={onClose} hitSlop={8} style={styles.closeBtn}>
                <X size={18} color="#4B5563" />
              </Pressable>
            </View>

            <View style={styles.statsGrid}>
              <View style={styles.statBox}>
                <Text style={styles.statValue}>{transactions.length}</Text>
                <Text style={styles.statLabel}>{t('backup.statTx')}</Text>
              </View>
              <View style={styles.statBox}>
                <Text style={styles.statValue}>{wallets.length}</Text>
                <Text style={styles.statLabel}>{t('backup.statWallets')}</Text>
              </View>
              <View style={styles.statBox}>
                <Text style={styles.statValue}>{budgets.length}</Text>
                <Text style={styles.statLabel}>{t('backup.statBudgets')}</Text>
              </View>
              <View style={styles.statBox}>
                <Text style={styles.statValue}>{splitBills.length}</Text>
                <Text style={styles.statLabel}>{t('backup.statSplits')}</Text>
              </View>
            </View>

            <View style={styles.metaRow}>
              <Text style={styles.metaLabel}>{t('backup.lastBackup')}</Text>
              <Text style={styles.metaValue}>
                {formatBackupTimestamp(lastBackupAt, t('backup.neverBackedUp'))}
              </Text>
            </View>

            {!isAuthenticated ? (
              <View style={styles.authNotice}>
                <Lock size={15} color="#B45309" />
                <Text style={styles.authNoticeText}>{t('backup.authNotice')}</Text>
              </View>
            ) : null}

            {statusBanner ? (
              <View
                style={[
                  styles.statusBox,
                  statusBanner.synced ? styles.statusSuccess : styles.statusQueued,
                ]}
              >
                <CheckCircle2
                  size={17}
                  color={statusBanner.synced ? '#059669' : '#D97706'}
                />
                <Text
                  style={[
                    styles.statusText,
                    statusBanner.synced ? styles.statusTextSuccess : styles.statusTextQueued,
                  ]}
                >
                  {statusBanner.text}
                </Text>
              </View>
            ) : null}

            <Pressable
              onPress={handleUploadToServer}
              disabled={isSyncing || isImporting}
              style={styles.primaryBtn}
              accessibilityRole="button"
            >
              {isSyncing ? (
                <ActivityIndicator size="small" color="#FFFFFF" />
              ) : (
                <CloudUpload size={19} color="#FFFFFF" strokeWidth={2.3} />
              )}
              <Text style={styles.primaryBtnText}>
                {isSyncing ? t('backup.uploadingBtn') : t('backup.uploadBtn')}
              </Text>
            </Pressable>

            <Pressable
              onPress={handleImportFromServer}
              disabled={isSyncing || isImporting}
              style={styles.importBtn}
              accessibilityRole="button"
            >
              {isImporting ? (
                <ActivityIndicator size="small" color="#0284C7" />
              ) : (
                <CloudDownload size={18} color="#0284C7" strokeWidth={2.2} />
              )}
              <Text style={styles.importBtnText}>
                {isImporting ? t('backup.importingBtn') : t('backup.importBtn')}
              </Text>
            </Pressable>

            <Pressable
              onPress={handleCopyJson}
              style={styles.secondaryBtn}
              accessibilityRole="button"
            >
              <Copy size={16} color="#4B5563" strokeWidth={2.2} />
              <Text style={styles.secondaryBtnText}>{t('backup.copyJsonBtn')}</Text>
            </Pressable>
          </Pressable>
        </Pressable>
      </Modal>

      <LoginRequiredModal
        visible={showLoginModal}
        onClose={() => setShowLoginModal(false)}
        redirect="/(tabs)/profile"
        title={t('backup.loginTitle')}
        message={t('backup.loginMessage')}
      />
    </>
  );
});

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.45)',
    justifyContent: 'center',
    paddingHorizontal: 20,
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 28,
    padding: 20,
    borderWidth: 1,
    borderColor: '#F3EAE0',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 16,
  },
  headerTitleGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  iconBadge: {
    width: 42,
    height: 42,
    borderRadius: 14,
    backgroundColor: '#FFF0EA',
    borderWidth: 1,
    borderColor: '#FFD6C4',
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    fontSize: 16,
    fontFamily: 'BeVietnamPro_800ExtraBold',
    color: '#1F2937',
  },
  subtitle: {
    fontSize: 12,
    fontFamily: 'BeVietnamPro_500Medium',
    color: '#6B7280',
    marginTop: 1,
  },
  closeBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: '#FAF5EE',
    alignItems: 'center',
    justifyContent: 'center',
  },
  statsGrid: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 14,
  },
  statBox: {
    flex: 1,
    backgroundColor: '#FDF8F2',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#F1E6D8',
    paddingVertical: 10,
    alignItems: 'center',
  },
  statValue: {
    fontSize: 17,
    fontFamily: 'BeVietnamPro_800ExtraBold',
    color: '#FF6B35',
  },
  statLabel: {
    fontSize: 11,
    fontFamily: 'BeVietnamPro_600SemiBold',
    color: '#6B7280',
    marginTop: 2,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#FAF5EE',
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 10,
    marginBottom: 12,
  },
  metaLabel: {
    fontSize: 12,
    fontFamily: 'BeVietnamPro_600SemiBold',
    color: '#6B7280',
  },
  metaValue: {
    fontSize: 12,
    fontFamily: 'BeVietnamPro_700Bold',
    color: '#1F2937',
  },
  authNotice: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#FFFBEB',
    borderColor: '#FDE68A',
    borderWidth: 1,
    borderRadius: 14,
    paddingHorizontal: 12,
    paddingVertical: 9,
    marginBottom: 12,
  },
  authNoticeText: {
    flex: 1,
    fontSize: 11,
    fontFamily: 'BeVietnamPro_600SemiBold',
    color: '#92400E',
    lineHeight: 16,
  },
  statusBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderRadius: 16,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginBottom: 12,
  },
  statusSuccess: {
    backgroundColor: '#ECFDF5',
    borderColor: '#A7F3D0',
  },
  statusQueued: {
    backgroundColor: '#FFFBEB',
    borderColor: '#FDE68A',
  },
  statusText: {
    flex: 1,
    fontSize: 12,
    fontFamily: 'BeVietnamPro_600SemiBold',
    lineHeight: 17,
  },
  statusTextSuccess: {
    color: '#065F46',
  },
  statusTextQueued: {
    color: '#92400E',
  },
  primaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#FF6B35',
    borderRadius: 18,
    paddingVertical: 14,
    marginBottom: 10,
  },
  primaryBtnText: {
    fontSize: 14,
    fontFamily: 'BeVietnamPro_800ExtraBold',
    color: '#FFFFFF',
  },
  importBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#F0F9FF',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#BAE6FD',
    paddingVertical: 13,
    marginBottom: 10,
  },
  importBtnText: {
    fontSize: 13,
    fontFamily: 'BeVietnamPro_800ExtraBold',
    color: '#0284C7',
  },
  secondaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#FAF5EE',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#EDE3D6',
    paddingVertical: 12,
  },
  secondaryBtnText: {
    fontSize: 13,
    fontFamily: 'BeVietnamPro_700Bold',
    color: '#374151',
  },
});