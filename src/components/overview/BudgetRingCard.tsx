import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import Svg, { Circle } from 'react-native-svg';
import { PiggyBank, Utensils } from 'lucide-react-native';
import { formatVnd } from '@/lib/format';

interface BudgetRingCardProps {
  title: string;
  limit: number;
  spent: number;
  color: string;
  variant: 'total' | 'food';
  onPress?: () => void;
}

export const BudgetRingCard = React.memo(function BudgetRingCard({
  title,
  limit,
  spent,
  color,
  variant,
  onPress,
}: BudgetRingCardProps) {
  const { t } = useTranslation();
  const remaining = limit - spent;
  const isOver = remaining < 0;
  const ratio = limit > 0 ? Math.min(1, spent / limit) : 0;

  const size = 64;
  const strokeWidth = 6;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const progressLen = ratio * circumference;
  const center = size / 2;
  const ringColor = isOver ? '#EF4444' : color;

  const content = (
    <>
      <Text style={styles.title} numberOfLines={1}>
        {title}
      </Text>

      <View style={[styles.ringWrap, { width: size, height: size }]}>
        <Svg width={size} height={size}>
          <Circle
            cx={center}
            cy={center}
            r={radius}
            stroke="#F3ECE4"
            strokeWidth={strokeWidth}
            fill="none"
          />
          <Circle
            cx={center}
            cy={center}
            r={radius}
            stroke={ringColor}
            strokeWidth={strokeWidth}
            strokeDasharray={`${progressLen} ${circumference}`}
            strokeLinecap="round"
            fill="none"
            rotation={-90}
            origin={`${center}, ${center}`}
          />
        </Svg>
        <View style={[styles.centerBadge, { backgroundColor: `${ringColor}1F` }]}>
          {variant === 'total' ? (
            <PiggyBank size={18} color={ringColor} strokeWidth={2.2} />
          ) : (
            <Utensils size={18} color={ringColor} strokeWidth={2.2} />
          )}
        </View>
      </View>

      <Text style={styles.statusLabel}>
        {isOver ? t('overview.exceeded') : t('overview.remaining')}
      </Text>
      <Text
        style={[styles.amountText, isOver ? styles.amountOver : styles.amountOk]}
        numberOfLines={1}
        adjustsFontSizeToFit
      >
        {formatVnd(Math.abs(remaining))}
      </Text>
    </>
  );

  if (onPress) {
    return (
      <Pressable onPress={onPress} style={styles.card} accessibilityRole="button">
        {content}
      </Pressable>
    );
  }

  return <View style={styles.card}>{content}</View>;
});

const styles = StyleSheet.create({
  card: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    padding: 16,
    borderWidth: 1,
    borderColor: '#F3EAE0',
    alignItems: 'center',
  },
  title: {
    fontSize: 14,
    fontFamily: 'BeVietnamPro_700Bold',
    color: '#1F2937',
    marginBottom: 12,
  },
  ringWrap: {
    position: 'relative',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  centerBadge: {
    position: 'absolute',
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  statusLabel: {
    fontSize: 11,
    fontFamily: 'BeVietnamPro_500Medium',
    color: '#6B7280',
  },
  amountText: {
    marginTop: 2,
    fontSize: 14,
    fontFamily: 'BeVietnamPro_800ExtraBold',
  },
  amountOk: {
    color: '#10B981',
  },
  amountOver: {
    color: '#EF4444',
  },
});