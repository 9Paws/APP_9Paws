import React, { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { Check, CheckCircle2, X } from 'lucide-react-native';

import { AnimatedBottomSheet } from '@/components/ui/AnimatedBottomSheet';
import { CategoryIcon } from '@/components/ui/CategoryIcon';
import { PaymentSourceIcon } from '@/components/wallet/PaymentSourceIcon';
import type { CategoryItem } from '@/stores/finance.store';
import type { WalletItem } from '@/stores/settings.store';
import type { ConfirmChatDraftRequest, TransactionType } from '@/types/chat';

export interface DraftEditTarget {
  messageId: string;
  type: 'expense' | 'income';
  amount: number;
  note: string;
  categoryId: string;
  walletId: string;
  transactionDate: string;
}

interface EditDraftModalProps {
  visible: boolean;
  draft: DraftEditTarget | null;
  categories: CategoryItem[];
  wallets: WalletItem[];
  isSubmitting: boolean;
  onClose: () => void;
  onSaveDraft: (messageId: string, payload: ConfirmChatDraftRequest) => Promise<void>;
  onSaveAndConfirm: (messageId: string, payload: ConfirmChatDraftRequest) => Promise<void>;
}

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function EditDraftForm({
  draft,
  categories,
  wallets,
  isSubmitting,
  onClose,
  onSaveDraft,
  onSaveAndConfirm,
}: Omit<EditDraftModalProps, 'visible' | 'draft'> & { draft: DraftEditTarget }) {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();

  const [txType, setTxType] = useState<'expense' | 'income'>(draft.type);
  const [amountInput, setAmountInput] = useState(
    draft.amount > 0 ? String(Math.round(draft.amount)) : '',
  );
  const [noteInput, setNoteInput] = useState(draft.note ?? '');
  const [selectedCategoryId, setSelectedCategoryId] = useState(draft.categoryId ?? '');
  const [selectedWalletId, setSelectedWalletId] = useState(draft.walletId ?? '');
  const [errorText, setErrorText] = useState('');

  const filteredCategories = useMemo(
    () => categories.filter((c) => c.type === txType),
    [categories, txType],
  );

  const availableWallets = useMemo(
    () => wallets.filter((w) => UUID_REGEX.test(w.id)),
    [wallets],
  );

  const handleTypeChange = (nextType: 'expense' | 'income') => {
    setTxType(nextType);
    const matching = categories.filter((c) => c.type === nextType);
    if (!matching.some((c) => c.id === selectedCategoryId) && matching[0]) {
      setSelectedCategoryId(matching[0].id);
    }
  };

  const buildPayload = (): ConfirmChatDraftRequest | null => {
    const parsedAmount = Number(amountInput.replace(/[^\d.]/g, ''));
    if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) {
      setErrorText(t('chat.editModal.invalidAmount'));
      return null;
    }

    const fallbackCat = filteredCategories[0]?.id ?? draft.categoryId;
    const resolvedCategoryId = filteredCategories.some((c) => c.id === selectedCategoryId)
      ? selectedCategoryId
      : fallbackCat;

    const resolvedWalletId = selectedWalletId || availableWallets[0]?.id || draft.walletId;

    const apiType: TransactionType = txType === 'income' ? 'INCOME' : 'EXPENSE';
    return {
      type: apiType,
      amount: Math.round(parsedAmount * 100) / 100,
      ...(resolvedCategoryId && UUID_REGEX.test(resolvedCategoryId)
        ? { categoryId: resolvedCategoryId }
        : {}),
      ...(resolvedWalletId && UUID_REGEX.test(resolvedWalletId)
        ? { walletId: resolvedWalletId }
        : {}),
      transactionDate: draft.transactionDate,
      note: noteInput.trim(),
    };
  };

  const handleSave = async () => {
    if (isSubmitting) return;
    const payload = buildPayload();
    if (!payload) return;
    await onSaveDraft(draft.messageId, payload);
  };

  const handleConfirm = async () => {
    if (isSubmitting) return;
    const payload = buildPayload();
    if (!payload) return;
    await onSaveAndConfirm(draft.messageId, payload);
  };

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      style={{ paddingBottom: Math.max(insets.bottom, 16) }}
    >
      <View className="px-5 pt-1">
        {/* Header */}
        <View className="flex-row items-center justify-between mb-4">
          <Text className="text-lg font-extrabold text-text-main">
            {t('chat.editModal.title')}
          </Text>
          <Pressable
            onPress={onClose}
            disabled={isSubmitting}
            hitSlop={8}
            className="h-9 w-9 rounded-full bg-[#FAF5EE] items-center justify-center"
            accessibilityRole="button"
          >
            <X size={18} color="#4B5563" />
          </Pressable>
        </View>

        <ScrollView
          showsVerticalScrollIndicator={false}
          style={{ maxHeight: 440 }}
          keyboardShouldPersistTaps="handled"
        >
          {/* Type Toggle */}
          <View className="flex-row bg-[#F7F1E9] rounded-2xl p-1 mb-4">
            <Pressable
              onPress={() => handleTypeChange('expense')}
              className={`flex-1 py-2.5 rounded-xl items-center ${
                txType === 'expense' ? 'bg-white shadow-xs' : ''
              }`}
            >
              <Text
                className={`text-xs font-extrabold ${
                  txType === 'expense' ? 'text-[#EF4444]' : 'text-text-muted'
                }`}
              >
                {t('chat.expenseBadge')}
              </Text>
            </Pressable>
            <Pressable
              onPress={() => handleTypeChange('income')}
              className={`flex-1 py-2.5 rounded-xl items-center ${
                txType === 'income' ? 'bg-white shadow-xs' : ''
              }`}
            >
              <Text
                className={`text-xs font-extrabold ${
                  txType === 'income' ? 'text-[#10B981]' : 'text-text-muted'
                }`}
              >
                {t('chat.incomeBadge')}
              </Text>
            </Pressable>
          </View>

          {/* Amount */}
          <Text className="text-xs font-bold text-text-muted mb-1.5">
            {t('chat.amountLabel')}
          </Text>
          <TextInput
            value={amountInput}
            onChangeText={(val) => {
              setAmountInput(val.replace(/[^\d.]/g, ''));
              if (errorText) setErrorText('');
            }}
            keyboardType="numeric"
            placeholder="0"
            placeholderTextColor="#9CA3AF"
            className="bg-[#FDF8F2] border border-[#EDE2D4] rounded-2xl px-4 py-3 text-base font-extrabold text-text-main mb-3.5"
          />

          {/* Note */}
          <Text className="text-xs font-bold text-text-muted mb-1.5">
            {t('chat.editModal.noteLabel')}
          </Text>
          <TextInput
            value={noteInput}
            onChangeText={setNoteInput}
            placeholder={t('chat.editModal.notePlaceholder')}
            placeholderTextColor="#9CA3AF"
            maxLength={255}
            className="bg-[#FDF8F2] border border-[#EDE2D4] rounded-2xl px-4 py-3 text-sm font-semibold text-text-main mb-3.5"
          />

          {/* Category */}
          <Text className="text-xs font-bold text-text-muted mb-2">
            {t('chat.categoryLabel')}
          </Text>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={{ gap: 8, paddingBottom: 4 }}
            className="mb-3.5"
          >
            {filteredCategories.map((cat) => {
              const isSelected = cat.id === selectedCategoryId;
              return (
                <Pressable
                  key={cat.id}
                  onPress={() => setSelectedCategoryId(cat.id)}
                  className={`flex-row items-center gap-x-2 rounded-2xl px-3 py-2 border ${
                    isSelected
                      ? 'bg-[#FFF0EA] border-[#FF6B35]'
                      : 'bg-white border-[#EDE2D4]'
                  }`}
                >
                  <CategoryIcon icon={cat.icon} color={cat.color} size={26} />
                  <Text
                    className={`text-xs font-bold ${
                      isSelected ? 'text-[#FF6B35]' : 'text-text-main'
                    }`}
                  >
                    {cat.name}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>

          {/* Wallet */}
          {availableWallets.length > 0 ? (
            <>
              <Text className="text-xs font-bold text-text-muted mb-2">
                {t('chat.walletLabel')}
              </Text>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={{ gap: 8, paddingBottom: 4 }}
                className="mb-3"
              >
                {availableWallets.map((w) => {
                  const isSelected = w.id === selectedWalletId;
                  return (
                    <Pressable
                      key={w.id}
                      onPress={() => setSelectedWalletId(w.id)}
                      className={`flex-row items-center gap-x-2 rounded-2xl px-3 py-2 border ${
                        isSelected
                          ? 'bg-[#FFF0EA] border-[#FF6B35]'
                          : 'bg-white border-[#EDE2D4]'
                      }`}
                    >
                      <PaymentSourceIcon
                        type={w.type}
                        iconKey={w.icon || w.linkedAppPackage}
                        iconBase64={w.iconBase64}
                        brandColor={w.color}
                        size={24}
                      />
                      <Text
                        className={`text-xs font-bold ${
                          isSelected ? 'text-[#FF6B35]' : 'text-text-main'
                        }`}
                      >
                        {w.name}
                      </Text>
                    </Pressable>
                  );
                })}
              </ScrollView>
            </>
          ) : null}

          {errorText ? (
            <Text className="text-xs font-semibold text-[#DC2626] mt-1 mb-2">
              {errorText}
            </Text>
          ) : null}
        </ScrollView>

        {/* Footer Buttons */}
        <View className="flex-row gap-x-2.5 mt-4">
          <Pressable
            onPress={() => void handleSave()}
            disabled={isSubmitting}
            className="flex-1 flex-row items-center justify-center gap-x-1.5 rounded-full py-3.5 bg-[#FAF4EC] border border-[#EDE2D4] active:opacity-80"
          >
            <Check size={16} color="#44403C" strokeWidth={2.3} />
            <Text className="text-xs font-extrabold text-[#44403C]">
              {t('chat.editModal.saveChanges')}
            </Text>
          </Pressable>

          <Pressable
            onPress={() => void handleConfirm()}
            disabled={isSubmitting}
            className="flex-1 flex-row items-center justify-center gap-x-1.5 rounded-full py-3.5 bg-[#FF6B35] active:opacity-85"
          >
            {isSubmitting ? (
              <ActivityIndicator size="small" color="#FFFFFF" />
            ) : (
              <CheckCircle2 size={16} color="#FFFFFF" strokeWidth={2.3} />
            )}
            <Text className="text-xs font-extrabold text-white">
              {t('chat.editModal.saveAndConfirm')}
            </Text>
          </Pressable>
        </View>
      </View>
    </KeyboardAvoidingView>
  );
}

export function EditDraftModal({
  visible,
  draft,
  categories,
  wallets,
  isSubmitting,
  onClose,
  onSaveDraft,
  onSaveAndConfirm,
}: EditDraftModalProps) {
  return (
    <AnimatedBottomSheet visible={visible} onClose={onClose}>
      {draft ? (
        <EditDraftForm
          key={`${draft.messageId}-${draft.amount}-${draft.categoryId}-${draft.walletId}-${draft.note}`}
          draft={draft}
          categories={categories}
          wallets={wallets}
          isSubmitting={isSubmitting}
          onClose={onClose}
          onSaveDraft={onSaveDraft}
          onSaveAndConfirm={onSaveAndConfirm}
        />
      ) : null}
    </AnimatedBottomSheet>
  );
}
