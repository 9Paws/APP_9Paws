import React, { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useTranslation } from 'react-i18next';
import { File } from 'expo-file-system';
import * as DocumentPicker from 'expo-document-picker';
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Download,
  FileJson,
  Info,
  RefreshCw,
  Share2,
  Upload,
  X,
} from 'lucide-react-native';

import { useAuthStore } from '@/stores/auth.store';
import { useFinanceStore } from '@/stores/finance.store';
import { useSettingsStore } from '@/stores/settings.store';
import { useToastStore } from '@/stores/toast.store';
import { AnimatedBottomSheet } from '@/components/ui/AnimatedBottomSheet';
import {
  buildServerBackupPayload,
  exportBackupJsonFile,
  getLastBackupAt,
  shareBackupJsonFile,
  validateBackupJson,
  type LocalBackupPayload,
} from '@/lib/local-db';
import type { ServerBackupPayload } from '@/types/backup';

interface BaseModalProps {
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

function useCurrentBackupPayload() {
  const user = useAuthStore((s) => s.user);
  const transactions = useFinanceStore((s) => s.transactions);
  const categories = useFinanceStore((s) => s.categories);
  const budgets = useFinanceStore((s) => s.budgets);
  const recurringPlans = useFinanceStore((s) => s.recurringPlans);
  const splitBills = useFinanceStore((s) => s.splitBills);
  const wallets = useSettingsStore((s) => s.wallets);
  const currentCurrency = useSettingsStore((s) => s.currentCurrency);
  const faceIdEnabled = useSettingsStore((s) => s.faceIdEnabled);
  const pushNotificationEnabled = useSettingsStore((s) => s.pushNotificationEnabled);

  const buildPayload = React.useCallback(
    (): ServerBackupPayload =>
      buildServerBackupPayload({
        user,
        currency: currentCurrency,
        biometricEnabled: faceIdEnabled,
        dailyReminderEnabled: pushNotificationEnabled,
        wallets,
        categories,
        transactions,
        budgets,
        recurringPlans,
        splitBills,
      }),
    [
      user,
      currentCurrency,
      faceIdEnabled,
      pushNotificationEnabled,
      wallets,
      categories,
      transactions,
      budgets,
      recurringPlans,
      splitBills,
    ],
  );

  return {
    transactions,
    wallets,
    budgets,
    splitBills,
    buildPayload,
  };
}

function StatsGrid({
  txCount,
  walletCount,
  budgetCount,
  splitCount,
}: {
  txCount: number;
  walletCount: number;
  budgetCount: number;
  splitCount: number;
}) {
  const { t } = useTranslation();
  return (
    <View style={styles.statsGrid}>
      <View style={styles.statBox}>
        <Text style={styles.statValue}>{txCount}</Text>
        <Text style={styles.statLabel}>{t('backup.statTx')}</Text>
      </View>
      <View style={styles.statBox}>
        <Text style={styles.statValue}>{walletCount}</Text>
        <Text style={styles.statLabel}>{t('backup.statWallets')}</Text>
      </View>
      <View style={styles.statBox}>
        <Text style={styles.statValue}>{budgetCount}</Text>
        <Text style={styles.statLabel}>{t('backup.statBudgets')}</Text>
      </View>
      <View style={styles.statBox}>
        <Text style={styles.statValue}>{splitCount}</Text>
        <Text style={styles.statLabel}>{t('backup.statSplits')}</Text>
      </View>
    </View>
  );
}

// ─── 1. Export / Download JSON Modal ─────────────────────────────────────────

export const ExportJsonModal = React.memo(function ExportJsonModal({
  visible,
  onClose,
}: BaseModalProps) {
  const { t } = useTranslation();
  const showToast = useToastStore((s) => s.showToast);
  const { transactions, wallets, budgets, splitBills, buildPayload } =
    useCurrentBackupPayload();
  const [isExporting, setIsExporting] = useState(false);
  const [isSharing, setIsSharing] = useState(false);
  const [lastBackupAt, setLastBackupAt] = useState<string | null>(null);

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

  const { previewFilename, estimatedSizeKb, totalItems } = useMemo(() => {
    if (!visible) {
      return { previewFilename: '', estimatedSizeKb: 0, totalItems: 0 };
    }
    const payload = buildPayload();
    const datePart = new Date().toISOString().slice(0, 10);
    const sizeKb = Math.max(1, Math.round(JSON.stringify(payload).length / 1024));
    const count =
      transactions.length + wallets.length + budgets.length + splitBills.length;
    return {
      previewFilename: `9paws-backup-${datePart}.json`,
      estimatedSizeKb: sizeKb,
      totalItems: count,
    };
  }, [visible, buildPayload, transactions.length, wallets.length, budgets.length, splitBills.length]);

  const handleDownloadJson = async () => {
    if (isExporting || isSharing) return;
    setIsExporting(true);
    const res = await exportBackupJsonFile(buildPayload());
    setIsExporting(false);
    if (res.cancelled) return;
    if (res.ok) {
      setLastBackupAt(new Date().toISOString());
      showToast({
        type: 'success',
        message: `${t('backup.exportJsonSuccess')} (${res.filename})`,
      });
      onClose();
    } else {
      showToast({
        type: 'error',
        message: t('backup.exportJsonError'),
      });
    }
  };

  const handleShareJson = async () => {
    if (isExporting || isSharing) return;
    setIsSharing(true);
    const res = await shareBackupJsonFile(buildPayload());
    setIsSharing(false);
    if (res.ok) {
      setLastBackupAt(new Date().toISOString());
      onClose();
    } else {
      showToast({
        type: 'error',
        message: t('backup.exportJsonError'),
      });
    }
  };

  return (
    <AnimatedBottomSheet visible={visible} onClose={onClose}>
      <View style={styles.header}>
        <View style={styles.headerTitleGroup}>
          <View style={styles.iconBadge}>
            <FileJson size={20} color="#FF6B35" strokeWidth={2.2} />
          </View>
          <View style={styles.headerTextWrap}>
            <Text style={styles.title}>{t('backup.exportJsonModalTitle')}</Text>
            <Text style={styles.subtitle}>{t('backup.modalSub')}</Text>
          </View>
        </View>
        <Pressable onPress={onClose} hitSlop={8} style={styles.closeBtn}>
          <X size={18} color="#4B5563" />
        </Pressable>
      </View>

      <View style={styles.filePreviewPill}>
        <View style={styles.filePreviewLeft}>
          <FileJson size={16} color="#0284C7" strokeWidth={2.2} />
          <Text style={styles.filePreviewName} numberOfLines={1}>
            {previewFilename || '9paws-backup.json'}
          </Text>
        </View>
        <View style={styles.sizeBadge}>
          <Text style={styles.sizeBadgeText}>~{estimatedSizeKb} KB</Text>
        </View>
      </View>

      <StatsGrid
        txCount={transactions.length}
        walletCount={wallets.length}
        budgetCount={budgets.length}
        splitCount={splitBills.length}
      />

      <View style={styles.metaRow}>
        <Text style={styles.metaLabel}>{t('backup.lastBackup')}</Text>
        <Text style={styles.metaValue}>
          {formatBackupTimestamp(lastBackupAt, t('backup.neverBackedUp'))}
        </Text>
      </View>

      {totalItems === 0 ? (
        <View style={[styles.statusBox, styles.statusInfo]}>
          <Info size={16} color="#0284C7" />
          <Text style={[styles.statusText, styles.statusTextInfo]}>
            {t('backup.emptyDataHint')}
          </Text>
        </View>
      ) : (
        <Text style={styles.descText}>{t('backup.exportJsonDesc')}</Text>
      )}

      <Pressable
        onPress={handleDownloadJson}
        disabled={isExporting || isSharing}
        style={styles.primaryBtn}
        accessibilityRole="button"
      >
        {isExporting ? (
          <ActivityIndicator size="small" color="#FFFFFF" />
        ) : (
          <Download size={18} color="#FFFFFF" strokeWidth={2.3} />
        )}
        <Text style={styles.primaryBtnText}>{t('backup.exportJsonBtn')}</Text>
      </Pressable>

      {Platform.OS !== 'web' ? (
        <Pressable
          onPress={handleShareJson}
          disabled={isExporting || isSharing}
          style={styles.secondaryBtn}
          accessibilityRole="button"
        >
          {isSharing ? (
            <ActivityIndicator size="small" color="#FF6B35" />
          ) : (
            <Share2 size={17} color="#FF6B35" strokeWidth={2.2} />
          )}
          <Text style={styles.secondaryBtnText}>{t('backup.shareJsonBtn')}</Text>
        </Pressable>
      ) : null}
    </AnimatedBottomSheet>
  );
});

// ─── 2. Import JSON Modal ────────────────────────────────────────────────────

export const ImportJsonModal = React.memo(function ImportJsonModal({
  visible,
  onClose,
}: BaseModalProps) {
  const { t } = useTranslation();
  const restoreFinanceBackup = useFinanceStore((s) => s.restoreFinanceBackup);
  const restoreWallets = useSettingsStore((s) => s.restoreWallets);
  const showToast = useToastStore((s) => s.showToast);

  const [pickedFileName, setPickedFileName] = useState<string | null>(null);
  const [parsedPayload, setParsedPayload] = useState<LocalBackupPayload | null>(null);
  const [pickError, setPickError] = useState<string | null>(null);
  const [isReading, setIsReading] = useState(false);
  const [isRestoring, setIsRestoring] = useState(false);

  const resetImportState = () => {
    setPickedFileName(null);
    setParsedPayload(null);
    setPickError(null);
    setIsReading(false);
  };

  const handleClose = () => {
    if (isRestoring) return;
    resetImportState();
    onClose();
  };

  const handlePickJson = async () => {
    if (isReading || isRestoring) return;
    setIsReading(true);
    setPickError(null);
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: ['application/json', 'text/plain', '*/*'],
        copyToCacheDirectory: true,
      });

      if (result.canceled || !result.assets?.[0]) {
        setIsReading(false);
        return;
      }
      const asset = result.assets[0];

      let rawText = '';
      if (Platform.OS === 'web') {
        const webFile = asset.file;
        rawText = webFile ? await webFile.text() : await (await fetch(asset.uri)).text();
      } else {
        try {
          rawText = await new File(asset.uri).text();
        } catch {
          rawText = '';
        }
        if (!rawText.trim()) {
          rawText = await (await fetch(asset.uri)).text();
        }
      }

      const validated = validateBackupJson(rawText);
      if (!validated.ok) {
        setPickedFileName(null);
        setParsedPayload(null);
        setPickError(t('backup.importJsonInvalid'));
        return;
      }

      setPickedFileName(asset.name);
      setParsedPayload(validated.payload);
      setPickError(null);
    } catch {
      setPickedFileName(null);
      setParsedPayload(null);
      setPickError(t('backup.importJsonInvalid'));
    } finally {
      setIsReading(false);
    }
  };

  const handleConfirmRestore = async () => {
    if (!parsedPayload || isRestoring) return;
    setIsRestoring(true);
    await Promise.all([
      restoreFinanceBackup({
        categories: parsedPayload.categories,
        transactions: parsedPayload.transactions,
        budgets: parsedPayload.budgets,
        recurringPlans: parsedPayload.recurringPlans,
        splitBills: parsedPayload.splitBills,
      }),
      restoreWallets(parsedPayload.wallets ?? [], parsedPayload.currency),
    ]);
    setIsRestoring(false);
    resetImportState();
    showToast({ type: 'success', message: t('backup.importJsonSuccess') });
    onClose();
  };

  return (
    <AnimatedBottomSheet visible={visible} onClose={handleClose}>
      <View style={styles.header}>
        <View style={styles.headerTitleGroup}>
          <View style={styles.iconBadge}>
            <Upload size={20} color="#FF6B35" strokeWidth={2.2} />
          </View>
          <View style={styles.headerTextWrap}>
            <Text style={styles.title}>{t('backup.importJsonModalTitle')}</Text>
            <Text style={styles.subtitle}>{t('backup.modalSub')}</Text>
          </View>
        </View>
        <Pressable onPress={handleClose} hitSlop={8} style={styles.closeBtn}>
          <X size={18} color="#4B5563" />
        </Pressable>
      </View>

      {!parsedPayload ? (
        <>
          <Text style={styles.descText}>{t('backup.importJsonDesc')}</Text>

          <Pressable
            onPress={handlePickJson}
            disabled={isReading}
            style={styles.dropzone}
            accessibilityRole="button"
          >
            <View style={styles.dropzoneIconWrap}>
              {isReading ? (
                <ActivityIndicator size="small" color="#0284C7" />
              ) : (
                <FileJson size={24} color="#0284C7" strokeWidth={2.1} />
              )}
            </View>
            <Text style={styles.dropzoneTitle}>{t('backup.importJsonPickBtn')}</Text>
            <Text style={styles.dropzoneHint}>9paws-backup-*.json</Text>
          </Pressable>

          {pickError ? (
            <View style={[styles.statusBox, styles.statusError]}>
              <AlertCircle size={17} color="#DC2626" />
              <Text style={[styles.statusText, styles.statusTextError]}>
                {pickError}
              </Text>
            </View>
          ) : null}
        </>
      ) : (
        <>
          <View style={styles.pickedFileCard}>
            <View style={styles.pickedFileLeft}>
              <CheckCircle2 size={18} color="#059669" />
              <View style={styles.pickedFileMeta}>
                <Text style={styles.pickedFileName} numberOfLines={1}>
                  {pickedFileName}
                </Text>
                {parsedPayload.exportedAt ? (
                  <Text style={styles.pickedFileDate}>
                    {formatBackupTimestamp(
                      parsedPayload.exportedAt,
                      t('backup.neverBackedUp'),
                    )}
                  </Text>
                ) : null}
              </View>
            </View>
            <Pressable
              onPress={handlePickJson}
              disabled={isReading || isRestoring}
              hitSlop={6}
              style={styles.changeFileBtn}
              accessibilityRole="button"
            >
              <RefreshCw size={13} color="#0284C7" strokeWidth={2.3} />
              <Text style={styles.changeFileText}>{t('backup.changeFileBtn')}</Text>
            </Pressable>
          </View>

          <StatsGrid
            txCount={parsedPayload.transactions.length}
            walletCount={parsedPayload.wallets.length}
            budgetCount={parsedPayload.budgets.length}
            splitCount={parsedPayload.splitBills?.length ?? 0}
          />

          <View style={[styles.statusBox, styles.statusWarning]}>
            <AlertTriangle size={17} color="#D97706" />
            <Text style={[styles.statusText, styles.statusTextWarning]}>
              {t('backup.overwriteWarning')}
            </Text>
          </View>

          <Pressable
            onPress={handleConfirmRestore}
            disabled={isRestoring}
            style={[styles.primaryBtn, isRestoring && styles.primaryBtnDisabled]}
            accessibilityRole="button"
          >
            {isRestoring ? (
              <ActivityIndicator size="small" color="#FFFFFF" />
            ) : (
              <CheckCircle2 size={18} color="#FFFFFF" strokeWidth={2.3} />
            )}
            <Text style={styles.primaryBtnText}>{t('backup.importJsonConfirmBtn')}</Text>
          </Pressable>
        </>
      )}
    </AnimatedBottomSheet>
  );
});

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  headerTitleGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    flex: 1,
    paddingRight: 8,
  },
  headerTextWrap: {
    flex: 1,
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
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#FAF5EE',
    alignItems: 'center',
    justifyContent: 'center',
  },
  filePreviewPill: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#F0F9FF',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#BAE6FD',
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginBottom: 12,
  },
  filePreviewLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flex: 1,
    paddingRight: 8,
  },
  filePreviewName: {
    fontSize: 12,
    fontFamily: 'BeVietnamPro_700Bold',
    color: '#0369A1',
    flex: 1,
  },
  sizeBadge: {
    backgroundColor: '#FFFFFF',
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderWidth: 1,
    borderColor: '#BAE6FD',
  },
  sizeBadgeText: {
    fontSize: 11,
    fontFamily: 'BeVietnamPro_700Bold',
    color: '#0284C7',
  },
  statsGrid: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 12,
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
  descText: {
    fontSize: 13,
    fontFamily: 'BeVietnamPro_500Medium',
    color: '#6B7280',
    lineHeight: 19,
    marginBottom: 14,
  },
  dropzone: {
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#F8FAFC',
    borderRadius: 20,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: '#7DD3FC',
    paddingVertical: 24,
    paddingHorizontal: 16,
    marginBottom: 12,
  },
  dropzoneIconWrap: {
    width: 48,
    height: 48,
    borderRadius: 16,
    backgroundColor: '#E0F2FE',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
  },
  dropzoneTitle: {
    fontSize: 14,
    fontFamily: 'BeVietnamPro_700Bold',
    color: '#0284C7',
    textAlign: 'center',
  },
  dropzoneHint: {
    fontSize: 11,
    fontFamily: 'BeVietnamPro_500Medium',
    color: '#64748B',
    marginTop: 4,
  },
  pickedFileCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#ECFDF5',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#A7F3D0',
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginBottom: 12,
    gap: 8,
  },
  pickedFileLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    flex: 1,
    minWidth: 0,
  },
  pickedFileMeta: {
    flex: 1,
    minWidth: 0,
  },
  pickedFileName: {
    fontSize: 13,
    fontFamily: 'BeVietnamPro_700Bold',
    color: '#065F46',
  },
  pickedFileDate: {
    fontSize: 11,
    fontFamily: 'BeVietnamPro_500Medium',
    color: '#047857',
    marginTop: 1,
  },
  changeFileBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#FFFFFF',
    borderRadius: 999,
    borderWidth: 1,
    borderColor: '#BAE6FD',
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  changeFileText: {
    fontSize: 11,
    fontFamily: 'BeVietnamPro_700Bold',
    color: '#0284C7',
  },
  statusBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderRadius: 16,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginBottom: 14,
  },
  statusWarning: {
    backgroundColor: '#FFFBEB',
    borderColor: '#FDE68A',
  },
  statusError: {
    backgroundColor: '#FEF2F2',
    borderColor: '#FECACA',
  },
  statusInfo: {
    backgroundColor: '#F0F9FF',
    borderColor: '#BAE6FD',
  },
  statusText: {
    flex: 1,
    fontSize: 12,
    fontFamily: 'BeVietnamPro_600SemiBold',
    lineHeight: 17,
  },
  statusTextWarning: {
    color: '#92400E',
  },
  statusTextError: {
    color: '#B91C1C',
  },
  statusTextInfo: {
    color: '#0369A1',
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
  primaryBtnDisabled: {
    opacity: 0.45,
  },
  primaryBtnText: {
    fontSize: 14,
    fontFamily: 'BeVietnamPro_800ExtraBold',
    color: '#FFFFFF',
  },
  secondaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#FFF0EA',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#FFD6C4',
    paddingVertical: 13,
    marginBottom: 4,
  },
  secondaryBtnText: {
    fontSize: 13,
    fontFamily: 'BeVietnamPro_800ExtraBold',
    color: '#FF6B35',
  },
});