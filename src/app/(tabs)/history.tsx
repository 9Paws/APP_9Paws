import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  FlatList,
  Platform,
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
  Calendar,
  ChevronLeft,
  ChevronRight,
  PlusCircle,
  Sparkles,
} from 'lucide-react-native';

import { useFinanceStore, type TransactionItem } from '@/stores/finance.store';
import { useSettingsStore } from '@/stores/settings.store';
import {
  formatCompactVnd,
  formatDisplayDate,
  formatMonthYear,
  formatVnd,
  isAtOrAfterCurrentMonth,
  parseDateKey,
  toDateKey,
} from '@/lib/format';
import { TransactionRow } from '@/components/history/TransactionRow';
import {
  getMonthHolidayTheme,
  MonthHolidayBackdrop,
} from '@/components/history/MonthHolidayBackdrop';

const DOUBLE_TAP_WINDOW_MS = 350;

interface CalendarDayCell {
  dateKey: string;
  dayNumber: number;
  inCurrentMonth: boolean;
}

function buildCalendarCells(year: number, monthIndex: number): CalendarDayCell[] {
  const firstDay = new Date(year, monthIndex, 1);
  const startOffset = (firstDay.getDay() + 6) % 7;
  const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();
  const totalSlots = Math.ceil((startOffset + daysInMonth) / 7) * 7;

  const cells: CalendarDayCell[] = [];
  for (let i = 0; i < totalSlots; i++) {
    const cellDate = new Date(year, monthIndex, i - startOffset + 1);
    cells.push({
      dateKey: toDateKey(cellDate),
      dayNumber: cellDate.getDate(),
      inCurrentMonth: cellDate.getMonth() === monthIndex,
    });
  }
  return cells;
}

export default function HistoryScreen() {
  const router = useRouter();
  const { t, i18n } = useTranslation();
  const insets = useSafeAreaInsets();
  const transactions = useFinanceStore((s) => s.transactions);
  const categories = useFinanceStore((s) => s.categories);
  const wallets = useSettingsStore((s) => s.wallets);
  useSettingsStore((s) => s.currentCurrency);

  const today = new Date();
  const todayKey = toDateKey(today);

  const [viewYear, setViewYear] = useState(today.getFullYear());
  const [viewMonth, setViewMonth] = useState(today.getMonth());
  const [selectedDateKey, setSelectedDateKey] = useState(todayKey);
  const [showFullMonth, setShowFullMonth] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const tapTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const refreshTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastTapKeyRef = useRef<string>('');

  useEffect(() => {
    return () => {
      if (tapTimeoutRef.current) clearTimeout(tapTimeoutRef.current);
      if (refreshTimerRef.current) clearTimeout(refreshTimerRef.current);
    };
  }, []);

  const holidayTheme = useMemo(
    () => getMonthHolidayTheme(viewMonth, i18n.language),
    [viewMonth, i18n.language],
  );
  const cells = useMemo(() => buildCalendarCells(viewYear, viewMonth), [viewYear, viewMonth]);
  const categoryMap = useMemo(
    () => new Map(categories.map((c) => [c.id, c])),
    [categories],
  );
  const weekdays = t('history.weekdays', { returnObjects: true }) as string[];
  const isAtCurrentMonth = isAtOrAfterCurrentMonth(viewYear, viewMonth);

  const dailyTotals = useMemo(() => {
    const map = new Map<string, { income: number; expense: number }>();
    for (const tx of transactions) {
      const entry = map.get(tx.date) ?? { income: 0, expense: 0 };
      if (tx.type === 'income') entry.income += tx.amount;
      else entry.expense += tx.amount;
      map.set(tx.date, entry);
    }
    return map;
  }, [transactions]);

  const monthTransactions = useMemo(() => {
    return transactions.filter((tx) => {
      const d = parseDateKey(tx.date);
      return d.getFullYear() === viewYear && d.getMonth() === viewMonth;
    });
  }, [transactions, viewYear, viewMonth]);

  const periodStats = useMemo(() => {
    let income = 0;
    let expense = 0;
    for (const tx of monthTransactions) {
      if (tx.type === 'income') income += tx.amount;
      else expense += tx.amount;
    }
    const net = income - expense;
    const walletTotal = wallets.reduce((sum, w) => sum + w.balance, 0);
    const openingBalance = Math.max(0, walletTotal - net);
    const closingBalance = walletTotal;
    return { income, expense, net, openingBalance, closingBalance };
  }, [monthTransactions, wallets]);

  const displayedTransactions = useMemo(() => {
    const source = showFullMonth
      ? monthTransactions
      : transactions.filter((tx) => tx.date === selectedDateKey);
    return [...source].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }, [showFullMonth, monthTransactions, transactions, selectedDateKey]);

  const handleShiftMonth = (delta: number) => {
    if (delta > 0 && isAtCurrentMonth) return;
    const next = new Date(viewYear, viewMonth + delta, 1);
    setViewYear(next.getFullYear());
    setViewMonth(next.getMonth());
    setSelectedDateKey(toDateKey(next));
  };

  const handleDatePress = (cell: CalendarDayCell) => {
    if (!cell.inCurrentMonth) {
      const clicked = parseDateKey(cell.dateKey);
      setViewYear(clicked.getFullYear());
      setViewMonth(clicked.getMonth());
    }

    const isDoubleTap = lastTapKeyRef.current === cell.dateKey && tapTimeoutRef.current !== null;

    if (tapTimeoutRef.current) {
      clearTimeout(tapTimeoutRef.current);
      tapTimeoutRef.current = null;
    }

    setSelectedDateKey(cell.dateKey);
    setShowFullMonth(false);

    if (isDoubleTap) {
      lastTapKeyRef.current = '';
      router.push({
        pathname: '/add-transaction',
        params: { date: cell.dateKey },
      });
      return;
    }

    lastTapKeyRef.current = cell.dateKey;
    tapTimeoutRef.current = setTimeout(() => {
      lastTapKeyRef.current = '';
      tapTimeoutRef.current = null;
    }, DOUBLE_TAP_WINDOW_MS);
  };

  const onRefresh = useCallback(() => {
    setIsRefreshing(true);
    if (refreshTimerRef.current) {
      clearTimeout(refreshTimerRef.current);
    }
    refreshTimerRef.current = setTimeout(() => {
      refreshTimerRef.current = null;
      setIsRefreshing(false);
    }, 450);
  }, []);

  const handlePressTx = useCallback(
    (id: string) => {
      router.push({
        pathname: '/edit-transaction',
        params: { id },
      });
    },
    [router],
  );

  const renderTxItem = useCallback(
    ({ item }: { item: TransactionItem }) => (
      <TransactionRow
        item={item}
        category={categoryMap.get(item.categoryId)}
        onPressItem={handlePressTx}
      />
    ),
    [categoryMap, handlePressTx],
  );

  const txKeyExtractor = useCallback((item: TransactionItem) => item.id, []);

  const renderTxSeparator = useCallback(() => <View style={styles.txSeparator} />, []);

  const listHeader = (
    <>
        {/* Top Month Navigation Pill */}
        <View style={styles.monthBar}>
          <Pressable
            onPress={() => handleShiftMonth(-1)}
            hitSlop={8}
            style={styles.monthBtn}
            accessibilityRole="button"
            accessibilityLabel={t('overview.prevMonth')}
          >
            <ChevronLeft size={20} color="#374151" />
          </Pressable>

          <View style={styles.monthPill}>
            <Calendar size={16} color="#FF6B35" />
            <Text style={styles.monthPillText}>
              {formatMonthYear(viewYear, viewMonth, i18n.language)}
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
              color={isAtCurrentMonth ? '#D1D5DB' : '#374151'}
            />
          </Pressable>
        </View>

        {/* Monthly Calendar Grid Card with Vietnamese Holiday Backdrop */}
        <View style={styles.calendarCard}>
          <MonthHolidayBackdrop monthIndex={viewMonth} />

          {/* Holiday Theme Ribbon */}
          <View style={styles.holidayRow}>
            <View
              style={[
                styles.holidayBadge,
                {
                  backgroundColor: holidayTheme.badgeBg,
                  borderColor: holidayTheme.badgeBorder,
                },
              ]}
            >
              <Sparkles size={12} color={holidayTheme.accentColor} />
              <Text style={[styles.holidayText, { color: holidayTheme.accentColor }]}>
                {holidayTheme.name}
              </Text>
            </View>
          </View>

          {/* Weekday Headers */}
          <View style={styles.weekHeaderRow}>
            {(Array.isArray(weekdays) ? weekdays : ['Thứ 2', 'Thứ 3', 'Thứ 4', 'Thứ 5', 'Thứ 6', 'Thứ 7', 'CN']).map(
              (day, idx) => (
                <View key={day} style={styles.weekHeaderCell}>
                  <Text
                    style={[
                      styles.weekHeaderText,
                      idx >= 5 ? styles.weekendText : styles.weekdayText,
                    ]}
                  >
                    {day}
                  </Text>
                </View>
              ),
            )}
          </View>

          {/* Day Cells */}
          <View style={styles.gridWrap}>
            {cells.map((cell) => {
              const totals = dailyTotals.get(cell.dateKey);
              const isSelected = cell.dateKey === selectedDateKey;
              const isToday = cell.dateKey === todayKey;
              const isHoliday =
                cell.inCurrentMonth && holidayTheme.holidayDays.includes(cell.dayNumber);

              return (
                <Pressable
                  key={cell.dateKey}
                  onPress={() => handleDatePress(cell)}
                  style={[
                    styles.dayCell,
                    isSelected
                      ? styles.dayCellSelected
                      : isToday
                        ? styles.dayCellToday
                        : styles.dayCellDefault,
                  ]}
                  accessibilityRole="button"
                  accessibilityLabel={`Ngày ${formatDisplayDate(cell.dateKey)}`}
                >
                  <View style={styles.dayCellTop}>
                    <Text
                      style={[
                        styles.dayNumText,
                        !cell.inCurrentMonth
                          ? styles.dayNumMuted
                          : isSelected
                            ? styles.dayNumSelected
                            : isHoliday
                              ? styles.dayNumHoliday
                              : styles.dayNumNormal,
                      ]}
                    >
                      {cell.dayNumber}
                    </Text>

                    {isHoliday ? (
                      <View
                        style={[
                          styles.holidayDot,
                          { backgroundColor: holidayTheme.accentColor },
                        ]}
                      />
                    ) : null}
                  </View>

                  <View style={styles.dayAmountsCol}>
                    {totals && totals.income > 0 ? (
                      <Text style={styles.dayIncomeText} numberOfLines={1}>
                        +{formatCompactVnd(totals.income).replace(' ₫', '')}
                      </Text>
                    ) : null}
                    {totals && totals.expense > 0 ? (
                      <Text style={styles.dayExpenseText} numberOfLines={1}>
                        -{formatCompactVnd(totals.expense).replace(' ₫', '')}
                      </Text>
                    ) : null}
                  </View>
                </Pressable>
              );
            })}
          </View>
        </View>

        {/* Period Summary Card */}
        <View style={styles.summaryCard}>
          <View style={styles.summaryTopRow}>
            <View style={[styles.summaryCol, styles.summaryColBorder]}>
              <Text style={styles.summaryColLabel}>{t('history.income')}</Text>
              <Text
                style={[styles.summaryColValue, styles.incomeColor]}
                numberOfLines={1}
                adjustsFontSizeToFit
              >
                {formatVnd(periodStats.income)}
              </Text>
            </View>

            <View style={[styles.summaryCol, styles.summaryColBorder]}>
              <Text style={styles.summaryColLabel}>{t('history.expense')}</Text>
              <Text
                style={[styles.summaryColValue, styles.expenseColor]}
                numberOfLines={1}
                adjustsFontSizeToFit
              >
                {formatVnd(periodStats.expense)}
              </Text>
            </View>

            <View style={styles.summaryCol}>
              <Text style={styles.summaryColLabel}>{t('history.total')}</Text>
              <Text
                style={[
                  styles.summaryColValue,
                  periodStats.net >= 0 ? styles.incomeColor : styles.expenseColor,
                ]}
                numberOfLines={1}
                adjustsFontSizeToFit
              >
                {formatVnd(periodStats.net)}
              </Text>
            </View>
          </View>

          <View style={styles.summaryBottomRow}>
            <View style={styles.summaryCol}>
              <Text style={styles.summaryColLabel}>{t('history.openingBalance')}</Text>
              <Text style={[styles.summaryColValue, styles.darkColor]}>
                {formatVnd(periodStats.openingBalance)}
              </Text>
            </View>

            <View style={styles.summaryCol}>
              <Text style={styles.summaryColLabel}>{t('history.closingBalance')}</Text>
              <Text style={[styles.summaryColValue, styles.incomeColor]}>
                {formatVnd(periodStats.closingBalance)}
              </Text>
            </View>
          </View>
        </View>

        {/* Selected Day Header & Toggle */}
        <View style={styles.selectedBar}>
          <Text style={styles.selectedDayLabel}>
            {showFullMonth
              ? t('history.viewingMonth', {
                  monthYear: formatMonthYear(viewYear, viewMonth, i18n.language),
                })
              : t('history.viewingDay', { date: formatDisplayDate(selectedDateKey) })}
          </Text>

          <Pressable
            onPress={() => setShowFullMonth((prev) => !prev)}
            hitSlop={8}
            style={styles.toggleMonthBtn}
            accessibilityRole="button"
          >
            <Text style={styles.toggleMonthText}>
              {showFullMonth ? t('history.viewByDay') : t('history.viewFullMonth')}
            </Text>
          </Pressable>
        </View>
    </>
  );

  return (
    <View style={[styles.screen, { paddingTop: insets.top }]}>
      <FlatList
        data={displayedTransactions}
        keyExtractor={txKeyExtractor}
        renderItem={renderTxItem}
        ItemSeparatorComponent={renderTxSeparator}
        ListHeaderComponent={listHeader}
        ListEmptyComponent={
          <View style={styles.emptyCard}>
            <Text style={styles.emptyText}>{t('history.emptyTransactions')}</Text>
            <Pressable
              onPress={() =>
                router.push({
                  pathname: '/add-transaction',
                  params: { date: selectedDateKey },
                })
              }
              style={styles.emptyCtaBtn}
              accessibilityRole="button"
            >
              <PlusCircle size={16} color="#FF6B35" />
              <Text style={styles.emptyCtaText}>{t('history.addForThisDay')}</Text>
            </Pressable>
          </View>
        }
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
        initialNumToRender={12}
        maxToRenderPerBatch={10}
        windowSize={5}
        removeClippedSubviews={Platform.OS === 'android'}
        refreshControl={
          <RefreshControl
            refreshing={isRefreshing}
            onRefresh={onRefresh}
            tintColor="#FF6B35"
            colors={['#FF6B35']}
          />
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: '#FDF8F2',
  },
  txSeparator: {
    height: 10,
  },
  scrollContent: {
    paddingHorizontal: 16,
    paddingBottom: 24,
    paddingTop: 8,
  },
  monthBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  monthBtn: {
    width: 44,
    height: 44,
    borderRadius: 16,
    backgroundColor: '#FAF2E8',
    borderWidth: 1,
    borderColor: '#F1E6D8',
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
    borderRadius: 999,
    backgroundColor: '#FAF2E8',
    borderWidth: 1,
    borderColor: '#F1E6D8',
    paddingHorizontal: 20,
    paddingVertical: 10,
  },
  monthPillText: {
    fontSize: 14,
    fontFamily: 'BeVietnamPro_800ExtraBold',
    color: '#1F2937',
  },
  calendarCard: {
    position: 'relative',
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    padding: 14,
    borderWidth: 1,
    borderColor: '#F3EAE0',
    marginBottom: 14,
    overflow: 'hidden',
  },
  holidayRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 10,
    paddingHorizontal: 2,
  },
  holidayBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderWidth: 1,
  },
  holidayText: {
    fontSize: 11,
    fontFamily: 'BeVietnamPro_700Bold',
  },
  weekHeaderRow: {
    flexDirection: 'row',
    marginBottom: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#F5ECE2',
    paddingBottom: 8,
  },
  weekHeaderCell: {
    flex: 1,
    alignItems: 'center',
  },
  weekHeaderText: {
    fontSize: 12,
    fontFamily: 'BeVietnamPro_800ExtraBold',
  },
  weekendText: {
    color: '#EF4444',
  },
  weekdayText: {
    color: '#6B7280',
  },
  gridWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  dayCell: {
    width: '14.2857%',
    minHeight: 56,
    padding: 4,
    borderRadius: 14,
    borderWidth: 1,
    alignItems: 'flex-start',
    justifyContent: 'space-between',
  },
  dayCellSelected: {
    backgroundColor: 'rgba(255, 240, 234, 0.92)',
    borderColor: '#FF6B35',
  },
  dayCellToday: {
    backgroundColor: 'rgba(255, 248, 242, 0.88)',
    borderColor: '#FFD9C7',
  },
  dayCellDefault: {
    backgroundColor: 'rgba(255, 255, 255, 0.45)',
    borderColor: '#F8F3EC',
  },
  dayCellTop: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 2,
  },
  dayNumText: {
    fontSize: 12,
    fontFamily: 'BeVietnamPro_700Bold',
  },
  dayNumMuted: {
    color: '#D1D5DB',
  },
  dayNumSelected: {
    color: '#FF6B35',
  },
  dayNumHoliday: {
    color: '#DC2626',
  },
  dayNumNormal: {
    color: '#1F2937',
  },
  holidayDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  dayAmountsCol: {
    width: '100%',
    alignItems: 'flex-end',
  },
  dayIncomeText: {
    fontSize: 9,
    fontFamily: 'BeVietnamPro_700Bold',
    color: '#10B981',
  },
  dayExpenseText: {
    fontSize: 9,
    fontFamily: 'BeVietnamPro_700Bold',
    color: '#EF4444',
  },
  summaryCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    padding: 16,
    borderWidth: 1,
    borderColor: '#F3EAE0',
    marginBottom: 16,
  },
  summaryTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingBottom: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#F3ECE4',
  },
  summaryBottomRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingTop: 12,
  },
  summaryCol: {
    flex: 1,
    alignItems: 'center',
  },
  summaryColBorder: {
    borderRightWidth: 1,
    borderRightColor: '#F3ECE4',
  },
  summaryColLabel: {
    fontSize: 12,
    fontFamily: 'BeVietnamPro_500Medium',
    color: '#6B7280',
  },
  summaryColValue: {
    marginTop: 4,
    fontSize: 14,
    fontFamily: 'BeVietnamPro_800ExtraBold',
  },
  incomeColor: {
    color: '#10B981',
  },
  expenseColor: {
    color: '#EF4444',
  },
  darkColor: {
    color: '#1F2937',
  },
  selectedBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
    paddingHorizontal: 4,
  },
  selectedDayLabel: {
    fontSize: 12,
    fontFamily: 'BeVietnamPro_700Bold',
    color: '#FF6B35',
  },
  toggleMonthBtn: {
    paddingVertical: 4,
    paddingHorizontal: 8,
  },
  toggleMonthText: {
    fontSize: 12,
    fontFamily: 'BeVietnamPro_700Bold',
    color: '#0284C7',
  },
  emptyCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    padding: 24,
    borderWidth: 1,
    borderColor: '#F3EAE0',
    alignItems: 'center',
  },
  emptyText: {
    fontSize: 14,
    fontFamily: 'BeVietnamPro_600SemiBold',
    color: '#6B7280',
    textAlign: 'center',
  },
  emptyCtaBtn: {
    marginTop: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderRadius: 999,
    backgroundColor: '#FFF0EA',
    borderWidth: 1,
    borderColor: '#FFD6C4',
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  emptyCtaText: {
    fontSize: 12,
    fontFamily: 'BeVietnamPro_700Bold',
    color: '#FF6B35',
  },
  txList: {
    gap: 10,
  },
});