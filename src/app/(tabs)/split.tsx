import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useFocusEffect, useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import {
  CheckCircle2,
  ChevronRight,
  Plus,
  Receipt,
  Users,
} from 'lucide-react-native';

import { useAuthStore } from '@/stores/auth.store';
import { useFinanceStore, type SplitBill } from '@/stores/finance.store';
import { splitService } from '@/services/split.service';
import type { SplitBillSummaryResponse, SplitMethod } from '@/types/split';
import { useResponsive } from '@/hooks/useResponsive';
import { useNetworkStatus } from '@/hooks/useNetworkStatus';
import { formatVnd, getFriendlyDateLabel } from '@/lib/format';
import { LoginRequiredModal } from '@/components/ui/LoginRequiredModal';
import { OfflineRequired } from '@/components/ui/OfflineRequired';

function toTimestamp(iso?: string): number {
  if (!iso) return 0;
  const ms = Date.parse(iso);
  return Number.isNaN(ms) ? 0 : ms;
}

function sortSplitBills(bills: SplitBillSummaryResponse[]): SplitBillSummaryResponse[] {
  return [...bills].sort((a, b) => {
    const aDone = a.status === 'COMPLETED' ? 1 : 0;
    const bDone = b.status === 'COMPLETED' ? 1 : 0;
    if (aDone !== bDone) return aDone - bDone;

    const eventDiff =
      toTimestamp(b.eventDate || b.createdAt) - toTimestamp(a.eventDate || a.createdAt);
    if (eventDiff !== 0) return eventDiff;

    return toTimestamp(b.createdAt) - toTimestamp(a.createdAt);
  });
}

function localBillsToSummaries(bills: SplitBill[]): SplitBillSummaryResponse[] {
  return bills.map((bill) => {
    const friends = bill.members.filter((m) => !m.isHost);
    const paidFriendsCount = friends.filter((m) => m.paid).length;
    const totalFriendsCount = friends.length;
    const totalToCollect = friends.reduce((sum, m) => sum + m.amount, 0);
    const collectedAmount = friends
      .filter((m) => m.paid)
      .reduce((sum, m) => sum + m.amount, 0);
    const remainingToCollect = Math.max(0, totalToCollect - collectedAmount);
    const progressPercent =
      totalFriendsCount > 0 ? Math.round((paidFriendsCount / totalFriendsCount) * 100) : 100;
    const splitMethod: SplitMethod =
      bill.mode === 'itemized' ? 'BY_ITEM' : bill.mode === 'custom' ? 'CUSTOM' : 'EQUAL';

    return {
      id: bill.id,
      title: bill.title,
      tag: bill.tag ?? undefined,
      totalAmount: bill.totalAmount,
      splitMethod,
      status: bill.status ?? (remainingToCollect <= 0 ? 'COMPLETED' : 'COLLECTING'),
      eventDate: `${bill.date}T${bill.time}:00`,
      locationName: bill.location,
      shareToken: bill.shareToken,
      totalToCollect,
      collectedAmount,
      remainingToCollect,
      progressPercent,
      paidFriendsCount,
      totalFriendsCount,
      createdAt: bill.createdAt,
    };
  });
}

interface SplitBillCardProps {
  bill: SplitBillSummaryResponse;
  pendingConfirmCount: number;
  language: string;
  onPress: (billId: string) => void;
}

const SplitBillCard = React.memo(function SplitBillCard({
  bill,
  pendingConfirmCount,
  language,
  onPress,
}: SplitBillCardProps) {
  const { t } = useTranslation();
  const pct = Math.round(bill.progressPercent ?? 0);
  const isSettled = bill.status === 'COMPLETED';
  const remainingCount = Math.max(
    0,
    (bill.totalFriendsCount ?? 0) - (bill.paidFriendsCount ?? 0),
  );

  return (
    <Pressable
      onPress={() => onPress(bill.id)}
      style={[styles.billCard, isSettled && styles.billCardSettled]}
      accessibilityRole="button"
    >
      <View style={styles.billTop}>
        <View
          style={[
            styles.billIconBox,
            isSettled && styles.billIconBoxSettled,
          ]}
        >
          {isSettled ? (
            <CheckCircle2 size={20} color="#059669" strokeWidth={2.3} />
          ) : (
            <Receipt size={20} color="#FF6B35" />
          )}
        </View>
        <View style={styles.billTitleCol}>
          <Text style={styles.billTitle} numberOfLines={1}>
            {bill.title}
          </Text>
          <Text style={styles.billMeta} numberOfLines={1}>
            {bill.eventDate
              ? getFriendlyDateLabel(
                  bill.eventDate.slice(0, 10),
                  bill.eventDate.slice(11, 16),
                  language,
                )
              : ''}{' '}
            • {t('split.peopleCount', { count: bill.totalFriendsCount ?? 0 })}
          </Text>
        </View>
        <ChevronRight size={18} color="#9CA3AF" />
      </View>

      <View style={styles.billBottom}>
        <Text
          style={[
            styles.billTotal,
            isSettled && styles.billTotalSettled,
          ]}
        >
          {formatVnd(bill.totalAmount)}
        </Text>
        <View style={styles.billBadgesCol}>
          {pendingConfirmCount > 0 && !isSettled ? (
            <View style={styles.billPendingConfirmBadge}>
              <Text style={styles.billPendingConfirmText}>
                {language.startsWith('vi')
                  ? `${pendingConfirmCount} chờ xác nhận`
                  : `${pendingConfirmCount} pending`}
              </Text>
            </View>
          ) : null}
          <View
            style={[
              styles.billProgressBadge,
              isSettled
                ? styles.billProgressBadgeSettled
                : styles.billProgressBadgePending,
            ]}
          >
            {isSettled ? (
              <CheckCircle2 size={12} color="#047857" strokeWidth={2.5} />
            ) : null}
            <Text
              style={[
                styles.billProgressText,
                isSettled
                  ? styles.billProgressTextSettled
                  : styles.billProgressTextPending,
              ]}
            >
              {isSettled
                ? t('split.settledBadge')
                : t('split.remainingDebtors', { count: remainingCount })}
            </Text>
          </View>
        </View>
      </View>
      <View style={styles.billProgressTrack}>
        {pct > 0 ? (
          <View
            style={[
              styles.billProgressFill,
              { width: `${Math.min(100, pct)}%` },
            ]}
          />
        ) : null}
      </View>
    </Pressable>
  );
});

export default function SplitScreen() {
  const router = useRouter();
  const { t, i18n } = useTranslation();
  const insets = useSafeAreaInsets();
  const { isTablet, maxContentWidth, horizontalPadding, floatingFabClearance } =
    useResponsive();
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const localSplitBills = useFinanceStore((s) => s.splitBills);
  const [splitBills, setSplitBills] = useState<SplitBillSummaryResponse[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [loadError, setLoadError] = useState(false);
  const [showLoginModal, setShowLoginModal] = useState(false);
  const { isOffline, refresh: refreshNetwork } = useNetworkStatus();
  const wasOfflineRef = useRef(isOffline);

  const loadBills = useCallback(async () => {
    if (!isAuthenticated || isOffline) return;
    setIsLoading(true);
    setLoadError(false);
    try {
      const response = await splitService.list({ page: 0, size: 50 });
      setSplitBills(response.data?.items ?? []);
    } catch {
      setSplitBills([]);
      setLoadError(true);
    } finally {
      setIsLoading(false);
    }
  }, [isAuthenticated, isOffline]);

  useEffect(() => {
    if (!isAuthenticated) return;
    if (isOffline) {
      wasOfflineRef.current = true;
      return;
    }
    if (wasOfflineRef.current) {
      wasOfflineRef.current = false;
      void loadBills();
    }
  }, [isAuthenticated, isOffline, loadBills]);

  const handleRetryOffline = useCallback(async () => {
    const status = await refreshNetwork();
    if (!status.isOffline) {
      await loadBills();
    }
  }, [loadBills, refreshNetwork]);

  useFocusEffect(
    useCallback(() => {
      void loadBills();
    }, [loadBills]),
  );

  const displayedBills = useMemo(() => {
    const raw = isAuthenticated ? splitBills : localBillsToSummaries(localSplitBills);
    return sortSplitBills(raw);
  }, [isAuthenticated, splitBills, localSplitBills]);

  const billStats = useMemo(() => {
    const pendingAmount = displayedBills.reduce((sum, bill) => {
      if (bill.status === 'COMPLETED') return sum;
      const remaining =
        bill.remainingToCollect ??
        Math.max(0, (bill.totalToCollect ?? 0) - (bill.collectedAmount ?? 0));
      return sum + remaining;
    }, 0);
    const settledCount = displayedBills.filter((bill) => bill.status === 'COMPLETED').length;
    return { pendingAmount, settledCount };
  }, [displayedBills]);

  const billCount = displayedBills.length;

  const handleStartCreate = useCallback(() => {
    if (!isAuthenticated) {
      setShowLoginModal(true);
      return;
    }
    router.push('/create-split');
  }, [isAuthenticated, router]);

  const handleOpenBill = useCallback(
    (billId: string) => {
      const hasLocalBill = localSplitBills.some((b) => b.id === billId);
      if (!isAuthenticated && !hasLocalBill) {
        setShowLoginModal(true);
        return;
      }
      router.push({
        pathname: '/split-detail',
        params: { id: billId },
      });
    },
    [isAuthenticated, localSplitBills, router],
  );

  const pendingCountByBillId = useMemo(() => {
    const map = new Map<string, number>();
    for (const b of localSplitBills) {
      const count = b.members.filter(
        (m) => !m.isHost && !m.paid && Boolean(m.pendingConfirmation),
      ).length;
      if (count > 0) {
        map.set(b.id, count);
      }
    }
    return map;
  }, [localSplitBills]);

  const renderItem = useCallback(
    ({ item }: { item: SplitBillSummaryResponse }) => (
      <SplitBillCard
        bill={item}
        pendingConfirmCount={pendingCountByBillId.get(item.id) ?? 0}
        language={i18n.language}
        onPress={handleOpenBill}
      />
    ),
    [handleOpenBill, i18n.language, pendingCountByBillId],
  );

  const keyExtractor = useCallback((item: SplitBillSummaryResponse) => item.id, []);

  const listHeader = useMemo(
    () => (
      <>
        <View style={styles.listHeader}>
          <View style={styles.flexOne}>
            <Text style={styles.screenTitle}>{t('split.title')}</Text>
            <Text style={styles.screenSub}>{t('split.subtitle')}</Text>
          </View>
          {billCount > 0 ? (
            <Pressable
              onPress={handleStartCreate}
              style={styles.headerCreateBtn}
              accessibilityRole="button"
            >
              <Plus size={15} color="#FFFFFF" strokeWidth={2.6} />
              <Text style={styles.headerCreateText}>{t('split.createShort')}</Text>
            </Pressable>
          ) : null}
        </View>

        {billCount > 0 ? (
          <View style={styles.summaryStrip}>
            <View style={styles.summaryStat}>
              <Text style={styles.summaryLabel}>{t('split.summaryBills')}</Text>
              <Text style={styles.summaryValue}>{displayedBills.length}</Text>
            </View>
            <View style={styles.summaryDivider} />
            <View style={styles.summaryStat}>
              <Text style={styles.summaryLabel}>{t('split.summaryPending')}</Text>
              <Text
                style={[styles.summaryValue, styles.summaryPendingText]}
                numberOfLines={1}
                adjustsFontSizeToFit
              >
                {formatVnd(billStats.pendingAmount)}
              </Text>
            </View>
            <View style={styles.summaryDivider} />
            <View style={styles.summaryStat}>
              <Text style={styles.summaryLabel}>{t('split.summarySettled')}</Text>
              <Text style={[styles.summaryValue, styles.summarySettledText]}>
                {billStats.settledCount}/{displayedBills.length}
              </Text>
            </View>
          </View>
        ) : null}
      </>
    ),
    [billCount, billStats.pendingAmount, billStats.settledCount, displayedBills.length, handleStartCreate, t],
  );

  const listEmpty = useMemo(() => {
    if (isLoading) {
      return (
        <View style={styles.emptyCard}>
          <ActivityIndicator color="#FF6B35" />
        </View>
      );
    }
    if (loadError) {
      return (
        <View style={styles.emptyCard}>
          <View style={styles.emptyIconBox}>
            <Users size={30} color="#FF6B35" />
          </View>
          <Text style={styles.emptyTitle}>{t('common.error')}</Text>
          <Text style={styles.emptyDesc}>{t('split.detailNotFound')}</Text>
          <Pressable
            onPress={() => void loadBills()}
            style={styles.emptyCta}
            accessibilityRole="button"
          >
            <Text style={styles.emptyCtaText}>{t('offline.retry')}</Text>
          </Pressable>
        </View>
      );
    }
    return (
      <View style={styles.emptyCard}>
        <View style={styles.emptyIconBox}>
          <Users size={30} color="#FF6B35" />
        </View>
        <Text style={styles.emptyTitle}>{t('split.emptyTitle')}</Text>
        <Text style={styles.emptyDesc}>{t('split.emptyDesc')}</Text>
        <Pressable
          onPress={handleStartCreate}
          style={styles.emptyCta}
          accessibilityRole="button"
        >
          <Text style={styles.emptyCtaText}>{t('split.emptyCta')}</Text>
        </Pressable>
      </View>
    );
  }, [handleStartCreate, isLoading, loadBills, loadError, t]);

  if (isAuthenticated && isOffline && !isLoading) {
    return (
      <View style={[styles.screen, { paddingTop: insets.top }]}>
        <OfflineRequired
          title={t('offline.title')}
          message={t('offline.splitMessage')}
          retryLabel={t('offline.retry')}
          onRetry={() => void handleRetryOffline()}
          isRetrying={isLoading}
        />
      </View>
    );
  }

  return (
    <View style={[styles.screen, { paddingTop: insets.top }]}>
      <FlatList
        data={displayedBills}
        keyExtractor={keyExtractor}
        renderItem={renderItem}
        ListHeaderComponent={listHeader}
        ListEmptyComponent={listEmpty}
        showsVerticalScrollIndicator={false}
        removeClippedSubviews
        initialNumToRender={8}
        maxToRenderPerBatch={8}
        windowSize={5}
        ItemSeparatorComponent={() => <View style={styles.listSeparator} />}
        refreshControl={
          <RefreshControl
            refreshing={isLoading}
            onRefresh={() => void loadBills()}
            tintColor="#FF6B35"
          />
        }
        contentContainerStyle={[
          styles.scrollContent,
          {
            paddingHorizontal: horizontalPadding,
            paddingBottom: Math.max(insets.bottom, 12) + floatingFabClearance,
          },
          isTablet && {
            maxWidth: maxContentWidth,
            alignSelf: 'center',
            width: '100%',
          },
        ]}
      />

      <LoginRequiredModal
        visible={showLoginModal}
        onClose={() => setShowLoginModal(false)}
        redirect="/(tabs)/split"
        title={t('split.loginTitle')}
        message={t('split.loginMessage')}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: '#FDF8F2',
  },
  flexOne: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 16,
    paddingTop: 10,
    paddingBottom: 28,
  },
  listHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    marginBottom: 14,
  },
  headerCreateBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderRadius: 999,
    backgroundColor: '#FF6B35',
    paddingHorizontal: 14,
    paddingVertical: 10,
    minHeight: 40,
  },
  headerCreateText: {
    fontSize: 12,
    fontFamily: 'BeVietnamPro_800ExtraBold',
    color: '#FFFFFF',
  },
  summaryStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#F3EAE0',
    paddingVertical: 12,
    paddingHorizontal: 14,
    marginBottom: 14,
  },
  summaryStat: {
    flex: 1,
    alignItems: 'center',
  },
  summaryDivider: {
    width: 1,
    height: 28,
    backgroundColor: '#F1E6D8',
  },
  summaryLabel: {
    fontSize: 10,
    fontFamily: 'BeVietnamPro_600SemiBold',
    color: '#6B7280',
  },
  summaryValue: {
    fontSize: 15,
    fontFamily: 'BeVietnamPro_800ExtraBold',
    color: '#1F2937',
    marginTop: 2,
    fontVariant: ['tabular-nums'],
  },
  summaryPendingText: {
    color: '#FF6B35',
  },
  summarySettledText: {
    color: '#10B981',
  },
  screenTitle: {
    fontSize: 20,
    fontFamily: 'BeVietnamPro_800ExtraBold',
    color: '#1F2937',
  },
  screenSub: {
    fontSize: 12,
    fontFamily: 'BeVietnamPro_500Medium',
    color: '#6B7280',
    marginTop: 2,
  },
  emptyCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    padding: 26,
    borderWidth: 1,
    borderColor: '#F3EAE0',
    alignItems: 'center',
  },
  emptyIconBox: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: '#FFF0EA',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  emptyTitle: {
    fontSize: 16,
    fontFamily: 'BeVietnamPro_800ExtraBold',
    color: '#1F2937',
    textAlign: 'center',
  },
  emptyDesc: {
    fontSize: 13,
    fontFamily: 'BeVietnamPro_400Regular',
    color: '#6B7280',
    textAlign: 'center',
    marginTop: 6,
    lineHeight: 19,
  },
  emptyCta: {
    marginTop: 18,
    borderRadius: 999,
    backgroundColor: '#FF6B35',
    paddingHorizontal: 22,
    paddingVertical: 13,
  },
  emptyCtaText: {
    fontSize: 13,
    fontFamily: 'BeVietnamPro_800ExtraBold',
    color: '#FFFFFF',
  },
  listSeparator: {
    height: 12,
  },
  billCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 22,
    padding: 16,
    borderWidth: 1,
    borderColor: '#F3EAE0',
  },
  billCardSettled: {
    backgroundColor: '#F0FDF4',
    borderColor: '#A7F3D0',
    borderWidth: 1.5,
  },
  billTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 12,
  },
  billIconBox: {
    width: 42,
    height: 42,
    borderRadius: 14,
    backgroundColor: '#FFF0EA',
    alignItems: 'center',
    justifyContent: 'center',
  },
  billIconBoxSettled: {
    backgroundColor: '#DCFCE7',
  },
  billTitleCol: {
    flex: 1,
  },
  billTitle: {
    fontSize: 15,
    fontFamily: 'BeVietnamPro_700Bold',
    color: '#1F2937',
  },
  billMeta: {
    fontSize: 12,
    fontFamily: 'BeVietnamPro_500Medium',
    color: '#6B7280',
    marginTop: 2,
  },
  billBottom: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: '#F5ECE2',
  },
  billTotal: {
    fontSize: 16,
    fontFamily: 'BeVietnamPro_800ExtraBold',
    color: '#FF6B35',
    fontVariant: ['tabular-nums'],
  },
  billTotalSettled: {
    color: '#047857',
  },
  billProgressBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  billBadgesCol: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flexWrap: 'wrap',
    justifyContent: 'flex-end',
  },
  billPendingConfirmBadge: {
    borderRadius: 999,
    backgroundColor: '#FEF3C7',
    borderWidth: 1,
    borderColor: '#FCD34D',
    paddingHorizontal: 9,
    paddingVertical: 3,
  },
  billPendingConfirmText: {
    fontSize: 11,
    fontFamily: 'BeVietnamPro_700Bold',
    color: '#B45309',
  },
  billProgressBadgeSettled: {
    backgroundColor: '#ECFDF5',
  },
  billProgressBadgePending: {
    backgroundColor: '#FFF0EA',
  },
  billProgressText: {
    fontSize: 11,
    fontFamily: 'BeVietnamPro_700Bold',
  },
  billProgressTextSettled: {
    color: '#10B981',
  },
  billProgressTextPending: {
    color: '#FF6B35',
  },
  billProgressTrack: {
    height: 5,
    borderRadius: 999,
    backgroundColor: '#F3EAE0',
    marginTop: 10,
    overflow: 'hidden',
  },
  billProgressFill: {
    height: '100%',
    borderRadius: 999,
    backgroundColor: '#10B981',
  },
});
