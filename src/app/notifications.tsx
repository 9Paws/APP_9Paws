import React, { useCallback, useEffect, useMemo, useState } from 'react';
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
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import {
  AlertTriangle,
  ArrowLeft,
  BellOff,
  BellRing,
  Check,
  CheckCheck,
  LogIn,
  Repeat,
  Sparkles,
  X,
} from 'lucide-react-native';

import { useAuthStore } from '@/stores/auth.store';
import { useToastStore } from '@/stores/toast.store';
import { useNetworkStatus } from '@/hooks/useNetworkStatus';
import { useResponsive } from '@/hooks/useResponsive';
import { notificationApiService } from '@/services/notification-api.service';
import { pullServerDataToLocal } from '@/lib/cloud-sync';
import { formatVnd, getFriendlyDateLabel } from '@/lib/format';
import type { NotificationResponse, NotificationTypeApi } from '@/types/notification';
import { OfflineRequired } from '@/components/ui/OfflineRequired';

type FilterTab = 'all' | 'unread';

function getNotificationVisual(type: NotificationTypeApi) {
  switch (type) {
    case 'RECURRING_DUE':
      return {
        bg: '#FFF0EA',
        color: '#FF6B35',
        Icon: Repeat,
      };
    case 'BUDGET_ALERT':
      return {
        bg: '#FEF2F2',
        color: '#EF4444',
        Icon: AlertTriangle,
      };
    case 'DAILY_REMINDER':
      return {
        bg: '#EFF6FF',
        color: '#2563EB',
        Icon: BellRing,
      };
    case 'SYSTEM':
    default:
      return {
        bg: '#F3E8FF',
        color: '#7C3AED',
        Icon: Sparkles,
      };
  }
}

export default function NotificationsScreen() {
  const router = useRouter();
  const { t, i18n } = useTranslation();
  const insets = useSafeAreaInsets();
  const { isTablet, maxContentWidth, horizontalPadding } = useResponsive();
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const showToast = useToastStore((s) => s.showToast);
  const { isOffline, refresh: refreshNetwork } = useNetworkStatus();

  const [filter, setFilter] = useState<FilterTab>('all');
  const [items, setItems] = useState<NotificationResponse[]>([]);
  const [page, setPage] = useState(0);
  const [hasMore, setHasMore] = useState(true);
  const [isLoading, setIsLoading] = useState(isAuthenticated);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [loadError, setLoadError] = useState(false);
  const [actionBusyId, setActionBusyId] = useState<string | null>(null);
  const [isMarkingAll, setIsMarkingAll] = useState(false);

  const loadPage = useCallback(
    async (targetPage: number, mode: 'initial' | 'refresh' | 'more') => {
      if (!isAuthenticated || isOffline) {
        setIsLoading(false);
        return;
      }
      if (mode === 'initial') setIsLoading(true);
      if (mode === 'refresh') setIsRefreshing(true);
      if (mode === 'more') setIsLoadingMore(true);
      if (mode !== 'more') setLoadError(false);

      try {
        const res = await notificationApiService.list({ page: targetPage, size: 20 });
        const payload = res.data;
        const incoming = payload?.items ?? [];
        setItems((prev) => (targetPage === 0 ? incoming : [...prev, ...incoming]));
        setPage(targetPage);
        setHasMore(Boolean(payload && !payload.last && incoming.length > 0));
      } catch {
        if (targetPage === 0) {
          setLoadError(true);
        }
      } finally {
        setIsLoading(false);
        setIsRefreshing(false);
        setIsLoadingMore(false);
      }
    },
    [isAuthenticated, isOffline],
  );

  useEffect(() => {
    const timer = setTimeout(() => {
      void loadPage(0, 'initial');
    }, 0);
    return () => clearTimeout(timer);
  }, [loadPage]);

  const unreadCount = useMemo(
    () => items.filter((n) => !n.isRead).length,
    [items],
  );

  const displayedItems = useMemo(
    () => (filter === 'unread' ? items.filter((n) => !n.isRead) : items),
    [filter, items],
  );

  const handleMarkRead = useCallback(
    async (item: NotificationResponse) => {
      if (!item.isRead) {
        setItems((prev) =>
          prev.map((n) => (n.id === item.id ? { ...n, isRead: true } : n)),
        );
        void notificationApiService.markAsRead(item.id).catch(() => {});
      }
      if (item.type === 'BUDGET_ALERT') {
        router.push('/budget');
      }
    },
    [router],
  );

  const handleMarkAllRead = useCallback(async () => {
    if (isMarkingAll || unreadCount === 0) return;
    setIsMarkingAll(true);
    try {
      await notificationApiService.markAllAsRead();
      setItems((prev) => prev.map((n) => ({ ...n, isRead: true })));
      showToast({ type: 'success', message: t('notifications.markedAllRead') });
    } catch {
      showToast({ type: 'error', message: t('common.error') });
    } finally {
      setIsMarkingAll(false);
    }
  }, [isMarkingAll, showToast, t, unreadCount]);

  const handleConfirmRecurring = useCallback(
    async (id: string) => {
      if (actionBusyId) return;
      setActionBusyId(id);
      try {
        const res = await notificationApiService.confirmRecurring(id);
        const updated = res.data;
        setItems((prev) =>
          prev.map((n) =>
            n.id === id
              ? updated ?? { ...n, isRead: true, actionStatus: 'CONFIRMED' }
              : n,
          ),
        );
        showToast({ type: 'success', message: t('notifications.confirmSuccess') });
        void pullServerDataToLocal().catch(() => {});
      } catch {
        showToast({ type: 'error', message: t('common.error') });
      } finally {
        setActionBusyId(null);
      }
    },
    [actionBusyId, showToast, t],
  );

  const handleSkipRecurring = useCallback(
    async (id: string) => {
      if (actionBusyId) return;
      setActionBusyId(id);
      try {
        const res = await notificationApiService.skipRecurring(id);
        const updated = res.data;
        setItems((prev) =>
          prev.map((n) =>
            n.id === id
              ? updated ?? { ...n, isRead: true, actionStatus: 'SKIPPED' }
              : n,
          ),
        );
        showToast({ type: 'info', message: t('notifications.skipSuccess') });
      } catch {
        showToast({ type: 'error', message: t('common.error') });
      } finally {
        setActionBusyId(null);
      }
    },
    [actionBusyId, showToast, t],
  );

  const handleRetryOffline = useCallback(async () => {
    const status = await refreshNetwork();
    if (!status.isOffline) {
      await loadPage(0, 'initial');
    }
  }, [loadPage, refreshNetwork]);

  const renderItem = useCallback(
    ({ item }: { item: NotificationResponse }) => {
      const visual = getNotificationVisual(item.type);
      const IconComponent = visual.Icon;
      const dateKey = item.createdAt.slice(0, 10);
      const timeStr = item.createdAt.length >= 16 ? item.createdAt.slice(11, 16) : '';
      const isPendingRecurring =
        item.type === 'RECURRING_DUE' && item.actionStatus === 'PENDING';
      const isBusy = actionBusyId === item.id;

      return (
        <Pressable
          onPress={() => void handleMarkRead(item)}
          style={[styles.card, !item.isRead && styles.cardUnread]}
          accessibilityRole="button"
        >
          <View style={styles.cardRow}>
            <View style={[styles.iconCircle, { backgroundColor: visual.bg }]}>
              <IconComponent size={19} color={visual.color} strokeWidth={2.2} />
            </View>

            <View style={styles.cardBody}>
              <View style={styles.cardTopRow}>
                <Text style={styles.cardTitle} numberOfLines={2}>
                  {item.title}
                </Text>
                {!item.isRead ? <View style={styles.unreadDot} /> : null}
              </View>

              <Text style={styles.cardContent}>{item.content}</Text>

              {typeof item.estimatedAmount === 'number' && item.estimatedAmount > 0 ? (
                <Text style={styles.amountPillText}>
                  {formatVnd(item.estimatedAmount)}
                </Text>
              ) : null}

              <Text style={styles.cardTime}>
                {dateKey ? getFriendlyDateLabel(dateKey, timeStr, i18n.language) : ''}
              </Text>

              {isPendingRecurring ? (
                <View style={styles.actionRow}>
                  <Pressable
                    onPress={() => void handleConfirmRecurring(item.id)}
                    disabled={isBusy}
                    style={styles.confirmBtn}
                    accessibilityRole="button"
                  >
                    {isBusy ? (
                      <ActivityIndicator size="small" color="#FFFFFF" />
                    ) : (
                      <>
                        <Check size={14} color="#FFFFFF" strokeWidth={2.6} />
                        <Text style={styles.confirmBtnText}>
                          {t('notifications.confirmBtn')}
                        </Text>
                      </>
                    )}
                  </Pressable>

                  <Pressable
                    onPress={() => void handleSkipRecurring(item.id)}
                    disabled={isBusy}
                    style={styles.skipBtn}
                    accessibilityRole="button"
                  >
                    <X size={14} color="#4B5563" strokeWidth={2.4} />
                    <Text style={styles.skipBtnText}>
                      {t('notifications.skipBtn')}
                    </Text>
                  </Pressable>
                </View>
              ) : item.type === 'RECURRING_DUE' && item.actionStatus ? (
                <View
                  style={[
                    styles.statusChip,
                    item.actionStatus === 'CONFIRMED'
                      ? styles.statusChipConfirmed
                      : styles.statusChipSkipped,
                  ]}
                >
                  <Text
                    style={[
                      styles.statusChipText,
                      item.actionStatus === 'CONFIRMED'
                        ? styles.statusChipTextConfirmed
                        : styles.statusChipTextSkipped,
                    ]}
                  >
                    {item.actionStatus === 'CONFIRMED'
                      ? t('notifications.statusConfirmed')
                      : t('notifications.statusSkipped')}
                  </Text>
                </View>
              ) : null}
            </View>
          </View>
        </Pressable>
      );
    },
    [
      actionBusyId,
      handleConfirmRecurring,
      handleMarkRead,
      handleSkipRecurring,
      i18n.language,
      t,
    ],
  );

  if (isAuthenticated && isOffline && !isLoading) {
    return (
      <View style={[styles.screen, { paddingTop: insets.top }]}>
        <OfflineRequired
          title={t('offline.title')}
          message={t('notifications.offlineMessage')}
          retryLabel={t('offline.retry')}
          onRetry={() => void handleRetryOffline()}
          isRetrying={isLoading}
        />
      </View>
    );
  }

  return (
    <View style={[styles.screen, { paddingTop: insets.top }]}>
      {/* Header */}
      <View style={styles.header}>
        <Pressable
          onPress={() => router.back()}
          hitSlop={8}
          style={styles.backBtn}
          accessibilityRole="button"
          accessibilityLabel={t('addTx.back')}
        >
          <ArrowLeft size={20} color="#1F2937" />
        </Pressable>

        <View style={styles.headerTitleCol}>
          <Text style={styles.headerTitle} numberOfLines={1}>
            {t('notifications.title')}
          </Text>
          <Text style={styles.headerSub} numberOfLines={1}>
            {t('notifications.subtitle')}
          </Text>
        </View>

        <View style={styles.headerActions}>
          <Pressable
            onPress={() => router.push('/recurring-transactions')}
            hitSlop={6}
            style={styles.headerIconBtn}
            accessibilityRole="button"
            accessibilityLabel={t('overview.recurringA11y')}
          >
            <Repeat size={18} color="#FF6B35" strokeWidth={2.2} />
          </Pressable>

          {isAuthenticated && unreadCount > 0 ? (
            <Pressable
              onPress={() => void handleMarkAllRead()}
              disabled={isMarkingAll}
              hitSlop={6}
              style={styles.headerIconBtn}
              accessibilityRole="button"
              accessibilityLabel={t('notifications.markAllRead')}
            >
              {isMarkingAll ? (
                <ActivityIndicator size="small" color="#FF6B35" />
              ) : (
                <CheckCheck size={18} color="#10B981" strokeWidth={2.2} />
              )}
            </Pressable>
          ) : null}
        </View>
      </View>

      {!isAuthenticated ? (
        <View
          style={[
            styles.guestWrap,
            { paddingHorizontal: horizontalPadding },
            isTablet && { maxWidth: maxContentWidth, alignSelf: 'center', width: '100%' },
          ]}
        >
          <View style={styles.emptyCard}>
            <View style={styles.emptyIconCircle}>
              <BellOff size={28} color="#FF6B35" />
            </View>
            <Text style={styles.emptyTitle}>{t('notifications.guestTitle')}</Text>
            <Text style={styles.emptyDesc}>{t('notifications.guestMessage')}</Text>

            <Pressable
              onPress={() => router.push('/(auth)/login')}
              style={styles.primaryCta}
              accessibilityRole="button"
            >
              <LogIn size={16} color="#FFFFFF" strokeWidth={2.4} />
              <Text style={styles.primaryCtaText}>{t('tabs.loginButton')}</Text>
            </Pressable>

            <Pressable
              onPress={() => router.push('/recurring-transactions')}
              style={styles.secondaryCta}
              accessibilityRole="button"
            >
              <Repeat size={15} color="#FF6B35" strokeWidth={2.2} />
              <Text style={styles.secondaryCtaText}>
                {t('notifications.openRecurring')}
              </Text>
            </Pressable>
          </View>
        </View>
      ) : (
        <FlatList
          data={displayedItems}
          keyExtractor={(item) => item.id}
          renderItem={renderItem}
          showsVerticalScrollIndicator={false}
          onEndReached={() => {
            if (hasMore && !isLoadingMore && !isLoading) {
              void loadPage(page + 1, 'more');
            }
          }}
          onEndReachedThreshold={0.35}
          refreshControl={
            <RefreshControl
              refreshing={isRefreshing}
              onRefresh={() => void loadPage(0, 'refresh')}
              tintColor="#FF6B35"
              colors={['#FF6B35']}
            />
          }
          ListHeaderComponent={
            <View style={styles.filterBar}>
              <Pressable
                onPress={() => setFilter('all')}
                style={[styles.filterTab, filter === 'all' && styles.filterTabActive]}
                accessibilityRole="tab"
                accessibilityState={{ selected: filter === 'all' }}
              >
                <Text
                  style={[
                    styles.filterTabText,
                    filter === 'all' && styles.filterTabTextActive,
                  ]}
                >
                  {t('notifications.filterAll')}
                </Text>
              </Pressable>

              <Pressable
                onPress={() => setFilter('unread')}
                style={[styles.filterTab, filter === 'unread' && styles.filterTabActive]}
                accessibilityRole="tab"
                accessibilityState={{ selected: filter === 'unread' }}
              >
                <Text
                  style={[
                    styles.filterTabText,
                    filter === 'unread' && styles.filterTabTextActive,
                  ]}
                >
                  {t('notifications.filterUnread', { count: unreadCount })}
                </Text>
              </Pressable>
            </View>
          }
          ListEmptyComponent={
            isLoading ? (
              <View style={styles.emptyCard}>
                <ActivityIndicator color="#FF6B35" />
              </View>
            ) : loadError ? (
              <View style={styles.emptyCard}>
                <Text style={styles.emptyTitle}>{t('common.error')}</Text>
                <Text style={styles.emptyDesc}>{t('notifications.loadError')}</Text>
                <Pressable
                  onPress={() => void loadPage(0, 'initial')}
                  style={styles.primaryCta}
                  accessibilityRole="button"
                >
                  <Text style={styles.primaryCtaText}>{t('offline.retry')}</Text>
                </Pressable>
              </View>
            ) : (
              <View style={styles.emptyCard}>
                <View style={styles.emptyIconCircle}>
                  <BellOff size={28} color="#FF6B35" />
                </View>
                <Text style={styles.emptyTitle}>
                  {filter === 'unread'
                    ? t('notifications.emptyUnreadTitle')
                    : t('notifications.emptyTitle')}
                </Text>
                <Text style={styles.emptyDesc}>
                  {filter === 'unread'
                    ? t('notifications.emptyUnreadDesc')
                    : t('notifications.emptyDesc')}
                </Text>
              </View>
            )
          }
          ListFooterComponent={
            isLoadingMore ? (
              <View style={styles.footerLoader}>
                <ActivityIndicator size="small" color="#FF6B35" />
              </View>
            ) : undefined
          }
          ItemSeparatorComponent={() => <View style={styles.separator} />}
          contentContainerStyle={[
            styles.listContent,
            {
              paddingHorizontal: horizontalPadding,
              paddingBottom: Math.max(insets.bottom, 20),
            },
            isTablet && {
              maxWidth: maxContentWidth,
              alignSelf: 'center',
              width: '100%',
            },
          ]}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: '#FDF8F2',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#F3EAE0',
    gap: 10,
  },
  backBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#FAF5EE',
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitleCol: {
    flex: 1,
    minWidth: 0,
  },
  headerTitle: {
    fontSize: 17,
    fontFamily: 'BeVietnamPro_800ExtraBold',
    color: '#1F2937',
  },
  headerSub: {
    fontSize: 11.5,
    fontFamily: 'BeVietnamPro_500Medium',
    color: '#6B7280',
    marginTop: 1,
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  headerIconBtn: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: '#FAF5EE',
    borderWidth: 1,
    borderColor: '#F3EAE0',
    alignItems: 'center',
    justifyContent: 'center',
  },
  listContent: {
    paddingTop: 14,
  },
  filterBar: {
    flexDirection: 'row',
    backgroundColor: '#F5EDE3',
    borderRadius: 16,
    padding: 4,
    marginBottom: 14,
  },
  filterTab: {
    flex: 1,
    paddingVertical: 9,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  filterTabActive: {
    backgroundColor: '#FFFFFF',
  },
  filterTabText: {
    fontSize: 12.5,
    fontFamily: 'BeVietnamPro_600SemiBold',
    color: '#6B7280',
  },
  filterTabTextActive: {
    color: '#FF6B35',
    fontFamily: 'BeVietnamPro_800ExtraBold',
  },
  separator: {
    height: 10,
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 14,
    borderWidth: 1,
    borderColor: '#F3EAE0',
  },
  cardUnread: {
    backgroundColor: '#FFFBF7',
    borderColor: '#FFD6C4',
  },
  cardRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
  },
  iconCircle: {
    width: 42,
    height: 42,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardBody: {
    flex: 1,
    minWidth: 0,
  },
  cardTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  cardTitle: {
    flex: 1,
    fontSize: 14,
    fontFamily: 'BeVietnamPro_700Bold',
    color: '#1F2937',
  },
  unreadDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#FF6B35',
  },
  cardContent: {
    marginTop: 4,
    fontSize: 12.5,
    fontFamily: 'BeVietnamPro_400Regular',
    color: '#4B5563',
    lineHeight: 18,
  },
  amountPillText: {
    marginTop: 6,
    fontSize: 13,
    fontFamily: 'BeVietnamPro_800ExtraBold',
    color: '#FF6B35',
  },
  cardTime: {
    marginTop: 6,
    fontSize: 11,
    fontFamily: 'BeVietnamPro_500Medium',
    color: '#9CA3AF',
  },
  actionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 10,
  },
  confirmBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#FF6B35',
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 9,
    minHeight: 38,
  },
  confirmBtnText: {
    fontSize: 12,
    fontFamily: 'BeVietnamPro_700Bold',
    color: '#FFFFFF',
  },
  skipBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#F3F4F6',
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 9,
    minHeight: 38,
  },
  skipBtnText: {
    fontSize: 12,
    fontFamily: 'BeVietnamPro_700Bold',
    color: '#4B5563',
  },
  statusChip: {
    alignSelf: 'flex-start',
    marginTop: 8,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  statusChipConfirmed: {
    backgroundColor: '#ECFDF5',
  },
  statusChipSkipped: {
    backgroundColor: '#F3F4F6',
  },
  statusChipText: {
    fontSize: 11,
    fontFamily: 'BeVietnamPro_700Bold',
  },
  statusChipTextConfirmed: {
    color: '#059669',
  },
  statusChipTextSkipped: {
    color: '#6B7280',
  },
  guestWrap: {
    flex: 1,
    justifyContent: 'center',
  },
  emptyCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    padding: 26,
    borderWidth: 1,
    borderColor: '#F3EAE0',
    alignItems: 'center',
  },
  emptyIconCircle: {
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
    marginTop: 6,
    fontSize: 13,
    fontFamily: 'BeVietnamPro_400Regular',
    color: '#6B7280',
    textAlign: 'center',
    lineHeight: 19,
  },
  primaryCta: {
    marginTop: 18,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderRadius: 999,
    backgroundColor: '#FF6B35',
    paddingHorizontal: 22,
    paddingVertical: 12,
    minHeight: 44,
  },
  primaryCtaText: {
    fontSize: 13,
    fontFamily: 'BeVietnamPro_800ExtraBold',
    color: '#FFFFFF',
  },
  secondaryCta: {
    marginTop: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    borderRadius: 999,
    backgroundColor: '#FFF0EA',
    borderWidth: 1,
    borderColor: '#FFD6C4',
    paddingHorizontal: 18,
    paddingVertical: 11,
    minHeight: 44,
  },
  secondaryCtaText: {
    fontSize: 12.5,
    fontFamily: 'BeVietnamPro_700Bold',
    color: '#FF6B35',
  },
  footerLoader: {
    paddingVertical: 16,
    alignItems: 'center',
  },
});