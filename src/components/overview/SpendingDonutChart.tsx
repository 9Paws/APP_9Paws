import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import Svg, { Circle, Line } from 'react-native-svg';
import { formatCompactVnd, formatMonthName } from '@/lib/format';

export interface DonutSegment {
  id: string;
  name: string;
  amount: number;
  color: string;
  percentage: number;
}

interface SpendingDonutChartProps {
  segments: DonutSegment[];
  totalAmount: number;
  monthNumber: number;
}

export const SpendingDonutChart = React.memo(function SpendingDonutChart({
  segments,
  totalAmount,
  monthNumber,
}: SpendingDonutChartProps) {
  const { t, i18n } = useTranslation();
  const size = 188;
  const strokeWidth = 22;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const center = size / 2;

  const hasData = totalAmount > 0 && segments.length > 0;
  let cumulativePercent = 0;

  return (
    <View style={styles.donutContainer}>
      <View style={[styles.donutWrap, { width: size, height: size }]}>
        <Svg width={size} height={size}>
          <Circle
            cx={center}
            cy={center}
            r={radius}
            stroke="#F3ECE4"
            strokeWidth={strokeWidth}
            fill="none"
          />
          {hasData &&
            segments.map((seg) => {
              const segFraction = seg.percentage / 100;
              const segLength = Math.max(0, segFraction * circumference);
              const gap = segments.length > 1 ? 3 : 0;
              const visibleLength = Math.max(0, segLength - gap);
              const rotation = cumulativePercent * 360 - 90;
              cumulativePercent += segFraction;

              return (
                <Circle
                  key={seg.id}
                  cx={center}
                  cy={center}
                  r={radius}
                  stroke={seg.color}
                  strokeWidth={strokeWidth}
                  strokeDasharray={`${visibleLength} ${circumference}`}
                  strokeLinecap="round"
                  fill="none"
                  rotation={rotation}
                  origin={`${center}, ${center}`}
                />
              );
            })}
        </Svg>

        <View style={styles.donutCenter}>
          <Text style={styles.donutMonthLabel}>
            {t('overview.totalMonth', {
              month: formatMonthName(monthNumber - 1, i18n.language, true),
            })}
          </Text>
          <Text
            style={styles.donutTotalValue}
            numberOfLines={1}
            adjustsFontSizeToFit
          >
            {formatCompactVnd(totalAmount)}
          </Text>
          <View style={styles.donutCountPill}>
            <Text style={styles.donutCountText}>
              {t('overview.categoryCount', { count: segments.length })}
            </Text>
          </View>
        </View>
      </View>

      {hasData ? (
        <View style={styles.legendWrap}>
          {segments.slice(0, 5).map((seg) => (
            <View key={seg.id} style={styles.legendItem}>
              <View style={[styles.legendDot, { backgroundColor: seg.color }]} />
              <Text style={styles.legendText}>
                {seg.name}{' '}
                <Text style={styles.legendPercent}>{Math.round(seg.percentage)}%</Text>
              </Text>
            </View>
          ))}
        </View>
      ) : (
        <Text style={styles.emptyText}>{t('overview.noExpenseInMonth')}</Text>
      )}
    </View>
  );
});

export interface TrendBarPoint {
  label: string;
  expense: number;
  income: number;
  isActive?: boolean;
}

export const TrendBarChart = React.memo(function TrendBarChart({
  points,
}: {
  points: TrendBarPoint[];
}) {
  const { t } = useTranslation();
  const chartHeight = 128;
  const maxVal = Math.max(1, ...points.map((p) => p.expense));

  const nonZeroExpenses = points.filter((p) => p.expense > 0);
  const avgExpense =
    nonZeroExpenses.length > 0
      ? Math.round(
          nonZeroExpenses.reduce((sum, p) => sum + p.expense, 0) / nonZeroExpenses.length,
        )
      : 0;

  const avgBottomOffset =
    avgExpense > 0
      ? Math.min(
          chartHeight - 16,
          Math.max(14, Math.round((avgExpense / maxVal) * chartHeight)),
        )
      : 0;

  return (
    <View style={styles.trendOuter}>
      <View style={styles.trendCard}>
        <View style={[styles.trendBarsRow, { height: chartHeight }]}>
          {avgExpense > 0 ? (
            <View
              pointerEvents="none"
              style={[styles.avgLineWrap, { bottom: avgBottomOffset }]}
            >
              <Text style={styles.avgLabel}>
                {t('overview.avgPrefix')} {formatCompactVnd(avgExpense).replace(' ₫', '')}
              </Text>
              <Svg width="100%" height={2}>
                <Line
                  x1="0"
                  y1="1"
                  x2="100%"
                  y2="1"
                  stroke="#CBD5E1"
                  strokeWidth={1.2}
                  strokeDasharray="4 4"
                />
              </Svg>
            </View>
          ) : null}

          {points.map((pt) => {
            const barH =
              pt.expense > 0
                ? Math.max(18, Math.round((pt.expense / maxVal) * (chartHeight - 8)))
                : 10;
            const isActive = Boolean(pt.isActive);

            return (
              <View key={pt.label} style={styles.barCol}>
                <View
                  style={[
                    styles.barPill,
                    {
                      height: barH,
                      backgroundColor: isActive ? '#FF6B35' : '#E3E8FF',
                    },
                  ]}
                />
              </View>
            );
          })}
        </View>

        <View style={styles.monthLabelsRow}>
          {points.map((pt) => (
            <View key={pt.label} style={styles.monthLabelCol}>
              <Text
                style={[
                  styles.monthLabelText,
                  pt.isActive ? styles.monthLabelActive : styles.monthLabelMuted,
                ]}
              >
                {pt.label}
              </Text>
            </View>
          ))}
        </View>
      </View>
    </View>
  );
});

const styles = StyleSheet.create({
  donutContainer: {
    alignItems: 'center',
    paddingVertical: 8,
  },
  donutWrap: {
    position: 'relative',
    alignItems: 'center',
    justifyContent: 'center',
  },
  donutCenter: {
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
  },
  donutMonthLabel: {
    fontSize: 10,
    fontFamily: 'BeVietnamPro_700Bold',
    letterSpacing: 0.8,
    color: '#6B7280',
    textTransform: 'uppercase',
  },
  donutTotalValue: {
    marginTop: 2,
    fontSize: 18,
    fontFamily: 'BeVietnamPro_800ExtraBold',
    color: '#1F2937',
  },
  donutCountPill: {
    marginTop: 6,
    borderRadius: 999,
    backgroundColor: '#FAF5EE',
    paddingHorizontal: 10,
    paddingVertical: 2,
    borderWidth: 1,
    borderColor: '#EFE6DA',
  },
  donutCountText: {
    fontSize: 11,
    fontFamily: 'BeVietnamPro_600SemiBold',
    color: '#6B7280',
  },
  legendWrap: {
    marginTop: 16,
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'center',
    columnGap: 16,
    rowGap: 8,
    paddingHorizontal: 8,
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  legendDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  legendText: {
    fontSize: 12,
    fontFamily: 'BeVietnamPro_500Medium',
    color: '#1F2937',
  },
  legendPercent: {
    fontFamily: 'BeVietnamPro_700Bold',
  },
  emptyText: {
    marginTop: 12,
    fontSize: 12,
    fontFamily: 'BeVietnamPro_500Medium',
    color: '#6B7280',
  },
  trendOuter: {
    paddingTop: 8,
    paddingBottom: 4,
  },
  trendCard: {
    position: 'relative',
    borderRadius: 24,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#F5ECE2',
    paddingHorizontal: 12,
    paddingTop: 20,
    paddingBottom: 12,
  },
  trendBarsRow: {
    position: 'relative',
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
  },
  avgLineWrap: {
    position: 'absolute',
    left: 0,
    right: 0,
    zIndex: 10,
  },
  avgLabel: {
    alignSelf: 'flex-end',
    fontSize: 10,
    fontFamily: 'BeVietnamPro_700Bold',
    color: '#6B7280',
    marginBottom: 2,
    paddingRight: 4,
  },
  barCol: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'flex-end',
    height: '100%',
    paddingHorizontal: 6,
  },
  barPill: {
    width: '100%',
    maxWidth: 34,
    borderRadius: 12,
  },
  monthLabelsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 10,
  },
  monthLabelCol: {
    flex: 1,
    alignItems: 'center',
  },
  monthLabelText: {
    fontSize: 11,
    fontFamily: 'BeVietnamPro_700Bold',
  },
  monthLabelActive: {
    color: '#FF6B35',
  },
  monthLabelMuted: {
    color: '#6B7280',
  },
});