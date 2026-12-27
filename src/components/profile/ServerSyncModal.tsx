import React from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { AlertCircle, CheckCircle2, CloudUpload, RotateCw } from 'lucide-react-native';
import { useSyncStore } from '@/stores/sync.store';
import {
  VibrantProgressBar,
  getProgressPalette,
} from '@/components/ui/VibrantProgressBar';

export function ServerSyncModal() {
  const { t } = useTranslation();
  const visible = useSyncStore((s) => s.pushModalVisible);
  const status = useSyncStore((s) => s.pushStatus);
  const progress = useSyncStore((s) => s.pushProgress);
  const message = useSyncStore((s) => s.pushMessage);
  const summary = useSyncStore((s) => s.pushSummary);
  const error = useSyncStore((s) => s.pushError);
  const closePushModal = useSyncStore((s) => s.closePushModal);
  const minimizePushModal = useSyncStore((s) => s.minimizePushModal);
  const openPushModalAndStart = useSyncStore((s) => s.openPushModalAndStart);

  const isSyncing = status === 'syncing';
  const isDone = status === 'done';
  const isError = status === 'error';
  const palette = getProgressPalette(progress, status);

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      statusBarTranslucent
      onRequestClose={closePushModal}
    >
      <View style={styles.backdrop}>
        <View style={styles.card}>
          <View
            style={[
              styles.iconCircle,
              { backgroundColor: palette.softBg },
            ]}
          >
            {isDone ? (
              <CheckCircle2 size={30} color={palette.accent} />
            ) : isError ? (
              <AlertCircle size={30} color={palette.accent} />
            ) : (
              <CloudUpload size={30} color={palette.accent} />
            )}
          </View>

          <Text style={styles.title}>{t('sync.modalTitle')}</Text>
          <Text style={styles.subtitle}>
            {error || message || t('sync.modalDefaultSubtitle')}
          </Text>

          {/* Multi-Stage Vibrant Progress Bar */}
          <View style={styles.progressSection}>
            <View style={styles.progressLabelRow}>
              <View style={[styles.stagePill, { backgroundColor: palette.softBg }]}>
                <View style={[styles.stageDot, { backgroundColor: palette.accent }]} />
                <Text style={[styles.progressLabel, { color: palette.accent }]}>
                  {palette.label}
                </Text>
              </View>
              <Text style={[styles.progressPercent, { color: palette.accent }]}>
                {Math.round(progress)}%
              </Text>
            </View>

            <VibrantProgressBar
              progress={progress}
              status={status}
              height={11}
              showMilestones
            />
          </View>

          {/* Summary Grid */}
          {summary ? (
            <View style={styles.summaryGrid}>
              <SummaryPill label={t('sync.summaryWallets')} value={summary.walletsCreated} />
              <SummaryPill label={t('sync.summaryTransactions')} value={summary.transactionsCreated} />
              <SummaryPill label={t('sync.summaryBudgets')} value={summary.budgetsCreated} />
              <SummaryPill label={t('sync.summaryRecurring')} value={summary.recurringCreated} />
              <SummaryPill label={t('sync.summarySplits')} value={summary.splitBillsCreated} />
              <SummaryPill label={t('sync.summarySkipped')} value={summary.skippedCount} />
            </View>
          ) : null}

          {/* Actions */}
          <View style={styles.actions}>
            {isError ? (
              <Pressable
                onPress={() => void openPushModalAndStart()}
                style={({ pressed }) => [
                  styles.primaryBtn,
                  pressed && { opacity: 0.88 },
                ]}
                accessibilityRole="button"
              >
                <RotateCw size={16} color="#FFFFFF" />
                <Text style={styles.primaryBtnText}>{t('offline.retry')}</Text>
              </Pressable>
            ) : null}

            <Pressable
              onPress={isSyncing ? minimizePushModal : closePushModal}
              style={({ pressed }) => [
                isError ? styles.secondaryBtn : styles.primaryBtn,
                isDone && { backgroundColor: palette.accent },
                isSyncing && { backgroundColor: '#6366F1' },
                pressed && { opacity: 0.88 },
              ]}
              accessibilityRole="button"
            >
              <Text
                style={isError ? styles.secondaryBtnText : styles.primaryBtnText}
              >
                {isSyncing
                  ? t('sync.backgroundBtn')
                  : isDone
                    ? t('sync.closingBtn')
                    : t('sync.closeBtn')}
              </Text>
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}

function SummaryPill({ label, value }: { label: string; value: number }) {
  return (
    <View style={styles.pill}>
      <Text style={styles.pillValue}>{value}</Text>
      <Text style={styles.pillLabel}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(17, 24, 39, 0.45)',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
  },
  card: {
    width: '100%',
    maxWidth: 380,
    backgroundColor: '#FFFFFF',
    borderRadius: 28,
    padding: 24,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#F3EAE0',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.14,
    shadowRadius: 24,
    elevation: 12,
  },
  iconCircle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
  },
  title: {
    fontSize: 17,
    fontFamily: 'BeVietnamPro_800ExtraBold',
    color: '#1F2937',
    textAlign: 'center',
  },
  subtitle: {
    marginTop: 6,
    fontSize: 12.5,
    fontFamily: 'BeVietnamPro_500Medium',
    color: '#6B7280',
    textAlign: 'center',
    lineHeight: 18,
  },
  progressSection: {
    width: '100%',
    marginTop: 18,
  },
  progressLabelRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  stagePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  stageDot: {
    width: 7,
    height: 7,
    borderRadius: 999,
  },
  progressLabel: {
    fontSize: 11.5,
    fontFamily: 'BeVietnamPro_700Bold',
  },
  progressPercent: {
    fontSize: 13.5,
    fontFamily: 'BeVietnamPro_800ExtraBold',
  },
  summaryGrid: {
    width: '100%',
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 16,
    justifyContent: 'center',
  },
  pill: {
    width: '30%',
    backgroundColor: '#FAF5EE',
    borderRadius: 14,
    paddingVertical: 8,
    paddingHorizontal: 6,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#F3EAE0',
  },
  pillValue: {
    fontSize: 15,
    fontFamily: 'BeVietnamPro_800ExtraBold',
    color: '#1F2937',
  },
  pillLabel: {
    marginTop: 2,
    fontSize: 10.5,
    fontFamily: 'BeVietnamPro_500Medium',
    color: '#6B7280',
  },
  actions: {
    width: '100%',
    flexDirection: 'row',
    gap: 10,
    marginTop: 20,
  },
  primaryBtn: {
    flex: 1,
    minHeight: 46,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: '#FF6B35',
    borderRadius: 16,
    paddingVertical: 13,
  },
  primaryBtnText: {
    fontSize: 13.5,
    fontFamily: 'BeVietnamPro_700Bold',
    color: '#FFFFFF',
  },
  secondaryBtn: {
    flex: 1,
    minHeight: 46,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#F3F4F6',
    borderRadius: 16,
    paddingVertical: 13,
  },
  secondaryBtnText: {
    fontSize: 13.5,
    fontFamily: 'BeVietnamPro_700Bold',
    color: '#374151',
  },
});
