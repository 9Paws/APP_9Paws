import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { CategoryIcon } from '@/components/ui/CategoryIcon';
import { formatDisplayDate, formatDisplayTime, formatVnd } from '@/lib/format';
import type { CategoryItem, TransactionItem } from '@/stores/finance.store';

interface TransactionRowProps {
  item: TransactionItem;
  category?: CategoryItem;
  onPress?: () => void;
  onPressItem?: (id: string) => void;
}

export const TransactionRow = React.memo(function TransactionRow({
  item,
  category,
  onPress,
  onPressItem,
}: TransactionRowProps) {
  const { t, i18n } = useTranslation();
  const isIncome = item.type === 'income';
  const title =
    item.note.trim() ||
    category?.name ||
    (isIncome ? t('addTx.income') : t('addTx.expense'));

  const body = (
    <>
      <View style={styles.leftGroup}>
        <CategoryIcon
          icon={category?.icon ?? 'Package'}
          color={category?.color ?? (isIncome ? '#10B981' : '#FF6B35')}
          size={40}
        />
        <View style={styles.textGroup}>
          <Text style={styles.title} numberOfLines={1}>
            {title}
          </Text>
          <Text style={styles.subtitle} numberOfLines={1}>
            {item.walletName} • {formatDisplayDate(item.date)} {formatDisplayTime(item.time, i18n.language)}
          </Text>
        </View>
      </View>

      <Text style={[styles.amount, isIncome ? styles.incomeAmount : styles.expenseAmount]}>
        {isIncome ? '+' : '-'}
        {formatVnd(item.amount)}
      </Text>
    </>
  );

  const handlePress = onPress ?? (onPressItem ? () => onPressItem(item.id) : undefined);

  if (handlePress) {
    return (
      <Pressable onPress={handlePress} style={styles.row} accessibilityRole="button">
        {body}
      </Pressable>
    );
  }

  return <View style={styles.row}>{body}</View>;
});

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderRadius: 16,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#F3EAE0',
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  leftGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    flex: 1,
    paddingRight: 12,
  },
  textGroup: {
    flex: 1,
  },
  title: {
    fontSize: 14,
    fontFamily: 'BeVietnamPro_700Bold',
    color: '#1F2937',
  },
  subtitle: {
    fontSize: 12,
    fontFamily: 'BeVietnamPro_400Regular',
    color: '#6B7280',
    marginTop: 2,
  },
  amount: {
    fontSize: 14,
    fontFamily: 'BeVietnamPro_800ExtraBold',
  },
  incomeAmount: {
    color: '#10B981',
  },
  expenseAmount: {
    color: '#EF4444',
  },
});