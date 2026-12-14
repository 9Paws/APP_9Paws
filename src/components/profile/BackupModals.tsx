import React, { useEffect, useState } from 'react';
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
  Check,
  CheckCircle2,
  CloudDownload,
  CloudUpload,
  Database,
  Download,
  FileJson,
  RefreshCw,
  Upload,
  X,
} from 'lucide-react-native';

import { useAuthStore } from '@/stores/auth.store';
import { useFinanceStore } from '@/stores/finance.store';
import { useSettingsStore, type AutoBackupFrequency } from '@/stores/settings.store';
import { useToastStore } from '@/stores/toast.store';
import { AnimatedBottomSheet } from '@/components/ui/AnimatedBottomSheet';
import { AnimatedSwitch } from '@/components/ui/AnimatedSwitch';
import {
  buildServerBackupPayload,
  exportBackupJsonFile,
  fetchBackupFromServer,
  getLastBackupAt,
  uploadBackupToServer,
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

  const buildPayload = (): ServerBackupPayload =>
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
    });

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

// ─── 1. Auto Backup Modal ────────────────────────────────────────────────────

export const AutoBackupModal = React.memo(function AutoBackupModal({
  visible,
  onClose,
}: BaseModalProps) {
  const { t } = useTranslation();
  const autoBackupEnabled = useSettingsStore((s) => s.autoBackupEnabled);
  const autoBackupFrequency = useSettingsStore((s) => s.autoBackupFrequency);
  const setAutoBackup = useSettingsStore((s) => s.setAutoBackup);
  const showToast = useToastStore((s) => s.showToast);

  const frequencies: { key: AutoBackupFrequency; label: string }[] = [
    { key: 'realtime', label: t('backup.freqRealtime') },
    { key: 'daily', label: t('backup.freqDaily') },
    { key: 'weekly', label: t('backup.freqWeekly') },
  ];

  const handleToggle = async (val: boolean) => {
    await setAutoBackup(val);
    showToast({ type: 'success', message: t('backup.autoBackupSavedToast') });
  };

  const handleSelectFreq = async (freq: AutoBackupFrequency) => {
    await setAutoBackup(true, freq);
    showToast({ type: 'success', message: t('backup.autoBackupSavedToast') });
  };

  return (
    <AnimatedBottomSheet visible={visible} onClose={onClose}>
      <View style={styles.header}>
        <View style={styles.headerTitleGroup}>
          <View style={styles.iconBadge}>
            <RefreshCw size={20} color="#FF6B35" strokeWidth={2.2} />
          </View>
          <View>
            <Text style={styles.title}>{t('backup.autoBackupModalTitle')}</Text>
            <Text style={styles.subtitle}>{t('backup.modalSub')}</Text>
          </View>
        </View>
        <Pressable onPress={onClose} hitSlop={8} style={styles.closeBtn}>
          <X size={18} color="#4B5563" />
        </Pressable>
      </View>

      <View style={styles.switchCard}>
        <Text style={styles.switchLabel}>{t('backup.autoBackupToggleLabel')}</Text>
        <AnimatedSwitch
          value={autoBackupEnabled}
          onValueChange={handleToggle}
          trackColor={{ false: '#E5E7EB', true: '#FF6B35' }}
          thumbColor="#FFFFFF"
        />
      </View>

      <Text style={styles.sectionLabel}>{t('backup.autoBackupFreqLabel')}</Text>
      <View style={styles.freqList}>
        {frequencies.map((item) => {
          const active = autoBackupFrequency === item.key;
          return (
            <Pressable
              key={item.key}
              onPress={() => handleSelectFreq(item.key)}
              style={[styles.freqRow, active && styles.freqRowActive]}
              accessibilityRole="button"
            >
              <Text style={[styles.freqText, active && styles.freqTextActive]}>
                {item.label}
              </Text>
              {active ? <Check size={17} color="#FF6B35" strokeWidth={2.5} /> : null}
            </Pressable>
          );
        })}
      </View>
    </AnimatedBottomSheet>
  );
});

// ─── 2. Cloud Backup & Sync Modal ────────────────────────────────────────────

export const CloudBackupModal = React.memo(function CloudBackupModal({
  visible,
  onClose,
}: BaseModalProps) {
  const { t } = useTranslation();
  const restoreFinanceBackup = useFinanceStore((s) => s.restoreFinanceBackup);
  const restoreWallets = useSettingsStore((s) => s.restoreWallets);
  const showToast = useToastStore((s) => s.showToast);
  const { transactions, wallets, budgets, splitBills, buildPayload } =
    useCurrentBackupPayload();

  const [lastBackupAt, setLastBackupAt] = useState<string | null>(null);
  const [isSyncing, setIsSyncing] = useState(false);
  const [isImporting, setIsImporting] = useState(false);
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

  const handleUploadToServer = async () => {
    if (isSyncing || isImporting) return;
    setIsSyncing(true);
    setStatusBanner(null);
    const result = await uploadBackupToServer(buildPayload());
    setLastBackupAt(result.savedAt);
    setStatusBanner({ synced: result.syncedToServer, text: result.message });
    setIsSyncing(false);
    showToast({
      type: result.syncedToServer ? 'success' : 'info',
      message: result.message,
    });
  };

  const handleImportFromServer = async () => {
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
  };

  return (
    <AnimatedBottomSheet visible={visible} onClose={onClose}>
      <View style={styles.header}>
        <View style={styles.headerTitleGroup}>
          <View style={styles.iconBadge}>
            <Database size={20} color="#FF6B35" strokeWidth={2.2} />
          </View>
          <View>
            <Text style={styles.title}>{t('backup.cloudRowTitle')}</Text>
            <Text style={styles.subtitle}>{t('backup.modalSub')}</Text>
          </View>
        </View>
        <Pressable onPress={onClose} hitSlop={8} style={styles.closeBtn}>
          <X size={18} color="#4B5563" />
        </Pressable>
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
    </AnimatedBottomSheet>
  );
});

// ─── 3. Export / Download JSON Modal ─────────────────────────────────────────

export const ExportJsonModal = React.memo(function ExportJsonModal({
  visible,
  onClose,
}: BaseModalProps) {
  const { t } = useTranslation();
  const showToast = useToastStore((s) => s.showToast);
  const { transactions, wallets, budgets, splitBills, buildPayload } =
    useCurrentBackupPayload();
  const [isExporting, setIsExporting] = useState(false);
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

  const handleDownloadJson = async () => {
    if (isExporting) return;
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

  return (
    <AnimatedBottomSheet visible={visible} onClose={onClose}>
      <View style={styles.header}>
        <View style={styles.headerTitleGroup}>
          <View style={styles.iconBadge}>
            <FileJson size={20} color="#FF6B35" strokeWidth={2.2} />
          </View>
          <View>
            <Text style={styles.title}>{t('backup.exportJsonModalTitle')}</Text>
            <Text style={styles.subtitle}>{t('backup.modalSub')}</Text>
          </View>
        </View>
        <Pressable onPress={onClose} hitSlop={8} style={styles.closeBtn}>
          <X size={18} color="#4B5563" />
        </Pressable>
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

      <Text style={styles.descText}>{t('backup.exportJsonDesc')}</Text>

      <Pressable
        onPress={handleDownloadJson}
        disabled={isExporting}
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
    </AnimatedBottomSheet>
  );
});

// ─── 4. Import JSON Modal ────────────────────────────────────────────────────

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
  const [isRestoring, setIsRestoring] = useState(false);

  useEffect(() => {
    if (!visible) {
      setPickedFileName(null);
      setParsedPayload(null);
    }
  }, [visible]);

  const handlePickJson = async () => {
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: ['application/json', 'text/plain', '*/*'],
        copyToCacheDirectory: true,
      });

      if (result.canceled || !result.assets?.[0]) return;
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
        if (__DEV__) {
          console.warn('[BackupImport] Invalid JSON payload, length:', rawText.length);
        }
        setPickedFileName(null);
        setParsedPayload(null);
        showToast({ type: 'error', message: t('backup.importJsonInvalid') });
        return;
      }

      setPickedFileName(asset.name);
      setParsedPayload(validated.payload);
    } catch (err) {
      if (__DEV__) {
        console.warn('[BackupImport] Error reading file:', err);
      }
      showToast({ type: 'error', message: t('backup.importJsonInvalid') });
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
    setPickedFileName(null);
    setParsedPayload(null);
    showToast({ type: 'success', message: t('backup.importJsonSuccess') });
    onClose();
  };

  return (
    <AnimatedBottomSheet visible={visible} onClose={onClose}>
      <View style={styles.header}>
        <View style={styles.headerTitleGroup}>
          <View style={styles.iconBadge}>
            <Upload size={20} color="#FF6B35" strokeWidth={2.2} />
          </View>
          <View>
            <Text style={styles.title}>{t('backup.importJsonModalTitle')}</Text>
            <Text style={styles.subtitle}>{t('backup.modalSub')}</Text>
          </View>
        </View>
        <Pressable onPress={onClose} hitSlop={8} style={styles.closeBtn}>
          <X size={18} color="#4B5563" />
        </Pressable>
      </View>

      <Text style={styles.descText}>{t('backup.importJsonDesc')}</Text>

      <Pressable
        onPress={handlePickJson}
        style={styles.importBtn}
        accessibilityRole="button"
      >
        <FileJson size={18} color="#0284C7" strokeWidth={2.2} />
        <Text style={styles.importBtnText}>{t('backup.importJsonPickBtn')}</Text>
      </Pressable>

      {parsedPayload && pickedFileName ? (
        <>
          <View style={[styles.statusBox, styles.statusSuccess]}>
            <CheckCircle2 size={17} color="#059669" />
            <Text style={[styles.statusText, styles.statusTextSuccess]}>
              {t('backup.importJsonReady', {
                name: pickedFileName,
                tx: parsedPayload.transactions.length,
                wallets: parsedPayload.wallets.length,
              })}
            </Text>
          </View>
          <StatsGrid
            txCount={parsedPayload.transactions.length}
            walletCount={parsedPayload.wallets.length}
            budgetCount={parsedPayload.budgets.length}
            splitCount={parsedPayload.splitBills?.length ?? 0}
          />
          {parsedPayload.exportedAt ? (
            <View style={styles.metaRow}>
              <Text style={styles.metaLabel}>{t('backup.lastBackup')}</Text>
              <Text style={styles.metaValue}>
                {formatBackupTimestamp(parsedPayload.exportedAt, t('backup.neverBackedUp'))}
              </Text>
            </View>
          ) : null}
        </>
      ) : null}

      <Pressable
        onPress={handleConfirmRestore}
        disabled={!parsedPayload || isRestoring}
        style={[
          styles.primaryBtn,
          (!parsedPayload || isRestoring) && styles.primaryBtnDisabled,
        ]}
        accessibilityRole="button"
      >
        {isRestoring ? (
          <ActivityIndicator size="small" color="#FFFFFF" />
        ) : (
          <CheckCircle2 size={18} color="#FFFFFF" strokeWidth={2.3} />
        )}
        <Text style={styles.primaryBtnText}>{t('backup.importJsonConfirmBtn')}</Text>
      </Pressable>
    </AnimatedBottomSheet>
  );
});

const styles = StyleSheet.create({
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
    width: 36,
    height: 36,
    borderRadius: 18,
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
  switchCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#FAF5EE',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#EFE6DA',
    paddingHorizontal: 14,
    paddingVertical: 12,
    marginBottom: 14,
  },
  switchLabel: {
    fontSize: 14,
    fontFamily: 'BeVietnamPro_700Bold',
    color: '#1F2937',
    flex: 1,
    marginRight: 12,
  },
  sectionLabel: {
    fontSize: 12,
    fontFamily: 'BeVietnamPro_700Bold',
    color: '#6B7280',
    marginBottom: 8,
  },
  freqList: {
    gap: 8,
  },
  freqRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#FAF5EE',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#EDE3D6',
    paddingHorizontal: 14,
    paddingVertical: 13,
  },
  freqRowActive: {
    backgroundColor: '#FFF0EA',
    borderColor: '#FF6B35',
  },
  freqText: {
    fontSize: 13,
    fontFamily: 'BeVietnamPro_600SemiBold',
    color: '#374151',
  },
  freqTextActive: {
    fontFamily: 'BeVietnamPro_700Bold',
    color: '#FF6B35',
  },
  descText: {
    fontSize: 13,
    fontFamily: 'BeVietnamPro_500Medium',
    color: '#6B7280',
    lineHeight: 19,
    marginBottom: 14,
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
  primaryBtnDisabled: {
    opacity: 0.45,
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
});
