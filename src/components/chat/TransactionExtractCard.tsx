import React from 'react';
import { ActivityIndicator, Pressable, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { CheckCircle2, Landmark, Pencil } from 'lucide-react-native';
import { CategoryIcon } from '@/components/ui/CategoryIcon';
import { formatVnd, getFriendlyDateLabel } from '@/lib/format';
import type { ExtractedTransaction } from '@/lib/miumiu-parser';

interface TransactionExtractCardProps {
  extracted: ExtractedTransaction;
  isConfirmed: boolean;
  isConfirming?: boolean;
  onConfirm: () => void;
  onEdit: () => void;
}

export const TransactionExtractCard = React.memo(function TransactionExtractCard({
  extracted,
  isConfirmed,
  isConfirming = false,
  onConfirm,
  onEdit,
}: TransactionExtractCardProps) {
  const { t, i18n } = useTranslation();
  const isExpense = extracted.type === 'expense';

  return (
    <View className="bg-white rounded-3xl p-4 border border-[#F0E6DA] shadow-sm mt-2">
      {/* Header: Category + Badge */}
      <View className="flex-row items-center justify-between mb-3">
        <View className="flex-row items-center gap-x-2.5 flex-1 pr-2">
          <CategoryIcon
            icon={extracted.categoryIcon}
            color={extracted.categoryColor}
            size={40}
          />
          <View className="flex-1">
            <Text className="text-[11px] font-medium text-text-muted">
              {t('chat.categoryLabel')}
            </Text>
            <Text className="text-sm font-extrabold text-text-main" numberOfLines={1}>
              {extracted.categoryName}
            </Text>
          </View>
        </View>

        <View
          className={`rounded-full px-3 py-1 border ${
            isExpense
              ? 'bg-[#FFF5EE] border-[#FFE0CC]'
              : 'bg-[#ECFDF5] border-[#A7F3D0]'
          }`}
        >
          <Text
            className={`text-xs font-bold ${
              isExpense ? 'text-[#92400E]' : 'text-[#059669]'
            }`}
          >
            {isExpense ? t('chat.expenseBadge') : t('chat.incomeBadge')}
          </Text>
        </View>
      </View>

      {/* Inner Details Box */}
      <View className="bg-[#FDF8F2] rounded-2xl p-3.5 border border-[#F3EAE0] gap-y-2.5 mb-3.5">
        <View className="flex-row items-center justify-between">
          <Text className="text-xs font-medium text-text-muted">
            {isExpense ? t('chat.expenseName') : t('chat.incomeName')}
          </Text>
          <Text className="text-xs font-bold text-text-main flex-shrink ml-3" numberOfLines={1}>
            {extracted.title}
          </Text>
        </View>

        <View className="flex-row items-center justify-between">
          <Text className="text-xs font-medium text-text-muted">
            {t('chat.amountLabel')}
          </Text>
          <Text
            className={`text-base font-extrabold ${
              isExpense ? 'text-[#EF4444]' : 'text-[#10B981]'
            }`}
          >
            {isExpense ? '-' : '+'}
            {formatVnd(extracted.amount)}
          </Text>
        </View>

        <View className="flex-row items-center justify-between">
          <Text className="text-xs font-medium text-text-muted">
            {t('chat.walletLabel')}
          </Text>
          <View className="flex-row items-center gap-x-1.5">
            <Landmark size={13} color="#78350F" />
            <Text className="text-xs font-bold text-text-main">{extracted.walletName}</Text>
          </View>
        </View>

        <View className="flex-row items-center justify-between">
          <Text className="text-xs font-medium text-text-muted">
            {t('chat.timeLabel')}
          </Text>
          <Text className="text-xs font-bold text-text-main">
            {getFriendlyDateLabel(extracted.dateKey, extracted.time, i18n.language)}
          </Text>
        </View>
      </View>

      {/* Action Buttons */}
      <View className="gap-y-2">
        <Pressable
          onPress={onConfirm}
          disabled={isConfirmed || isConfirming}
          className={`flex-row items-center justify-center gap-x-2 rounded-full py-3 ${
            isConfirmed
              ? 'bg-[#10B981]'
              : isConfirming
                ? 'bg-[#FF6B35]/75'
                : 'bg-[#FF6B35] active:opacity-85'
          }`}
          accessibilityRole="button"
          accessibilityState={{ disabled: isConfirmed || isConfirming }}
        >
          {isConfirming ? (
            <ActivityIndicator size="small" color="#FFFFFF" />
          ) : (
            <CheckCircle2 size={17} color="#FFFFFF" strokeWidth={2.3} />
          )}
          <Text className="text-sm font-extrabold text-white">
            {isConfirmed
              ? t('chat.savedBadge')
              : isConfirming
                ? t('chat.savingDraft')
                : t('chat.confirmSave')}
          </Text>
        </Pressable>

        {!isConfirmed ? (
          <Pressable
            onPress={onEdit}
            disabled={isConfirming}
            className="flex-row items-center justify-center gap-x-1.5 rounded-full py-2.5 bg-[#FAF4EC] border border-[#EDE2D4] active:opacity-80"
            accessibilityRole="button"
          >
            <Pencil size={14} color="#57534E" />
            <Text className="text-xs font-bold text-[#44403C]">
              {t('chat.editDetails')}
            </Text>
          </Pressable>
        ) : null}
      </View>
    </View>
  );
});