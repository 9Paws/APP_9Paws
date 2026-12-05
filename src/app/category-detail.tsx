import React, { useMemo, useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { ArrowLeft } from 'lucide-react-native';

import { useFinanceStore } from '@/stores/finance.store';
import {
  formatCompactVnd,
  formatDisplayDate,
  formatMonthName,
  formatShortMonth,
  formatVnd,
  parseDateKey,
} from '@/lib/format';
import { CategoryIcon } from '@/components/ui/CategoryIcon';
import { MiuMiuTip } from '@/components/ui/MiuMiuTip';
import { TransactionRow } from '@/components/history/TransactionRow';

export default function CategoryDetailScreen() {
  const router = useRouter();
  const { t, i18n } = useTranslation();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{
    categoryId?: string;
    year?: string;
    month?: string;
  }>();

  const categories = useFinanceStore((s) => s.categories);
  const transactions = useFinanceStore((s) => s.transactions);
  const budgets = useFinanceStore((s) => s.budgets);

  const now = new Date();
  const year = params.year ? Number.parseInt(params.year, 10) || now.getFullYear() : now.getFullYear();
  const month = params.month ? Number.parseInt(params.month, 10) || now.getMonth() : now.getMonth();
  const category = categories.find((c) => c.id === params.categoryId) ?? categories[0];

  const [filterMode, setFilterMode] = useState<'all' | 'large'>('all');

  const monthTransactions = useMemo(() => {
    return transactions
      .filter((tx) => {
        const d = parseDateKey(tx.date);
        return (
          tx.categoryId === category?.id &&
          d.getFullYear() === year &&
          d.getMonth() === month
        );
      })
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }, [transactions, category?.id, year, month]);

  const totalSpent = useMemo(
    () => monthTransactions.reduce((sum, tx) => sum + tx.amount, 0),
    [monthTransactions],
  );

  const categoryBudget = budgets.find((b) => b.categoryId === category?.id);
  const budgetLimit = categoryBudget?.limit ?? 0;
  const remaining = budgetLimit > 0 ? budgetLimit - totalSpent : 0;
  const ratio = budgetLimit > 0 ? totalSpent / budgetLimit : 0;

  const statusInfo = useMemo(() => {
    if (budgetLimit <= 0) {
      return { label: t('categoryDetail.statusNoLimit'), bg: '#FAF5EE', text: '#6B7280' };
    }
    if (remaining < 0) {
      return { label: t('categoryDetail.statusOver'), bg: '#FEF2F2', text: '#EF4444' };
    }
    if (ratio >= 0.8) {
      return { label: t('categoryDetail.statusWarning'), bg: '#FFFBEB', text: '#D97706' };
    }
    return { label: t('categoryDetail.statusOk'), bg: '#ECFDF5', text: '#10B981' };
  }, [budgetLimit, remaining, ratio, t]);

  const trend6Months = useMemo(() => {
    const pts: { label: string; amount: number; active: boolean }[] = [];
    for (let offset = 5; offset >= 0; offset--) {
      const target = new Date(year, month - offset, 1);
      const y = target.getFullYear();
      const m = target.getMonth();
      const amount = transactions
        .filter((tx) => {
          const d = parseDateKey(tx.date);
          return (
            tx.categoryId === category?.id &&
            d.getFullYear() === y &&
            d.getMonth() === m
          );
        })
        .reduce((sum, tx) => sum + tx.amount, 0);
      pts.push({
        label: formatShortMonth(m, i18n.language),
        amount,
        active: offset === 0,
      });
    }
    return pts;
  }, [transactions, category?.id, year, month, i18n.language]);

  const maxTrend = Math.max(1, ...trend6Months.map((p) => p.amount));

  const displayedList = useMemo(() => {
    if (filterMode === 'large') {
      return monthTransactions.filter((tx) => tx.amount >= 100_000);
    }
    return monthTransactions;
  }, [monthTransactions, filterMode]);

  const groupedByDate = useMemo(() => {
    const map = new Map<string, typeof displayedList>();
    for (const tx of displayedList) {
      const list = map.get(tx.date) ?? [];
      list.push(tx);
      map.set(tx.date, list);
    }
    return Array.from(map.entries());
  }, [displayedList]);

  const miuHint = useMemo(() => {
    const categoryName = category?.name ?? t('overview.other');
    if (monthTransactions.length === 0) {
      return t('categoryDetail.tipEmpty', {
        month: formatMonthName(month, i18n.language, true),
        category: categoryName,
      });
    }
    if (budgetLimit > 0 && remaining < 0) {
      return t('categoryDetail.tipOver', {
        category: categoryName,
        amount: formatVnd(Math.abs(remaining)),
      });
    }
    return t('categoryDetail.tipSummary', {
      count: monthTransactions.length,
      category: categoryName,
      month: formatMonthName(month, i18n.language),
    });
  }, [monthTransactions.length, month, category?.name, budgetLimit, remaining, t, i18n.language]);

  return (
    <View style={[styles.screen, { paddingTop: insets.top }]}>
      {/* Header */}
      <View style={styles.header}>
        <Pressable
          onPress={() => router.back()}
          hitSlop={8}
          style={styles.backBtn}
          accessibilityRole="button"
        >
          <ArrowLeft size={20} color="#1F2937" />
        </Pressable>

        {category ? (
          <CategoryIcon icon={category.icon} color={category.color} size={36} />
        ) : null}

        <View style={styles.headerTextCol}>
          <Text style={styles.headerTitle} numberOfLines={1}>
            {category?.name ?? t('overview.other')}
          </Text>
          <Text style={styles.headerSub}>
            {t('categoryDetail.monthlyTitle', {
              month: formatMonthName(month, i18n.language, true),
            })}
          </Text>
        </View>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[
          styles.scrollContent,
          { paddingBottom: Math.max(insets.bottom, 24) },
        ]}
      >
        {/* Hero Card */}
        <View style={styles.heroCard}>
          <Text style={styles.heroAmount}>{formatVnd(totalSpent)}</Text>

          {/* 6-Month Mini Trend Bars */}
          <View style={styles.miniChartRow}>
            {trend6Months.map((pt) => {
              const barH = pt.amount > 0 ? Math.max(12, Math.round((pt.amount / maxTrend) * 68)) : 6;
              return (
                <View key={pt.label} style={styles.miniBarCol}>
                  <Text style={styles.miniBarVal} numberOfLines={1}>
                    {pt.amount > 0 ? formatCompactVnd(pt.amount).replace(' ₫', '') : ''}
                  </Text>
                  <View
                    style={[
                      styles.miniBar,
                      {
                        height: barH,
                        backgroundColor: pt.active
                          ? category?.color ?? '#FF6B35'
                          : '#E3E8FF',
                      },
                    ]}
                  />
                  <Text style={styles.miniBarLabel}>{pt.label}</Text>
                </View>
              );
            })}
          </View>

          {/* Budget Status */}
          <View style={styles.budgetRow}>
            <View>
              <Text style={styles.budgetLabel}>
                {t('categoryDetail.budgetLabel', {
                  amount: budgetLimit > 0 ? formatVnd(budgetLimit) : t('categoryDetail.notSet'),
                })}
              </Text>
              {budgetLimit > 0 ? (
                <Text style={styles.budgetRemainText}>
                  {remaining >= 0
                    ? t('categoryDetail.remainingLabel')
                    : t('categoryDetail.exceededLabel')}
                  <Text style={{ color: remaining >= 0 ? '#10B981' : '#EF4444' }}>
                    {formatVnd(Math.abs(remaining))}
                  </Text>
                </Text>
              ) : null}
            </View>

            <View style={[styles.statusBadge, { backgroundColor: statusInfo.bg }]}>
              <Text style={[styles.statusBadgeText, { color: statusInfo.text }]}>
                {statusInfo.label}
              </Text>
            </View>
          </View>
        </View>

        <View style={styles.tipWrap}>
          <MiuMiuTip content={miuHint} />
        </View>

        {/* Filter Tabs */}
        <View style={styles.filterRow}>
          <Pressable
            onPress={() => setFilterMode('all')}
            style={[styles.filterPill, filterMode === 'all' && styles.filterPillActive]}
          >
            <Text
              style={[
                styles.filterText,
                filterMode === 'all' && styles.filterTextActive,
              ]}
            >
              {t('categoryDetail.allTx', { count: monthTransactions.length })}
            </Text>
          </Pressable>

          <Pressable
            onPress={() => setFilterMode('large')}
            style={[styles.filterPill, filterMode === 'large' && styles.filterPillActive]}
          >
            <Text
              style={[
                styles.filterText,
                filterMode === 'large' && styles.filterTextActive,
              ]}
            >
              {t('categoryDetail.largeTx')}
            </Text>
          </Pressable>
        </View>

        {/* Grouped Transactions */}
        {groupedByDate.length === 0 ? (
          <View style={styles.emptyCard}>
            <Text style={styles.emptyText}>{t('categoryDetail.empty')}</Text>
          </View>
        ) : (
          <View style={styles.groupList}>
            {groupedByDate.map(([dateKey, items]) => (
              <View key={dateKey} style={styles.dateGroup}>
                <Text style={styles.dateGroupTitle}>{formatDisplayDate(dateKey)}</Text>
                <View style={styles.dateItems}>
                  {items.map((tx) => (
                    <TransactionRow
                      key={tx.id}
                      item={tx}
                      category={category}
                      onPress={() =>
                        router.push({
                          pathname: '/edit-transaction',
                          params: { id: tx.id },
                        })
                      }
                    />
                  ))}
                </View>
              </View>
            ))}
          </View>
        )}
      </ScrollView>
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
    gap: 10,
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  backBtn: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#F3EAE0',
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTextCol: {
    flex: 1,
  },
  headerTitle: {
    fontSize: 17,
    fontFamily: 'BeVietnamPro_800ExtraBold',
    color: '#1F2937',
  },
  headerSub: {
    fontSize: 12,
    fontFamily: 'BeVietnamPro_500Medium',
    color: '#6B7280',
  },
  scrollContent: {
    paddingHorizontal: 16,
    paddingTop: 6,
  },
  heroCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    padding: 16,
    borderWidth: 1,
    borderColor: '#F3EAE0',
    marginBottom: 14,
  },
  heroAmount: {
    fontSize: 26,
    fontFamily: 'BeVietnamPro_800ExtraBold',
    color: '#1F2937',
    marginBottom: 14,
  },
  miniChartRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    height: 108,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#F5ECE2',
    marginBottom: 12,
  },
  miniBarCol: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'flex-end',
  },
  miniBarVal: {
    fontSize: 9,
    fontFamily: 'BeVietnamPro_700Bold',
    color: '#6B7280',
    marginBottom: 4,
  },
  miniBar: {
    width: 24,
    borderRadius: 8,
  },
  miniBarLabel: {
    fontSize: 11,
    fontFamily: 'BeVietnamPro_700Bold',
    color: '#6B7280',
    marginTop: 6,
  },
  budgetRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  budgetLabel: {
    fontSize: 12,
    fontFamily: 'BeVietnamPro_600SemiBold',
    color: '#4B5563',
  },
  budgetRemainText: {
    fontSize: 12,
    fontFamily: 'BeVietnamPro_700Bold',
    color: '#1F2937',
    marginTop: 2,
  },
  statusBadge: {
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 5,
  },
  statusBadgeText: {
    fontSize: 11,
    fontFamily: 'BeVietnamPro_700Bold',
  },
  tipWrap: {
    marginBottom: 16,
  },
  filterRow: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 14,
  },
  filterPill: {
    flex: 1,
    borderRadius: 14,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#EDE3D6',
    paddingVertical: 10,
    alignItems: 'center',
  },
  filterPillActive: {
    backgroundColor: '#FFF0EA',
    borderColor: '#FF6B35',
  },
  filterText: {
    fontSize: 12,
    fontFamily: 'BeVietnamPro_700Bold',
    color: '#6B7280',
  },
  filterTextActive: {
    color: '#FF6B35',
  },
  emptyCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 24,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#F3EAE0',
  },
  emptyText: {
    fontSize: 13,
    fontFamily: 'BeVietnamPro_600SemiBold',
    color: '#6B7280',
  },
  groupList: {
    gap: 14,
  },
  dateGroup: {
    gap: 8,
  },
  dateGroupTitle: {
    fontSize: 12,
    fontFamily: 'BeVietnamPro_700Bold',
    color: '#6B7280',
    paddingHorizontal: 4,
  },
  dateItems: {
    gap: 8,
  },
});