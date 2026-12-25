import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Image } from 'expo-image';
import {
  ArrowDownLeft,
  ArrowUpRight,
  BarChart3,
  Bell,
  Calendar,
  ChevronLeft,
  ChevronRight,
  Eye,
  EyeOff,
  PieChart,
  QrCode,
  Sparkles,
} from 'lucide-react-native';

import { useAuthStore } from '@/stores/auth.store';
import { useFinanceStore, type TransactionItem } from '@/stores/finance.store';
import { useSettingsStore } from '@/stores/settings.store';
import { useUiStore } from '@/stores/ui.store';
import { useResponsive } from '@/hooks/useResponsive';
import {
  formatMonthName,
  formatMonthYear,
  formatShortMonth,
  formatVnd,
  isAtOrAfterCurrentMonth,
} from '@/lib/format';
import { CategoryIcon } from '@/components/ui/CategoryIcon';
import {
  SpendingDonutChart,
  TrendBarChart,
  type DonutSegment,
  type TrendBarPoint,
} from '@/components/overview/SpendingDonutChart';
import { BudgetRingCard } from '@/components/overview/BudgetRingCard';

const MIU_MIU_AVATAR = require('@/assets/images/miu-miu.webp');

type ChartTab = 'distribution' | 'trend';

export default function OverviewScreen() {
  const router = useRouter();
  const { t, i18n } = useTranslation();
  const insets = useSafeAreaInsets();
  const { horizontalPadding, floatingFabClearance } = useResponsive();
  const user = useAuthStore((s) => s.user);
  const transactions = useFinanceStore((s) => s.transactions);
  const categories = useFinanceStore((s) => s.categories);
  const budgets = useFinanceStore((s) => s.budgets);
  const isIncomeVisible = useUiStore((s) => s.isIncomeVisible);
  const toggleIncomeVisible = useUiStore((s) => s.toggleIncomeVisible);
  const isExpenseVisible = useUiStore((s) => s.isExpenseVisible);
  const toggleExpenseVisible = useUiStore((s) => s.toggleExpenseVisible);
  useSettingsStore((s) => s.currentCurrency);
  const resetCounterRef = useRef(0);
  const refreshTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (refreshTimerRef.current) {
        clearTimeout(refreshTimerRef.current);
      }
    };
  }, []);

  const now = new Date();
  const [selectedYear, setSelectedYear] = useState(now.getFullYear());
  const [selectedMonth, setSelectedMonth] = useState(now.getMonth());
  const [chartTab, setChartTab] = useState<ChartTab>('distribution');
  const [isRefreshing, setIsRefreshing] = useState(false);

  const firstName = useMemo(() => {
    const raw = user?.fullName?.trim();
    if (!raw) return t('overview.defaultName');
    const parts = raw.split(/\s+/);
    return parts[parts.length - 1] || t('overview.defaultName');
  }, [user?.fullName, t]);

  const isAtCurrentMonth = isAtOrAfterCurrentMonth(selectedYear, selectedMonth);

  const handleShiftMonth = (delta: number) => {
    if (delta > 0 && isAtCurrentMonth) return;
    const nextDate = new Date(selectedYear, selectedMonth + delta, 1);
    setSelectedYear(nextDate.getFullYear());
    setSelectedMonth(nextDate.getMonth());
  };

  const categoryMap = useMemo(
    () => new Map(categories.map((c) => [c.id, c])),
    [categories],
  );

  const txByMonth = useMemo(() => {
    const map = new Map<string, TransactionItem[]>();
    for (const tx of transactions) {
      const key = tx.date.slice(0, 7);
      const bucket = map.get(key);
      if (bucket) bucket.push(tx);
      else map.set(key, [tx]);
    }
    return map;
  }, [transactions]);

  const monthTransactions = useMemo(() => {
    const key = `${selectedYear}-${String(selectedMonth + 1).padStart(2, '0')}`;
    return txByMonth.get(key) ?? [];
  }, [txByMonth, selectedYear, selectedMonth]);

  const prevMonthExpense = useMemo(() => {
    const prev = new Date(selectedYear, selectedMonth - 1, 1);
    const key = `${prev.getFullYear()}-${String(prev.getMonth() + 1).padStart(2, '0')}`;
    const bucket = txByMonth.get(key) ?? [];
    let sum = 0;
    for (const tx of bucket) {
      if (tx.type === 'expense') sum += tx.amount;
    }
    return sum;
  }, [txByMonth, selectedYear, selectedMonth]);

  const { totalExpense, totalIncome, categoryBreakdown } = useMemo(() => {
    let exp = 0;
    let inc = 0;
    const byCat = new Map<string, number>();

    for (const tx of monthTransactions) {
      if (tx.type === 'expense') {
        exp += tx.amount;
        byCat.set(tx.categoryId, (byCat.get(tx.categoryId) ?? 0) + tx.amount);
      } else {
        inc += tx.amount;
      }
    }

    const breakdown = Array.from(byCat.entries())
      .map(([catId, amount]) => {
        const cat = categoryMap.get(catId);
        return {
          id: catId,
          name: cat?.name ?? t('overview.other'),
          icon: cat?.icon ?? 'Package',
          color: cat?.color ?? '#6B7280',
          amount,
          percentage: exp > 0 ? (amount / exp) * 100 : 0,
        };
      })
      .sort((a, b) => b.amount - a.amount);

    return { totalExpense: exp, totalIncome: inc, categoryBreakdown: breakdown };
  }, [monthTransactions, categoryMap, t]);

  const donutSegments: DonutSegment[] = useMemo(() => {
    if (categoryBreakdown.length <= 4) {
      return categoryBreakdown;
    }
    const top4 = categoryBreakdown.slice(0, 4);
    const restAmount = categoryBreakdown
      .slice(4)
      .reduce((sum, item) => sum + item.amount, 0);
    const restPct = totalExpense > 0 ? (restAmount / totalExpense) * 100 : 0;
    return [
      ...top4,
      {
        id: 'other-grouped',
        name: t('overview.other'),
        amount: restAmount,
        color: '#9CA3AF',
        percentage: restPct,
      },
    ];
  }, [categoryBreakdown, totalExpense, t]);

  const trendPoints: TrendBarPoint[] = useMemo(() => {
    const points: TrendBarPoint[] = [];
    for (let offset = 5; offset >= 0; offset--) {
      const target = new Date(selectedYear, selectedMonth - offset, 1);
      const y = target.getFullYear();
      const m = target.getMonth();
      const key = `${y}-${String(m + 1).padStart(2, '0')}`;
      const bucket = txByMonth.get(key) ?? [];
      let expense = 0;
      let income = 0;
      for (const tx of bucket) {
        if (tx.type === 'expense') expense += tx.amount;
        else income += tx.amount;
      }
      points.push({
        label: formatShortMonth(m, i18n.language),
        expense,
        income,
        isActive: offset === 0,
      });
    }
    return points;
  }, [txByMonth, selectedYear, selectedMonth, i18n.language]);

  const expenseDeltaPercent = useMemo(() => {
    if (prevMonthExpense <= 0) return totalExpense > 0 ? 100 : 0;
    return Math.round(((totalExpense - prevMonthExpense) / prevMonthExpense) * 1000) / 10;
  }, [totalExpense, prevMonthExpense]);

  const totalBudget = budgets.find((b) => b.categoryId === null);
  const foodBudget = budgets.find((b) => b.categoryId === 'exp-food');

  const foodSpent = useMemo(
    () =>
      monthTransactions
        .filter((tx) => tx.type === 'expense' && tx.categoryId === 'exp-food')
        .reduce((sum, tx) => sum + tx.amount, 0),
    [monthTransactions],
  );

  const onRefresh = React.useCallback(() => {
    setIsRefreshing(true);
    if (refreshTimerRef.current) {
      clearTimeout(refreshTimerRef.current);
    }
    refreshTimerRef.current = setTimeout(() => {
      refreshTimerRef.current = null;
      setIsRefreshing(false);
    }, 450);
  }, []);

  const handleOpenDefaultProfile = () => {
    resetCounterRef.current += 1;
    router.navigate({
      pathname: '/(tabs)/profile',
      params: { reset: String(resetCounterRef.current) },
    });
  };

  return (
    <View style={[styles.screen, { paddingTop: insets.top }]}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[
          styles.scrollContent,
          {
            paddingHorizontal: horizontalPadding,
            paddingBottom: Math.max(insets.bottom, 12) + floatingFabClearance,
          },
        ]}
        refreshControl={
          <RefreshControl
            refreshing={isRefreshing}
            onRefresh={onRefresh}
            tintColor="#FF6B35"
            colors={['#FF6B35']}
          />
        }
      >
        {/* Greeting Header */}
        <View style={styles.greetingHeader}>
          <View style={styles.greetingLeft}>
            <View style={styles.greetingTitleRow}>
              <Text style={styles.greetingTitle} numberOfLines={1}>
                {t('overview.greeting', { name: firstName })}
              </Text>
              <Sparkles size={16} color="#F59E0B" />
            </View>
            <Text style={styles.greetingSub}>{t('overview.subtitle')}</Text>
          </View>

          <View style={styles.headerActions}>
            <Pressable
              onPress={() => router.push('/recurring-transactions')}
              hitSlop={6}
              style={styles.headerIconBtn}
              accessibilityRole="button"
              accessibilityLabel={t('overview.recurringA11y')}
            >
              <Bell size={20} color="#4B5563" strokeWidth={2} />
            </Pressable>

            <Pressable
              onPress={handleOpenDefaultProfile}
              hitSlop={6}
              style={styles.avatarBtn}
              accessibilityRole="button"
              accessibilityLabel={t('overview.profileA11y')}
            >
              <Image
                source={user?.avatarUrl ? { uri: user.avatarUrl } : MIU_MIU_AVATAR}
                style={styles.avatarImage}
                contentFit="cover"
                cachePolicy="memory-disk"
              />
            </Pressable>
          </View>
        </View>

        {/* Main White Summary & Analytics Card */}
        <View style={styles.mainCard}>
          {/* Month Selector (future months disabled) */}
          <View style={styles.monthBar}>
            <Pressable
              onPress={() => handleShiftMonth(-1)}
              hitSlop={8}
              style={styles.monthBtn}
              accessibilityRole="button"
              accessibilityLabel={t('overview.prevMonth')}
            >
              <ChevronLeft size={20} color="#4B5563" />
            </Pressable>

            <View style={styles.monthPill}>
              <Calendar size={16} color="#FF6B35" />
              <Text
                style={styles.monthPillText}
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.85}
              >
                {formatMonthYear(selectedYear, selectedMonth, i18n.language)}
              </Text>
            </View>

            <Pressable
              onPress={() => handleShiftMonth(1)}
              disabled={isAtCurrentMonth}
              hitSlop={8}
              style={[styles.monthBtn, isAtCurrentMonth && styles.monthBtnDisabled]}
              accessibilityRole="button"
              accessibilityLabel={t('overview.nextMonth')}
            >
              <ChevronRight
                size={20}
                color={isAtCurrentMonth ? '#D1D5DB' : '#4B5563'}
              />
            </Pressable>
          </View>

          {/* Income / Expense Summary Cards */}
          <View style={styles.summaryRow}>
            <Pressable
              onPress={() =>
                router.push({ pathname: '/add-transaction', params: { type: 'expense' } })
              }
              style={styles.expenseCard}
              accessibilityRole="button"
              accessibilityLabel={t('overview.expense')}
            >
              <View style={styles.summaryCardTop}>
                <View style={styles.summaryLabelRow}>
                  <View style={styles.expenseDot} />
                  <Text style={styles.summaryLabel}>{t('overview.expense')}</Text>
                </View>
                <View style={styles.incomeCardActions}>
                  <Pressable
                    onPress={(e) => {
                      e.stopPropagation();
                      toggleExpenseVisible();
                    }}
                    hitSlop={10}
                    style={styles.incomeEyeBtn}
                    accessibilityRole="button"
                    accessibilityLabel={
                      isExpenseVisible ? t('overview.hideIncome') : t('overview.showIncome')
                    }
                  >
                    {isExpenseVisible ? (
                      <Eye size={15} color="#FF6B35" />
                    ) : (
                      <EyeOff size={15} color="#6B7280" />
                    )}
                  </Pressable>
                  <ArrowUpRight size={15} color="#EF4444" />
                </View>
              </View>
              <Text
                style={styles.expenseAmount}
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.78}
              >
                {isExpenseVisible ? formatVnd(totalExpense) : '••••••••'}
              </Text>
              {!isExpenseVisible ? (
                <Text style={styles.incomeSubText} numberOfLines={1}>
                  {t('overview.incomeHiddenHint')}
                </Text>
              ) : totalExpense === 0 && prevMonthExpense === 0 ? (
                <Text style={styles.incomeSubText} numberOfLines={1}>
                  {t('overview.tapToAddExpense', {
                    defaultValue: i18n.language.startsWith('vi')
                      ? 'Chạm để ghi chi tiêu'
                      : 'Tap to record expense',
                  })}
                </Text>
              ) : (
                <View style={styles.deltaRow}>
                  <View
                    style={[
                      styles.deltaBadge,
                      {
                        backgroundColor:
                          expenseDeltaPercent > 0
                            ? '#FF6B35'
                            : expenseDeltaPercent < 0
                              ? '#10B981'
                              : '#9CA3AF',
                      },
                    ]}
                  >
                    <Text style={styles.deltaBadgeText}>
                      {expenseDeltaPercent > 0
                        ? `+${expenseDeltaPercent}%`
                        : `${expenseDeltaPercent}%`}
                    </Text>
                  </View>
                  <Text style={styles.deltaSubText} numberOfLines={1}>
                    {t('overview.vsLastMonth', {
                      defaultValue: i18n.language.startsWith('vi')
                        ? 'so với tháng trước'
                        : 'vs last month',
                    })}
                  </Text>
                </View>
              )}
            </Pressable>

            <Pressable
              onPress={() =>
                router.push({ pathname: '/add-transaction', params: { type: 'income' } })
              }
              style={styles.incomeCard}
              accessibilityRole="button"
              accessibilityLabel={t('overview.income')}
            >
              <View style={styles.summaryCardTop}>
                <View style={styles.summaryLabelRow}>
                  <View style={styles.incomeDot} />
                  <Text style={styles.summaryLabel}>{t('overview.income')}</Text>
                </View>
                <View style={styles.incomeCardActions}>
                  <Pressable
                    onPress={(e) => {
                      e.stopPropagation();
                      toggleIncomeVisible();
                    }}
                    hitSlop={10}
                    style={styles.incomeEyeBtn}
                    accessibilityRole="button"
                    accessibilityLabel={
                      isIncomeVisible ? t('overview.hideIncome') : t('overview.showIncome')
                    }
                  >
                    {isIncomeVisible ? (
                      <Eye size={15} color="#059669" />
                    ) : (
                      <EyeOff size={15} color="#6B7280" />
                    )}
                  </Pressable>
                  <ArrowDownLeft size={15} color="#10B981" />
                </View>
              </View>
              <Text
                style={styles.incomeAmount}
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.78}
              >
                {isIncomeVisible ? formatVnd(totalIncome) : '••••••••'}
              </Text>
              <Text style={styles.incomeSubText} numberOfLines={1}>
                {!isIncomeVisible
                  ? t('overview.incomeHiddenHint')
                  : totalIncome > totalExpense
                    ? t('overview.surplusHint')
                    : t('overview.tapToAddIncome')}
              </Text>
            </Pressable>
          </View>

          {/* Quét mã QR thanh toán */}
          <Pressable
            onPress={() => router.push('/qr-scanner')}
            style={styles.qrBanner}
            accessibilityRole="button"
            accessibilityLabel={t('overview.scanQrTitle')}
          >
            <View style={styles.qrIconBox}>
              <QrCode size={22} color="#FF6B35" strokeWidth={2.2} />
            </View>
            <View style={styles.qrTextCol}>
              <Text style={styles.qrTitle}>{t('overview.scanQrTitle')}</Text>
              <Text style={styles.qrSub}>{t('overview.scanQrSub')}</Text>
            </View>
            <ChevronRight size={18} color="#9CA3AF" />
          </Pressable>

          {/* Tổng quan + Phân bổ / Xu hướng Toggle */}
          <View style={styles.chartHeader}>
            <View style={styles.chartTitleGroup}>
              <PieChart size={18} color="#FF6B35" />
              <Text style={styles.chartTitle}>{t('overview.sectionTitle')}</Text>
            </View>

            <View style={styles.segmentWrap}>
              <Pressable
                onPress={() => setChartTab('distribution')}
                style={[
                  styles.segmentBtn,
                  chartTab === 'distribution' && styles.segmentBtnActive,
                ]}
                accessibilityRole="tab"
                accessibilityState={{ selected: chartTab === 'distribution' }}
              >
                <PieChart
                  size={13}
                  color={chartTab === 'distribution' ? '#FF6B35' : '#6B7280'}
                />
                <Text
                  style={[
                    styles.segmentText,
                    chartTab === 'distribution'
                      ? styles.segmentTextActive
                      : styles.segmentTextInactive,
                  ]}
                >
                  {t('overview.distribution')}
                </Text>
              </Pressable>

              <Pressable
                onPress={() => setChartTab('trend')}
                style={[
                  styles.segmentBtn,
                  chartTab === 'trend' && styles.segmentBtnActive,
                ]}
                accessibilityRole="tab"
                accessibilityState={{ selected: chartTab === 'trend' }}
              >
                <BarChart3
                  size={13}
                  color={chartTab === 'trend' ? '#FF6B35' : '#6B7280'}
                />
                <Text
                  style={[
                    styles.segmentText,
                    chartTab === 'trend'
                      ? styles.segmentTextActive
                      : styles.segmentTextInactive,
                  ]}
                >
                  {t('overview.trend')}
                </Text>
              </Pressable>
            </View>
          </View>

          {chartTab === 'distribution' ? (
            <SpendingDonutChart
              segments={donutSegments}
              totalAmount={totalExpense}
              monthNumber={selectedMonth + 1}
            />
          ) : (
            <TrendBarChart points={trendPoints} />
          )}

          {/* Category Breakdown List */}
          <View style={styles.catSection}>
            <View style={styles.catSectionHeader}>
              <Text style={styles.catSectionTitle}>
                {t('overview.categoryBreakdown')}
              </Text>
              <Text style={styles.catSectionCount}>
                {t('overview.categoryCount', { count: categoryBreakdown.length })}
              </Text>
            </View>

            {categoryBreakdown.length === 0 ? (
              <Pressable
                onPress={() => router.push('/add-transaction')}
                style={styles.emptyBox}
                accessibilityRole="button"
              >
                <Text style={styles.emptyBoxText}>
                  {t('overview.emptyMonthCta', {
                    month: formatMonthName(selectedMonth, i18n.language),
                  })}
                </Text>
                <Text style={styles.emptyBoxCta}>{t('overview.recordFirstTx')}</Text>
              </Pressable>
            ) : (
              <View style={styles.catList}>
                {categoryBreakdown.slice(0, 5).map((item) => (
                  <Pressable
                    key={item.id}
                    onPress={() =>
                      router.push({
                        pathname: '/category-detail',
                        params: {
                          categoryId: item.id,
                          year: String(selectedYear),
                          month: String(selectedMonth),
                        },
                      })
                    }
                    style={styles.categoryRow}
                    accessibilityRole="button"
                  >
                    <View style={styles.catRowLeft}>
                      <CategoryIcon icon={item.icon} color={item.color} size={38} />
                      <Text
                        style={[styles.catRowName, { color: item.color }]}
                        numberOfLines={1}
                      >
                        {item.name}
                      </Text>
                    </View>
                    <View style={styles.catRowRight}>
                      <Text style={styles.catRowAmount}>{formatVnd(item.amount)}</Text>
                      <ChevronRight size={16} color="#9CA3AF" />
                    </View>
                  </Pressable>
                ))}
              </View>
            )}
          </View>
        </View>

        {/* Budget Progress Section */}
        <View style={styles.budgetSection}>
          <View style={styles.budgetHeader}>
            <Text style={styles.budgetTitle}>{t('overview.budgetTitle')}</Text>
            <Pressable
              onPress={() => router.push('/budget')}
              hitSlop={8}
              style={styles.budgetChevronBtn}
              accessibilityRole="button"
              accessibilityLabel={t('overview.budgetTitle')}
            >
              <ChevronRight size={18} color="#FF6B35" />
            </Pressable>
          </View>

          {!totalBudget && !foodBudget ? (
            <Pressable
              onPress={() => router.push('/budget')}
              style={styles.emptyBudgetCard}
              accessibilityRole="button"
            >
              <Text style={styles.emptyBoxText}>
                {t('overview.emptyBudget', {
                  month: formatMonthName(selectedMonth, i18n.language),
                })}
              </Text>
              <Text style={styles.emptyBoxCta}>{t('overview.setupBudgetNow')}</Text>
            </Pressable>
          ) : (
            <View style={styles.budgetRow}>
              {totalBudget ? (
                <BudgetRingCard
                  title={totalBudget.title}
                  limit={totalBudget.limit}
                  spent={totalExpense}
                  color={totalBudget.color}
                  variant="total"
                  onPress={() => router.push('/budget')}
                />
              ) : null}
              {foodBudget ? (
                <BudgetRingCard
                  title={foodBudget.title}
                  limit={foodBudget.limit}
                  spent={foodSpent}
                  color={foodBudget.color}
                  variant="food"
                  onPress={() => router.push('/budget')}
                />
              ) : null}
            </View>
          )}
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: '#FDF8F2',
  },
  scrollContent: {
    paddingHorizontal: 16,
    paddingBottom: 24,
    paddingTop: 8,
  },
  greetingHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 16,
    paddingHorizontal: 4,
  },
  greetingLeft: {
    flex: 1,
    minWidth: 0,
    paddingRight: 12,
  },
  greetingTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  greetingTitle: {
    fontSize: 18,
    fontFamily: 'BeVietnamPro_800ExtraBold',
    color: '#1F2937',
  },
  greetingSub: {
    fontSize: 12,
    fontFamily: 'BeVietnamPro_500Medium',
    color: '#6B7280',
    marginTop: 2,
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  headerIconBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#F3EAE0',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#FFF0EA',
    borderWidth: 2,
    borderColor: '#FF6B35',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  avatarImage: {
    width: 40,
    height: 40,
  },
  mainCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    padding: 16,
    borderWidth: 1,
    borderColor: '#F3EAE0',
    marginBottom: 16,
  },
  monthBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 16,
  },
  monthBtn: {
    width: 44,
    height: 44,
    borderRadius: 16,
    backgroundColor: '#FAF5EE',
    alignItems: 'center',
    justifyContent: 'center',
  },
  monthBtnDisabled: {
    opacity: 0.35,
  },
  monthPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 16,
    backgroundColor: '#FAF5EE',
    borderWidth: 1,
    borderColor: '#F3EAE0',
  },
  monthPillText: {
    fontSize: 14,
    fontFamily: 'BeVietnamPro_700Bold',
    color: '#1F2937',
  },
  summaryRow: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 14,
  },
  expenseCard: {
    flex: 1,
    minWidth: 0,
    borderRadius: 16,
    backgroundColor: '#FFF8F5',
    borderWidth: 1,
    borderColor: '#FFE3D6',
    padding: 14,
  },
  incomeCard: {
    flex: 1,
    minWidth: 0,
    borderRadius: 16,
    backgroundColor: '#F4FBF8',
    borderWidth: 1,
    borderColor: '#D1FAE5',
    padding: 14,
  },
  summaryCardTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  incomeCardActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  incomeEyeBtn: {
    padding: 2,
    borderRadius: 999,
  },
  summaryLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  expenseDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: '#EF4444',
  },
  incomeDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: '#10B981',
  },
  summaryLabel: {
    fontSize: 12,
    fontFamily: 'BeVietnamPro_700Bold',
    color: '#1F2937',
  },
  expenseAmount: {
    fontSize: 16,
    fontFamily: 'BeVietnamPro_800ExtraBold',
    color: '#FF6B35',
  },
  incomeAmount: {
    fontSize: 16,
    fontFamily: 'BeVietnamPro_800ExtraBold',
    color: '#10B981',
  },
  deltaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 8,
    flexShrink: 1,
  },
  deltaBadge: {
    borderRadius: 999,
    backgroundColor: '#FF6B35',
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  deltaBadgeText: {
    fontSize: 10,
    fontFamily: 'BeVietnamPro_700Bold',
    color: '#FFFFFF',
  },
  deltaSubText: {
    fontSize: 10,
    fontFamily: 'BeVietnamPro_400Regular',
    color: '#6B7280',
    flexShrink: 1,
  },
  incomeSubText: {
    marginTop: 10,
    fontSize: 10,
    fontFamily: 'BeVietnamPro_500Medium',
    color: '#6B7280',
  },
  qrBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 16,
    backgroundColor: '#FAF5EE',
    borderWidth: 1,
    borderColor: '#F1E6D8',
    paddingHorizontal: 14,
    paddingVertical: 12,
    marginBottom: 20,
  },
  qrIconBox: {
    width: 44,
    height: 44,
    borderRadius: 16,
    backgroundColor: '#FFF0EA',
    borderWidth: 1,
    borderColor: '#FFD6C4',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  qrTextCol: {
    flex: 1,
    minWidth: 0,
    paddingRight: 8,
  },
  qrTitle: {
    fontSize: 14,
    fontFamily: 'BeVietnamPro_700Bold',
    color: '#1F2937',
  },
  qrSub: {
    fontSize: 11,
    fontFamily: 'BeVietnamPro_400Regular',
    color: '#6B7280',
    marginTop: 2,
    lineHeight: 16,
  },
  chartHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  chartTitleGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  chartTitle: {
    fontSize: 16,
    fontFamily: 'BeVietnamPro_800ExtraBold',
    color: '#1F2937',
  },
  segmentWrap: {
    flexDirection: 'row',
    borderRadius: 999,
    backgroundColor: '#FAF5EE',
    padding: 4,
    borderWidth: 1,
    borderColor: '#F3EAE0',
  },
  segmentBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  segmentBtnActive: {
    backgroundColor: '#FFFFFF',
  },
  segmentText: {
    fontSize: 12,
    fontFamily: 'BeVietnamPro_700Bold',
  },
  segmentTextActive: {
    color: '#FF6B35',
  },
  segmentTextInactive: {
    color: '#6B7280',
  },
  catSection: {
    marginTop: 20,
  },
  catSectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  catSectionTitle: {
    fontSize: 14,
    fontFamily: 'BeVietnamPro_800ExtraBold',
    color: '#1F2937',
  },
  catSectionCount: {
    fontSize: 12,
    fontFamily: 'BeVietnamPro_500Medium',
    color: '#6B7280',
  },
  emptyBox: {
    borderRadius: 16,
    backgroundColor: '#FAF5EE',
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: '#E5D7C6',
    paddingVertical: 20,
    paddingHorizontal: 16,
    alignItems: 'center',
  },
  emptyBoxText: {
    fontSize: 12,
    fontFamily: 'BeVietnamPro_600SemiBold',
    color: '#6B7280',
    textAlign: 'center',
  },
  emptyBoxCta: {
    marginTop: 6,
    fontSize: 12,
    fontFamily: 'BeVietnamPro_700Bold',
    color: '#FF6B35',
  },
  catList: {
    gap: 10,
  },
  categoryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderRadius: 16,
    backgroundColor: '#FFFDFB',
    borderWidth: 1,
    borderColor: '#F5ECE2',
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  catRowLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    flex: 1,
    paddingRight: 8,
  },
  catRowName: {
    fontSize: 14,
    fontFamily: 'BeVietnamPro_700Bold',
  },
  catRowRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  catRowAmount: {
    fontSize: 14,
    fontFamily: 'BeVietnamPro_800ExtraBold',
    color: '#1F2937',
  },
  budgetSection: {
    marginBottom: 8,
  },
  budgetHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
    paddingHorizontal: 4,
  },
  budgetTitle: {
    fontSize: 16,
    fontFamily: 'BeVietnamPro_800ExtraBold',
    color: '#1F2937',
  },
  budgetChevronBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#FFE8DC',
    alignItems: 'center',
    justifyContent: 'center',
  },
  budgetRow: {
    flexDirection: 'row',
    gap: 12,
  },
  emptyBudgetCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: '#E5D7C6',
    paddingVertical: 20,
    paddingHorizontal: 16,
    alignItems: 'center',
  },
});