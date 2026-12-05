import React, { useMemo, useState } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import {
  BellRing,
  Calendar,
  Check,
  ChevronDown,
  Landmark,
  Pencil,
  PlusCircle,
  X,
} from 'lucide-react-native';

import { useFinanceStore, type TransactionKind } from '@/stores/finance.store';
import { useSettingsStore, type WalletItem } from '@/stores/settings.store';
import { useToastStore } from '@/stores/toast.store';
import { useResponsive } from '@/hooks/useResponsive';
import {
  formatNumberDots,
  formatShortTime,
  formatVnd,
  getFriendlyDateLabel,
  toDateKey,
} from '@/lib/format';
import { CategoryIcon } from '@/components/ui/CategoryIcon';
import { NumericKeypad } from '@/components/add/NumericKeypad';
import { DateTimePickerModal } from '@/components/add/DateTimePickerModal';

const MAX_DIGITS = 12;

export default function AddTransactionScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { t, i18n } = useTranslation();
  const { isSmallDevice, isTablet, maxContentWidth } = useResponsive();
  const params = useLocalSearchParams<{
    date?: string;
    type?: string;
    amount?: string;
    categoryId?: string;
    walletName?: string;
    note?: string;
    planName?: string;
  }>();

  const categories = useFinanceStore((s) => s.categories);
  const addTransaction = useFinanceStore((s) => s.addTransaction);
  const storeWallets = useSettingsStore((s) => s.wallets);
  const addWallet = useSettingsStore((s) => s.addWallet);
  const showToast = useToastStore((s) => s.showToast);

  const initialType: TransactionKind = params.type === 'income' ? 'income' : 'expense';
  const initialDigits = params.amount ? params.amount.replace(/[^0-9]/g, '') : '';
  const initialDateKey =
    params.date && /^\d{4}-\d{2}-\d{2}$/.test(params.date)
      ? params.date
      : toDateKey(new Date());

  const [txType, setTxType] = useState<TransactionKind>(initialType);
  const [amountDigits, setAmountDigits] = useState<string>(initialDigits);
  const [note, setNote] = useState<string>(params.note ?? '');
  const [selectedDateKey, setSelectedDateKey] = useState<string>(initialDateKey);
  const [selectedTime, setSelectedTime] = useState<string>(() => formatShortTime(new Date()));
  const [selectedWallet, setSelectedWallet] = useState<string>(
    params.walletName || storeWallets[0]?.name || '',
  );
  const [selectedCategoryId, setSelectedCategoryId] = useState<string>(params.categoryId ?? '');
  const [showDateModal, setShowDateModal] = useState(false);
  const [showWalletModal, setShowWalletModal] = useState(false);
  const [isAddingWallet, setIsAddingWallet] = useState(false);
  const [newWalletName, setNewWalletName] = useState('');
  const [newWalletType, setNewWalletType] = useState<WalletItem['type']>('bank');
  const [newWalletBalance, setNewWalletBalance] = useState('');

  const isExpense = txType === 'expense';
  const accentColor = isExpense ? '#FF6B35' : '#10B981';

  const filteredCategories = useMemo(
    () => categories.filter((c) => c.type === txType),
    [categories, txType],
  );

  const activeCategory = useMemo(
    () =>
      filteredCategories.find((c) => c.id === selectedCategoryId) ??
      filteredCategories[0] ??
      null,
    [filteredCategories, selectedCategoryId],
  );

  const handleToggleType = (nextType: TransactionKind) => {
    if (nextType === txType) return;
    setTxType(nextType);
    setSelectedCategoryId('');
  };

  const handleDigit = (digit: string) => {
    setAmountDigits((prev) => {
      if (prev.length >= MAX_DIGITS) return prev;
      if (prev === '' || prev === '0') return digit;
      return `${prev}${digit}`;
    });
  };

  const handleTripleZero = () => {
    setAmountDigits((prev) => {
      if (!prev || prev === '0') return '';
      const next = `${prev}000`;
      return next.length > MAX_DIGITS ? prev : next;
    });
  };

  const handleBackspace = () => {
    setAmountDigits((prev) => prev.slice(0, -1));
  };

  const handleClear = () => {
    setAmountDigits('');
  };

  const handleSave = async () => {
    const numericAmount = Number.parseInt(amountDigits, 10) || 0;
    if (numericAmount <= 0) {
      showToast({ type: 'error', message: t('addTx.enterValidAmount') });
      return;
    }

    await addTransaction({
      type: txType,
      amount: numericAmount,
      categoryId: activeCategory?.id ?? (isExpense ? 'exp-other' : 'inc-other'),
      walletName: selectedWallet || t('addTx.unassignedWallet'),
      note:
        note.trim() ||
        activeCategory?.name ||
        (isExpense ? t('addTx.expense') : t('addTx.income')),
      date: selectedDateKey,
      time: selectedTime,
    });

    showToast({ type: 'success', message: t('addTx.savedSuccess') });
    router.back();
  };

  const handleCreateWallet = async () => {
    const trimmed = newWalletName.trim();
    if (!trimmed) {
      showToast({ type: 'error', message: t('addTx.enterWalletName') });
      return;
    }

    const balanceNum = Number.parseInt(newWalletBalance.replace(/[^0-9]/g, ''), 10) || 0;
    const created: WalletItem = {
      id: `wallet-${Date.now()}`,
      name: trimmed,
      type: newWalletType,
      balance: balanceNum,
      color: newWalletType === 'bank' ? '#059669' : newWalletType === 'wallet' ? '#D82D8B' : '#F59E0B',
      isDefault: storeWallets.length === 0,
    };

    await addWallet(created);
    setSelectedWallet(created.name);
    setNewWalletName('');
    setNewWalletBalance('');
    setIsAddingWallet(false);
    setShowWalletModal(false);
    showToast({ type: 'success', message: t('addTx.walletAdded', { name: created.name }) });
  };

  const formattedAmount = formatNumberDots(amountDigits);

  return (
    <View className="flex-1 bg-[#FDF8F2]" style={{ paddingTop: insets.top }}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        className="flex-1 self-center w-full"
        style={{ maxWidth: isTablet ? maxContentWidth : undefined }}
      >
        {/* Top Modal Handle + Close Button */}
        <View className="flex-row items-center justify-between px-4 pt-2 pb-1">
          <View className="w-11" />
          <View className="h-1.5 w-10 rounded-full bg-[#E5DCD0]" />
          <Pressable
            onPress={() => router.back()}
            hitSlop={8}
            className="h-11 w-11 rounded-full bg-white border border-[#EFE6DA] items-center justify-center shadow-sm"
            accessibilityRole="button"
            accessibilityLabel={t('dateTime.cancel')}
          >
            <X size={20} color="#4B5563" />
          </Pressable>
        </View>

        <ScrollView
          className="flex-1 px-4"
          contentContainerStyle={{ paddingBottom: 10 }}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {params.planName ? (
            <View className="flex-row items-center gap-x-2 bg-[#FFF0EA] border border-[#FFD6C4] rounded-2xl px-3.5 py-2.5 mb-2.5">
              <BellRing size={16} color="#FF6B35" />
              <Text className="text-xs font-semibold text-[#FF6B35] flex-1">
                {t('addTx.fromRecurring', { name: params.planName })}
              </Text>
            </View>
          ) : null}

          {/* Chi tiêu / Thu nhập Toggle */}
          <View style={styles.toggleWrap}>
            <Pressable
              onPress={() => handleToggleType('expense')}
              style={[styles.toggleBtn, isExpense && styles.toggleExpenseActive]}
              accessibilityRole="tab"
              accessibilityState={{ selected: isExpense }}
            >
              <View className="h-2.5 w-2.5 rounded-full bg-[#EF4444]" />
              <Text
                style={[
                  styles.toggleText,
                  isExpense ? styles.toggleExpenseText : styles.toggleInactiveText,
                ]}
              >
                {t('addTx.expense')}
              </Text>
            </Pressable>

            <Pressable
              onPress={() => handleToggleType('income')}
              style={[styles.toggleBtn, !isExpense && styles.toggleIncomeActive]}
              accessibilityRole="tab"
              accessibilityState={{ selected: !isExpense }}
            >
              <View className="h-2.5 w-2.5 rounded-full bg-[#10B981]" />
              <Text
                style={[
                  styles.toggleText,
                  !isExpense ? styles.toggleIncomeText : styles.toggleInactiveText,
                ]}
              >
                {t('addTx.income')}
              </Text>
            </Pressable>
          </View>

          {/* Large Amount Display */}
          <View className={`items-center justify-center ${isSmallDevice ? 'py-1 mb-2' : 'py-2 mb-3'}`}>
            <Text
              className={`${isSmallDevice ? 'text-3xl' : 'text-4xl'} font-extrabold tracking-tight ${
                isExpense ? 'text-[#EF4444]' : 'text-[#10B981]'
              }`}
              numberOfLines={1}
              adjustsFontSizeToFit
            >
              {isExpense ? '- ' : '+ '}
              {formattedAmount} ₫
            </Text>
          </View>

          {/* Note Input Pill */}
          <View className="flex-row items-center bg-white border border-[#EDE3D6] rounded-2xl px-3.5 py-2.5 mb-2.5 shadow-sm">
            <Pencil size={16} color={accentColor} />
            <TextInput
              className="flex-1 ml-2.5 text-sm font-medium text-text-main py-0.5"
              placeholder={
                isExpense
                  ? t('addTx.expenseNotePlaceholder')
                  : t('addTx.incomeNotePlaceholder')
              }
              placeholderTextColor="#9CA3AF"
              value={note}
              onChangeText={setNote}
              returnKeyType="done"
            />
          </View>

          {/* Date/Time & Wallet Selector */}
          <View className="flex-row gap-2.5 mb-3.5">
            <Pressable
              onPress={() => setShowDateModal(true)}
              className="flex-1 min-h-[44px] flex-row items-center justify-between bg-white border border-[#EDE3D6] rounded-2xl px-3 py-2 shadow-sm"
              accessibilityRole="button"
            >
              <View className="flex-row items-center gap-x-2 flex-1 pr-1">
                <Calendar size={16} color={accentColor} />
                <Text className="text-xs font-bold text-text-main" numberOfLines={1}>
                  {getFriendlyDateLabel(selectedDateKey, selectedTime, i18n.language)}
                </Text>
              </View>
              <ChevronDown size={15} color="#9CA3AF" />
            </Pressable>

            <Pressable
              onPress={() => {
                setIsAddingWallet(false);
                setShowWalletModal(true);
              }}
              className="flex-1 min-h-[44px] flex-row items-center justify-between bg-white border border-[#EDE3D6] rounded-2xl px-3 py-2 shadow-sm"
              accessibilityRole="button"
            >
              <View className="flex-row items-center gap-x-2 flex-1 pr-1">
                <Landmark size={16} color={accentColor} />
                <Text
                  className={`text-xs font-bold ${
                    selectedWallet ? 'text-text-main' : 'text-text-muted'
                  }`}
                  numberOfLines={1}
                >
                  {selectedWallet || t('addTx.selectWallet')}
                </Text>
              </View>
              <ChevronDown size={15} color="#9CA3AF" />
            </Pressable>
          </View>

          {/* Categories Grid */}
          <View className="flex-row items-center justify-between mb-2 px-0.5">
            <Text className="text-[11px] font-extrabold tracking-wider text-text-muted uppercase">
              {isExpense ? t('addTx.expenseCategories') : t('addTx.incomeCategories')}
            </Text>
            <Text className="text-[11px] font-bold" style={{ color: accentColor }}>
              {t('addTx.categoryCount', { count: filteredCategories.length })}
            </Text>
          </View>

          <View className="flex-row flex-wrap justify-between gap-y-2">
            {filteredCategories.map((cat) => {
              const isSelected = activeCategory?.id === cat.id;
              return (
                <Pressable
                  key={cat.id}
                  onPress={() => setSelectedCategoryId(cat.id)}
                  style={[
                    styles.catCard,
                    { paddingVertical: isSmallDevice ? 8 : 10 },
                    isSelected
                      ? isExpense
                        ? styles.catCardExpenseActive
                        : styles.catCardIncomeActive
                      : styles.catCardDefault,
                  ]}
                  accessibilityRole="button"
                  accessibilityState={{ selected: isSelected }}
                >
                  <CategoryIcon
                    icon={cat.icon}
                    color={cat.color}
                    size={isSmallDevice ? 32 : 36}
                  />
                  <Text
                    style={[
                      styles.catLabel,
                      isSelected
                        ? isExpense
                          ? styles.catLabelExpenseActive
                          : styles.catLabelIncomeActive
                        : styles.catLabelDefault,
                    ]}
                    numberOfLines={1}
                  >
                    {cat.name}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </ScrollView>

        <NumericKeypad
          onDigit={handleDigit}
          onTripleZero={handleTripleZero}
          onClear={handleClear}
          onBackspace={handleBackspace}
          onSave={handleSave}
          accentColor={accentColor}
        />
      </KeyboardAvoidingView>

      {/* Date & Analog Clock Picker */}
      <DateTimePickerModal
        visible={showDateModal}
        dateKey={selectedDateKey}
        time={selectedTime}
        accentColor={accentColor}
        onClose={() => setShowDateModal(false)}
        onConfirm={(nextDate, nextTime) => {
          setSelectedDateKey(nextDate);
          setSelectedTime(nextTime);
          setShowDateModal(false);
        }}
      />

      {/* Wallet Picker & Add Wallet Modal */}
      <Modal
        visible={showWalletModal}
        transparent
        animationType="fade"
        onRequestClose={() => setShowWalletModal(false)}
      >
        <Pressable
          onPress={() => setShowWalletModal(false)}
          className="flex-1 bg-black/40 justify-center px-6"
        >
          <Pressable
            onPress={() => {}}
            className="bg-white rounded-3xl p-5 border border-[#F3EAE0]"
          >
            {!isAddingWallet ? (
              <>
                <Text className="text-base font-extrabold text-text-main mb-3">
                  {t('addTx.chooseWalletTitle')}
                </Text>

                {storeWallets.length === 0 ? (
                  <View className="bg-[#FAF5EE] rounded-2xl p-4 mb-3 border border-[#EDE3D6]">
                    <Text className="text-xs font-medium text-text-muted text-center">
                      {t('addTx.noWalletsYet')}
                    </Text>
                  </View>
                ) : (
                  <View className="gap-y-2 mb-3">
                    {storeWallets.map((wallet) => {
                      const active = wallet.name === selectedWallet;
                      return (
                        <Pressable
                          key={wallet.id}
                          onPress={() => {
                            setSelectedWallet(wallet.name);
                            setShowWalletModal(false);
                          }}
                          className={`flex-row items-center justify-between rounded-2xl px-4 py-3 border ${
                            active
                              ? 'bg-[#FFF0EA] border-[#FF6B35]'
                              : 'bg-[#FAF5EE] border-[#EDE3D6]'
                          }`}
                        >
                          <View className="flex-1 pr-2">
                            <Text
                              className={`text-sm font-bold ${
                                active ? 'text-[#FF6B35]' : 'text-text-main'
                              }`}
                            >
                              {wallet.name}
                            </Text>
                            <Text className="text-xs text-text-muted mt-0.5">
                              {t('addTx.walletBalance', {
                                balance: formatVnd(wallet.balance),
                              })}
                            </Text>
                          </View>
                          {active ? <Check size={18} color="#FF6B35" strokeWidth={2.5} /> : null}
                        </Pressable>
                      );
                    })}
                  </View>
                )}

                <Pressable
                  onPress={() => setIsAddingWallet(true)}
                  className="flex-row items-center justify-center gap-x-2 rounded-2xl py-3 border border-dashed border-[#FF6B35] bg-[#FFF8F4]"
                  accessibilityRole="button"
                >
                  <PlusCircle size={17} color="#FF6B35" />
                  <Text className="text-xs font-extrabold text-[#FF6B35]">
                    {t('addTx.otherWallet')}
                  </Text>
                </Pressable>
              </>
            ) : (
              <>
                <View className="flex-row items-center justify-between mb-3">
                  <Text className="text-base font-extrabold text-text-main">
                    {t('addTx.addWalletTitle')}
                  </Text>
                  <Pressable onPress={() => setIsAddingWallet(false)} hitSlop={8}>
                    <Text className="text-xs font-bold text-text-muted">
                      {t('addTx.back')}
                    </Text>
                  </Pressable>
                </View>

                <Text className="text-xs font-bold text-text-muted mb-1.5">
                  {t('addTx.walletNameLabel')}
                </Text>
                <TextInput
                  className="bg-[#FAF5EE] border border-[#EDE3D6] rounded-2xl px-3.5 py-2.5 text-sm font-semibold text-text-main mb-3"
                  placeholder={t('addTx.walletNamePlaceholder')}
                  placeholderTextColor="#9CA3AF"
                  value={newWalletName}
                  onChangeText={setNewWalletName}
                />

                <Text className="text-xs font-bold text-text-muted mb-1.5">
                  {t('addTx.walletTypeLabel')}
                </Text>
                <View className="flex-row gap-2 mb-3">
                  {(
                    [
                      { key: 'bank', label: t('addTx.typeBank') },
                      { key: 'wallet', label: t('addTx.typeWallet') },
                      { key: 'cash', label: t('addTx.typeCash') },
                    ] as const
                  ).map((opt) => (
                    <Pressable
                      key={opt.key}
                      onPress={() => setNewWalletType(opt.key)}
                      className={`flex-1 py-2.5 rounded-xl border items-center ${
                        newWalletType === opt.key
                          ? 'bg-[#FFF0EA] border-[#FF6B35]'
                          : 'bg-[#FAF5EE] border-[#EDE3D6]'
                      }`}
                    >
                      <Text
                        className={`text-xs font-bold ${
                          newWalletType === opt.key ? 'text-[#FF6B35]' : 'text-text-main'
                        }`}
                      >
                        {opt.label}
                      </Text>
                    </Pressable>
                  ))}
                </View>

                <Text className="text-xs font-bold text-text-muted mb-1.5">
                  {t('addTx.initialBalanceLabel')}
                </Text>
                <TextInput
                  className="bg-[#FAF5EE] border border-[#EDE3D6] rounded-2xl px-3.5 py-2.5 text-sm font-semibold text-text-main mb-4"
                  placeholder="0"
                  placeholderTextColor="#9CA3AF"
                  keyboardType="numeric"
                  value={newWalletBalance}
                  onChangeText={setNewWalletBalance}
                />

                <Pressable
                  onPress={handleCreateWallet}
                  className="rounded-2xl bg-[#FF6B35] py-3.5 items-center"
                >
                  <Text className="text-sm font-extrabold text-white">
                    {t('addTx.addAndSelectWallet')}
                  </Text>
                </Pressable>
              </>
            )}
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  toggleWrap: {
    flexDirection: 'row',
    borderRadius: 999,
    backgroundColor: '#F3ECE3',
    padding: 4,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#EAE0D3',
  },
  toggleBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 10,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: 'transparent',
  },
  toggleExpenseActive: {
    backgroundColor: '#FEF2F2',
    borderColor: '#FECACA',
  },
  toggleIncomeActive: {
    backgroundColor: '#ECFDF5',
    borderColor: '#A7F3D0',
  },
  toggleText: {
    fontSize: 14,
    fontFamily: 'BeVietnamPro_800ExtraBold',
  },
  toggleExpenseText: {
    color: '#EF4444',
  },
  toggleIncomeText: {
    color: '#10B981',
  },
  toggleInactiveText: {
    color: '#6B7280',
  },
  catCard: {
    width: '23.5%',
    borderRadius: 16,
    paddingHorizontal: 4,
    alignItems: 'center',
    borderWidth: 1,
  },
  catCardExpenseActive: {
    backgroundColor: '#FFF5F0',
    borderColor: '#FF6B35',
  },
  catCardIncomeActive: {
    backgroundColor: '#ECFDF5',
    borderColor: '#10B981',
  },
  catCardDefault: {
    backgroundColor: '#FFFFFF',
    borderColor: '#EFE6DA',
  },
  catLabel: {
    marginTop: 4,
    fontSize: 11,
    fontFamily: 'BeVietnamPro_700Bold',
    textAlign: 'center',
  },
  catLabelExpenseActive: {
    color: '#FF6B35',
  },
  catLabelIncomeActive: {
    color: '#10B981',
  },
  catLabelDefault: {
    color: '#1F2937',
  },
});