import React, { useMemo, useState } from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import * as Clipboard from 'expo-clipboard';
import { ArrowLeft, Banknote, CheckCircle2, Copy, QrCode, Trash2 } from 'lucide-react-native';

import { useFinanceStore } from '@/stores/finance.store';
import { useSettingsStore } from '@/stores/settings.store';
import { useToastStore } from '@/stores/toast.store';
import { formatVnd, getFriendlyDateLabel } from '@/lib/format';

export default function SplitDetailScreen() {
  const router = useRouter();
  const { t, i18n } = useTranslation();
  const insets = useSafeAreaInsets();
  const { id } = useLocalSearchParams<{ id?: string }>();

  const splitBills = useFinanceStore((s) => s.splitBills);
  const toggleSplitMemberPaid = useFinanceStore((s) => s.toggleSplitMemberPaid);
  const deleteSplitBill = useFinanceStore((s) => s.deleteSplitBill);
  useSettingsStore((s) => s.currentCurrency);
  const showToast = useToastStore((s) => s.showToast);

  const bill = splitBills.find((b) => b.id === id);
  const [filter, setFilter] = useState<'all' | 'unpaid' | 'paid'>('all');
  const [showDeleteModal, setShowDeleteModal] = useState(false);

  const stats = useMemo(() => {
    if (!bill) {
      return {
        debtorsCount: 0,
        paidCount: 0,
        collected: 0,
        totalDebtors: 0,
        pct: 100,
      };
    }
    const debtors = bill.members.filter((m) => !m.isHost);
    const paidDebtors = debtors.filter((m) => m.paid);
    const totalDebtors = debtors.reduce((sum, m) => sum + m.amount, 0);
    const collected = paidDebtors.reduce((sum, m) => sum + m.amount, 0);
    const pct =
      debtors.length > 0
        ? Math.round((paidDebtors.length / debtors.length) * 100)
        : 100;
    return {
      debtorsCount: debtors.length,
      paidCount: paidDebtors.length,
      collected,
      totalDebtors,
      pct,
    };
  }, [bill]);

  const displayedMembers = useMemo(() => {
    if (!bill) return [];
    if (filter === 'unpaid') return bill.members.filter((m) => !m.isHost && !m.paid);
    if (filter === 'paid') return bill.members.filter((m) => m.isHost || m.paid);
    return bill.members;
  }, [bill, filter]);

  if (!bill) {
    return (
      <View style={[styles.screen, styles.emptyWrap, { paddingTop: insets.top }]}>
        <Text style={styles.emptyTitle}>{t('split.detailNotFound')}</Text>
        <Pressable onPress={() => router.back()} style={styles.backFallback}>
          <Text style={styles.backFallbackText}>{t('addTx.back')}</Text>
        </Pressable>
      </View>
    );
  }

  const handleCopyReminder = async () => {
    const unpaid = bill.members.filter((m) => !m.isHost && !m.paid);
    const text = [
      t('split.reminderHeader', {
        title: bill.title,
        total: formatVnd(bill.totalAmount),
      }),
      ...unpaid.map((m) => `• ${m.name}: ${formatVnd(m.amount)}`),
      t('split.reminderTransfer', {
        bank: bill.bankName,
        account: bill.accountNumber,
        holder: bill.accountHolder,
      }),
    ].join('\n');
    await Clipboard.setStringAsync(text);
    showToast({ type: 'success', message: t('split.copiedReminder') });
  };

  const handleConfirmDelete = async () => {
    await deleteSplitBill(bill.id);
    setShowDeleteModal(false);
    showToast({ type: 'success', message: t('split.deleteBillSuccess') });
    router.back();
  };

  return (
    <View style={[styles.screen, { paddingTop: insets.top }]}>
      {/* Header */}
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} hitSlop={8} style={styles.backBtn}>
          <ArrowLeft size={20} color="#1F2937" />
        </Pressable>
        <View style={styles.headerTextCol}>
          <Text style={styles.headerTitle} numberOfLines={1}>
            {bill.title}
          </Text>
          <Text style={styles.headerSub}>
            {getFriendlyDateLabel(bill.date, bill.time, i18n.language)} •{' '}
            {t('split.peopleCount', { count: bill.members.length })}
          </Text>
        </View>
        <View style={styles.pctBadge}>
          <Text style={styles.pctBadgeText}>
            {t('split.collectedPct', { pct: stats.pct })}
          </Text>
        </View>
        <Pressable
          onPress={() => setShowDeleteModal(true)}
          hitSlop={8}
          style={styles.deleteHeaderBtn}
          accessibilityRole="button"
          accessibilityLabel={t('split.deleteBillConfirm')}
        >
          <Trash2 size={18} color="#EF4444" />
        </Pressable>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[
          styles.scrollContent,
          { paddingBottom: Math.max(insets.bottom, 24) },
        ]}
      >
        {/* Recovery Card */}
        <View style={styles.recoveryCard}>
          <View style={styles.recoveryTop}>
            <View style={styles.recoveryCol}>
              <Text style={styles.recoveryLabel}>{t('split.collectedAmount')}</Text>
              <Text style={styles.recoveryCollected}>{formatVnd(stats.collected)}</Text>
              <Text style={styles.recoveryTarget}>
                / {formatVnd(stats.totalDebtors)}
              </Text>
            </View>
            <View style={styles.recoveryRightCol}>
              <Text style={styles.recoveryLabel}>{t('split.originalTotal')}</Text>
              <Text style={styles.recoveryOrig}>{formatVnd(bill.totalAmount)}</Text>
            </View>
          </View>

          <Text style={styles.progressText}>
            {t('split.progressLabel', {
              paid: stats.paidCount,
              total: stats.debtorsCount,
              pct: stats.pct,
            })}
          </Text>
          <View style={styles.progressTrack}>
            <View style={[styles.progressFill, { width: `${stats.pct}%` }]} />
          </View>
        </View>

        {/* Copy Reminder */}
        <Pressable onPress={handleCopyReminder} style={styles.copyBanner}>
          <QrCode size={18} color="#FF6B35" />
          <View style={styles.copyBannerCol}>
            <Text style={styles.copyBannerTitle}>
              {bill.bankName} • {bill.accountNumber}
            </Text>
            <Text style={styles.copyBannerSub}>{bill.accountHolder}</Text>
          </View>
          <Copy size={16} color="#FF6B35" />
        </Pressable>

        {/* Filter Pills */}
        <View style={styles.filterRow}>
          {(
            [
              { key: 'all', label: t('split.filterAll', { count: bill.members.length }) },
              {
                key: 'unpaid',
                label: t('split.filterUnpaid', {
                  count: stats.debtorsCount - stats.paidCount,
                }),
              },
              { key: 'paid', label: t('split.filterPaid', { count: stats.paidCount + 1 }) },
            ] as const
          ).map((f) => (
            <Pressable
              key={f.key}
              onPress={() => setFilter(f.key)}
              style={[
                styles.filterPill,
                filter === f.key && styles.filterPillActive,
              ]}
            >
              <Text
                style={[
                  styles.filterText,
                  filter === f.key && styles.filterTextActive,
                ]}
              >
                {f.label}
              </Text>
            </Pressable>
          ))}
        </View>

        {/* Member List */}
        <View style={styles.memberList}>
          {displayedMembers.map((m) => (
            <View key={m.id} style={styles.memberCard}>
              <View style={styles.memberTop}>
                <View style={styles.memberLeft}>
                  <View
                    style={[
                      styles.avatar,
                      m.isHost ? styles.hostAvatar : styles.guestAvatar,
                    ]}
                  >
                    <Text style={styles.avatarText}>
                      {m.name.charAt(0).toUpperCase()}
                    </Text>
                  </View>
                  <View style={styles.flexOne}>
                    <Text style={styles.memberName}>
                      {m.name} {m.isHost ? `(${t('split.hostRole')})` : ''}
                    </Text>
                    <Text style={styles.memberStatus}>
                      {m.isHost
                        ? t('split.paidHost')
                        : m.paid
                          ? m.paidMethod === 'cash'
                            ? t('split.paidCash')
                            : t('split.paidTransfer')
                          : t('split.unpaid')}
                    </Text>
                  </View>
                </View>

                <Text
                  style={[
                    styles.memberAmount,
                    m.paid || m.isHost ? styles.paidColor : styles.unpaidColor,
                  ]}
                >
                  {formatVnd(m.amount)}
                </Text>
              </View>

              {!m.isHost ? (
                <View style={styles.memberActions}>
                  <Pressable
                    onPress={() =>
                      toggleSplitMemberPaid(
                        bill.id,
                        m.id,
                        m.paid && m.paidMethod === 'cash' ? null : 'cash',
                      )
                    }
                    style={[
                      styles.actionChip,
                      m.paid && m.paidMethod === 'cash' && styles.actionChipActive,
                    ]}
                  >
                    <Banknote
                      size={14}
                      color={m.paid && m.paidMethod === 'cash' ? '#10B981' : '#4B5563'}
                    />
                    <Text
                      style={[
                        styles.actionChipText,
                        m.paid && m.paidMethod === 'cash' && styles.actionChipTextActive,
                      ]}
                    >
                      {t('split.btnCash')}
                    </Text>
                  </Pressable>

                  <Pressable
                    onPress={() =>
                      toggleSplitMemberPaid(
                        bill.id,
                        m.id,
                        m.paid && m.paidMethod === 'transfer' ? null : 'transfer',
                      )
                    }
                    style={[
                      styles.actionChip,
                      m.paid && m.paidMethod === 'transfer' && styles.actionChipActive,
                    ]}
                  >
                    <CheckCircle2
                      size={14}
                      color={
                        m.paid && m.paidMethod === 'transfer' ? '#10B981' : '#4B5563'
                      }
                    />
                    <Text
                      style={[
                        styles.actionChipText,
                        m.paid &&
                          m.paidMethod === 'transfer' &&
                          styles.actionChipTextActive,
                      ]}
                    >
                      {t('split.btnTransfer')}
                    </Text>
                  </Pressable>
                </View>
              ) : null}
            </View>
          ))}
        </View>
      </ScrollView>

      <Modal
        visible={showDeleteModal}
        transparent
        animationType="fade"
        onRequestClose={() => setShowDeleteModal(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <View style={styles.modalIconBox}>
              <Trash2 size={24} color="#EF4444" />
            </View>
            <Text style={styles.modalTitle}>{t('split.deleteBillTitle')}</Text>
            <Text style={styles.modalMessage}>{t('split.deleteBillMessage')}</Text>
            <View style={styles.modalActions}>
              <Pressable
                onPress={() => setShowDeleteModal(false)}
                style={styles.modalCancelBtn}
              >
                <Text style={styles.modalCancelText}>{t('common.cancel')}</Text>
              </Pressable>
              <Pressable
                onPress={handleConfirmDelete}
                style={styles.modalDeleteBtn}
              >
                <Text style={styles.modalDeleteText}>{t('split.deleteBillConfirm')}</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: '#FDF8F2',
  },
  emptyWrap: {
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  emptyTitle: {
    fontSize: 16,
    fontFamily: 'BeVietnamPro_700Bold',
    color: '#1F2937',
    marginBottom: 12,
  },
  backFallback: {
    borderRadius: 999,
    backgroundColor: '#FF6B35',
    paddingHorizontal: 20,
    paddingVertical: 10,
  },
  backFallbackText: {
    fontSize: 13,
    fontFamily: 'BeVietnamPro_700Bold',
    color: '#FFFFFF',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  backBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#F3EAE0',
    alignItems: 'center',
    justifyContent: 'center',
  },
  deleteHeaderBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FECACA',
    alignItems: 'center',
    justifyContent: 'center',
  },
  flexOne: {
    flex: 1,
  },
  headerTextCol: {
    flex: 1,
  },
  headerTitle: {
    fontSize: 16,
    fontFamily: 'BeVietnamPro_800ExtraBold',
    color: '#1F2937',
  },
  headerSub: {
    fontSize: 11,
    fontFamily: 'BeVietnamPro_500Medium',
    color: '#6B7280',
  },
  pctBadge: {
    borderRadius: 999,
    backgroundColor: '#ECFDF5',
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  pctBadgeText: {
    fontSize: 11,
    fontFamily: 'BeVietnamPro_700Bold',
    color: '#10B981',
  },
  scrollContent: {
    paddingHorizontal: 16,
    paddingTop: 6,
  },
  recoveryCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    padding: 16,
    borderWidth: 1,
    borderColor: '#F3EAE0',
    marginBottom: 12,
  },
  recoveryTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  recoveryCol: {
    flex: 1,
  },
  recoveryRightCol: {
    alignItems: 'flex-end',
  },
  recoveryLabel: {
    fontSize: 11,
    fontFamily: 'BeVietnamPro_500Medium',
    color: '#6B7280',
  },
  recoveryCollected: {
    fontSize: 20,
    fontFamily: 'BeVietnamPro_800ExtraBold',
    color: '#10B981',
    marginTop: 2,
    fontVariant: ['tabular-nums'],
  },
  recoveryTarget: {
    fontSize: 12,
    fontFamily: 'BeVietnamPro_600SemiBold',
    color: '#6B7280',
    fontVariant: ['tabular-nums'],
  },
  recoveryOrig: {
    fontSize: 16,
    fontFamily: 'BeVietnamPro_800ExtraBold',
    color: '#1F2937',
    marginTop: 2,
    fontVariant: ['tabular-nums'],
  },
  progressText: {
    fontSize: 12,
    fontFamily: 'BeVietnamPro_600SemiBold',
    color: '#4B5563',
    marginBottom: 8,
  },
  progressTrack: {
    height: 8,
    borderRadius: 4,
    backgroundColor: '#F3ECE4',
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: 4,
    backgroundColor: '#10B981',
  },
  copyBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#FFF8F4',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#FFD6C4',
    padding: 12,
    marginBottom: 14,
  },
  copyBannerCol: {
    flex: 1,
  },
  copyBannerTitle: {
    fontSize: 13,
    fontFamily: 'BeVietnamPro_700Bold',
    color: '#1F2937',
  },
  copyBannerSub: {
    fontSize: 11,
    fontFamily: 'BeVietnamPro_500Medium',
    color: '#6B7280',
  },
  filterRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 14,
  },
  filterPill: {
    flex: 1,
    borderRadius: 14,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#EDE3D6',
    paddingVertical: 9,
    alignItems: 'center',
  },
  filterPillActive: {
    backgroundColor: '#FFF0EA',
    borderColor: '#FF6B35',
  },
  filterText: {
    fontSize: 11,
    fontFamily: 'BeVietnamPro_700Bold',
    color: '#6B7280',
  },
  filterTextActive: {
    color: '#FF6B35',
  },
  memberList: {
    gap: 10,
  },
  memberCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 14,
    borderWidth: 1,
    borderColor: '#F3EAE0',
    gap: 10,
  },
  memberTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  memberLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
    paddingRight: 8,
  },
  avatar: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
  },
  hostAvatar: {
    backgroundColor: '#FF6B35',
  },
  guestAvatar: {
    backgroundColor: '#0284C7',
  },
  avatarText: {
    fontSize: 14,
    fontFamily: 'BeVietnamPro_800ExtraBold',
    color: '#FFFFFF',
  },
  memberName: {
    fontSize: 14,
    fontFamily: 'BeVietnamPro_700Bold',
    color: '#1F2937',
  },
  memberStatus: {
    fontSize: 11,
    fontFamily: 'BeVietnamPro_500Medium',
    color: '#6B7280',
    marginTop: 1,
  },
  memberAmount: {
    fontSize: 15,
    fontFamily: 'BeVietnamPro_800ExtraBold',
    fontVariant: ['tabular-nums'],
  },
  paidColor: {
    color: '#10B981',
  },
  unpaidColor: {
    color: '#EF4444',
  },
  memberActions: {
    flexDirection: 'row',
    gap: 8,
  },
  actionChip: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    borderRadius: 12,
    backgroundColor: '#FAF5EE',
    borderWidth: 1,
    borderColor: '#EDE3D6',
    paddingVertical: 9,
  },
  actionChipActive: {
    backgroundColor: '#ECFDF5',
    borderColor: '#A7F3D0',
  },
  actionChipText: {
    fontSize: 12,
    fontFamily: 'BeVietnamPro_700Bold',
    color: '#4B5563',
  },
  actionChipTextActive: {
    color: '#10B981',
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
  },
  modalCard: {
    width: '100%',
    maxWidth: 360,
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    padding: 22,
    alignItems: 'center',
  },
  modalIconBox: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FECACA',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
  },
  modalTitle: {
    fontSize: 17,
    fontFamily: 'BeVietnamPro_800ExtraBold',
    color: '#1F2937',
    textAlign: 'center',
    marginBottom: 6,
  },
  modalMessage: {
    fontSize: 13,
    fontFamily: 'BeVietnamPro_500Medium',
    color: '#6B7280',
    textAlign: 'center',
    lineHeight: 19,
    marginBottom: 20,
  },
  modalActions: {
    flexDirection: 'row',
    gap: 10,
    width: '100%',
  },
  modalCancelBtn: {
    flex: 1,
    height: 46,
    borderRadius: 14,
    backgroundColor: '#F3F4F6',
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalCancelText: {
    fontSize: 13,
    fontFamily: 'BeVietnamPro_700Bold',
    color: '#374151',
  },
  modalDeleteBtn: {
    flex: 1,
    height: 46,
    borderRadius: 14,
    backgroundColor: '#EF4444',
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalDeleteText: {
    fontSize: 13,
    fontFamily: 'BeVietnamPro_700Bold',
    color: '#FFFFFF',
  },
});