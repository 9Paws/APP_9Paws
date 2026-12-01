import React, { useMemo, useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { BellRing, TrendingDown, TrendingUp } from 'lucide-react-native';

import { useAuthStore } from '@/stores/auth.store';
import { useFinanceStore, type TransactionKind } from '@/stores/finance.store';
import { useToastStore } from '@/stores/toast.store';
import { Button } from '@/components/ui/Button';
import { CategoryIcon } from '@/components/ui/CategoryIcon';
import { LoginRequiredModal } from '@/components/ui/LoginRequiredModal';

export default function AddScreen() {
  const {
    redirect,
    type: paramType,
    amount: paramAmount,
    categoryId: paramCategoryId,
    note: paramNote,
    planName: paramPlanName,
  } = useLocalSearchParams<{
    redirect?: string;
    type?: string;
    amount?: string;
    categoryId?: string;
    note?: string;
    planName?: string;
  }>();
  const { t } = useTranslation();
  const { isAuthenticated } = useAuthStore();
  const showToast = useToastStore((s) => s.showToast);
  const categories = useFinanceStore((s) => s.categories);

  const prefillKey = `${paramType ?? ''}|${paramAmount ?? ''}|${paramCategoryId ?? ''}|${paramNote ?? ''}`;
  const [draft, setDraft] = useState<{
    key: string;
    txType?: TransactionKind;
    amount?: string;
    categoryId?: string;
    note?: string;
  }>({ key: prefillKey });
  const [showLoginModal, setShowLoginModal] = useState(false);

  const isCurrentDraft = draft.key === prefillKey;
  const txType: TransactionKind =
    (isCurrentDraft ? draft.txType : undefined) ?? (paramType === 'income' ? 'income' : 'expense');
  const amount = (isCurrentDraft ? draft.amount : undefined) ?? paramAmount ?? '';
  const selectedCategoryId = (isCurrentDraft ? draft.categoryId : undefined) ?? paramCategoryId ?? '';
  const note = (isCurrentDraft ? draft.note : undefined) ?? paramNote ?? '';

  const updateDraft = (patch: Partial<Omit<typeof draft, 'key'>>) => {
    setDraft((prev) => ({
      ...(prev.key === prefillKey ? prev : {}),
      key: prefillKey,
      ...patch,
    }));
  };

  const filteredCategories = useMemo(
    () => categories.filter((c) => c.type === txType),
    [categories, txType],
  );

  const activeCategory = useMemo(
    () =>
      filteredCategories.find((c) => c.id === selectedCategoryId) ?? filteredCategories[0] ?? null,
    [filteredCategories, selectedCategoryId],
  );

  const getRedirectPath = () => {
    if (redirect && redirect.startsWith('/')) {
      return redirect;
    }
    return '/(tabs)/add';
  };

  const handleSavePress = () => {
    if (!isAuthenticated) {
      setShowLoginModal(true);
      return;
    }
    const numericAmount = parseFloat(amount.replace(/[^0-9]/g, '')) || 0;
    if (numericAmount <= 0) {
      showToast({ type: 'error', message: t('tabs.enterAmountError') });
      return;
    }
    showToast({ type: 'success', message: t('tabs.addSuccess') });
    updateDraft({ amount: '', note: '' });
  };

  return (
    <SafeAreaView className="flex-1 bg-background-warm">
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        className="flex-1"
      >
        <ScrollView
          className="flex-1 px-5 pt-4"
          contentContainerStyle={{ paddingBottom: 32 }}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {paramPlanName ? (
            <View className="flex-row items-center gap-x-2.5 bg-brand-light border border-orange-200 rounded-2xl px-4 py-3 mb-4">
              <BellRing size={18} color="#F15C22" />
              <Text className="text-xs font-semibold text-brand flex-1">
                {t('tabs.fromRecurringBanner', { name: paramPlanName })}
              </Text>
            </View>
          ) : null}

          <View className="bg-white rounded-3xl p-5 shadow-sm border border-gray-100">
            <Text className="text-xl font-extrabold text-text-main mb-1">
              {t('tabs.addTitle')}
            </Text>
            <Text className="text-xs text-text-muted mb-5">{t('tabs.addDesc')}</Text>

            <View className="flex-row gap-3 mb-5">
              <TouchableOpacity
                activeOpacity={0.75}
                onPress={() => updateDraft({ txType: 'expense', categoryId: '' })}
                className={`flex-1 flex-row py-3 items-center justify-center gap-x-2 rounded-2xl border ${
                  txType === 'expense'
                    ? 'bg-red-50 border-red-300'
                    : 'bg-gray-50 border-gray-200'
                }`}
              >
                <TrendingDown size={17} color={txType === 'expense' ? '#EF4444' : '#9CA3AF'} />
                <Text
                  className={`text-sm font-bold ${
                    txType === 'expense' ? 'text-red-600' : 'text-text-muted'
                  }`}
                >
                  {t('categories.typeExpense')}
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                activeOpacity={0.75}
                onPress={() => updateDraft({ txType: 'income', categoryId: '' })}
                className={`flex-1 flex-row py-3 items-center justify-center gap-x-2 rounded-2xl border ${
                  txType === 'income'
                    ? 'bg-emerald-50 border-emerald-300'
                    : 'bg-gray-50 border-gray-200'
                }`}
              >
                <TrendingUp size={17} color={txType === 'income' ? '#059669' : '#9CA3AF'} />
                <Text
                  className={`text-sm font-bold ${
                    txType === 'income' ? 'text-emerald-600' : 'text-text-muted'
                  }`}
                >
                  {t('categories.typeIncome')}
                </Text>
              </TouchableOpacity>
            </View>

            <View className="mb-5">
              <Text className="text-xs font-bold text-text-muted mb-1.5">
                {t('recurringTransactions.amountLabel')}
              </Text>
              <TextInput
                className="bg-gray-50 border border-gray-200 rounded-2xl px-4 py-3.5 text-xl font-extrabold text-brand"
                placeholder="0 ₫"
                placeholderTextColor="#9CA3AF"
                keyboardType="numeric"
                value={amount}
                onChangeText={(val) => updateDraft({ amount: val })}
              />
            </View>

            <View className="mb-5">
              <Text className="text-xs font-bold text-text-muted mb-2">
                {t('recurringTransactions.categoryLabel')}
              </Text>
              <View className="flex-row flex-wrap gap-2">
                {filteredCategories.map((cat) => {
                  const isSelected = activeCategory?.id === cat.id;
                  return (
                    <Pressable
                      key={cat.id}
                      onPress={() => updateDraft({ categoryId: cat.id })}
                      className={`flex-row items-center gap-x-2 rounded-2xl border px-3 py-2 ${
                        isSelected
                          ? 'bg-brand-light border-brand'
                          : 'bg-gray-50 border-gray-200'
                      }`}
                    >
                      <CategoryIcon icon={cat.icon} color={cat.color} size={26} />
                      <Text
                        className={`text-xs font-bold ${
                          isSelected ? 'text-brand' : 'text-text-main'
                        }`}
                      >
                        {cat.name}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>

            <View className="mb-6">
              <Text className="text-xs font-bold text-text-muted mb-1.5">
                {t('recurringTransactions.noteLabel')}
              </Text>
              <TextInput
                className="bg-gray-50 border border-gray-200 rounded-2xl px-4 py-3 text-sm text-text-main"
                placeholder={t('recurringTransactions.notePlaceholder')}
                placeholderTextColor="#9CA3AF"
                value={note}
                onChangeText={(val) => updateDraft({ note: val })}
                multiline
                numberOfLines={3}
              />
            </View>

            <Button
              title={t('common.save')}
              onPress={handleSavePress}
              variant="primary"
            />

            {!isAuthenticated && (
              <Text className="mt-3 text-center text-xs text-text-muted">
                {t('tabs.addDesc')}
              </Text>
            )}
          </View>
        </ScrollView>
      </KeyboardAvoidingView>

      <LoginRequiredModal
        visible={showLoginModal}
        onClose={() => setShowLoginModal(false)}
        redirect={getRedirectPath()}
        title={t('tabs.loginToSaveTitle')}
        message={t('tabs.loginToSaveMessage')}
      />
    </SafeAreaView>
  );
}