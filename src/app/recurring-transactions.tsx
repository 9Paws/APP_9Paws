import React, { useMemo, useState } from 'react';
import {
  Keyboard,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import {
  ArrowLeft,
  BellRing,
  Calendar,
  Check,
  Pencil,
  Plus,
  Trash2,
} from 'lucide-react-native';

import { AnimatedSwitch } from '@/components/ui/AnimatedSwitch';
import { CategoryIcon } from '@/components/ui/CategoryIcon';
import { Dropdown, type DropdownOption } from '@/components/ui/Dropdown';
import { Input } from '@/components/ui/Input';
import {
  useFinanceStore,
  type RecurringFrequency,
  type RecurringTransaction,
  type TransactionKind,
} from '@/stores/finance.store';
import { useToastStore } from '@/stores/toast.store';
import { formatShortDate } from '@/lib/format';

function SectionLabel({ text }: { text: string }) {
  return (
    <View className="flex-row items-center gap-x-2 mb-2">
      <View className="h-4 w-1 rounded-full bg-brand" />
      <Text className="text-sm font-bold text-text-main">{text}</Text>
    </View>
  );
}

function addFrequencyStep(date: Date, frequency: RecurringFrequency): Date {
  const next = new Date(date);
  switch (frequency) {
    case 'daily':
      next.setDate(next.getDate() + 1);
      break;
    case 'weekly':
      next.setDate(next.getDate() + 7);
      break;
    case 'monthly':
      next.setMonth(next.getMonth() + 1);
      break;
    case 'yearly':
      next.setFullYear(next.getFullYear() + 1);
      break;
  }
  return next;
}

function buildSchedulePreview(
  startDateStr: string,
  frequency: RecurringFrequency,
  lang: string,
): string {
  const base = new Date(startDateStr);
  const start = Number.isNaN(base.getTime()) ? new Date() : base;
  const second = addFrequencyStep(start, frequency);
  const third = addFrequencyStep(second, frequency);
  return `${formatShortDate(start.toISOString(), lang)} • ${formatShortDate(second.toISOString(), lang)} • ${formatShortDate(third.toISOString(), lang)}`;
}

const AMOUNT_FORMATTER = new Intl.NumberFormat('vi-VN');

export default function RecurringTransactionsScreen() {
  const router = useRouter();
  const { t, i18n } = useTranslation();
  const showToast = useToastStore((s) => s.showToast);

  const categories = useFinanceStore((s) => s.categories);
  const recurringPlans = useFinanceStore((s) => s.recurringPlans);
  const addRecurringPlan = useFinanceStore((s) => s.addRecurringPlan);
  const updateRecurringPlan = useFinanceStore((s) => s.updateRecurringPlan);
  const deleteRecurringPlan = useFinanceStore((s) => s.deleteRecurringPlan);
  const toggleRecurringPlan = useFinanceStore((s) => s.toggleRecurringPlan);

  const [isModalVisible, setIsModalVisible] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);

  const [name, setName] = useState('');
  const [txType, setTxType] = useState<TransactionKind>('expense');
  const [categoryId, setCategoryId] = useState('exp-home');
  const [frequency, setFrequency] = useState<RecurringFrequency>('monthly');
  const [startDate, setStartDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [amount, setAmount] = useState('');
  const [repeatCount, setRepeatCount] = useState<string>('unlimited');
  const [note, setNote] = useState('');
  const [isEnabled, setIsEnabled] = useState(true);

  const typeOptions = useMemo<DropdownOption[]>(
    () => [
      { value: 'expense', label: t('recurringTransactions.typeExpense') },
      { value: 'income', label: t('recurringTransactions.typeIncome') },
    ],
    [t],
  );

  const frequencyOptions = useMemo<DropdownOption[]>(
    () => [
      { value: 'daily', label: t('recurringTransactions.frequencyDaily') },
      { value: 'weekly', label: t('recurringTransactions.frequencyWeekly') },
      { value: 'monthly', label: t('recurringTransactions.frequencyMonthly') },
      { value: 'yearly', label: t('recurringTransactions.frequencyYearly') },
    ],
    [t],
  );

  const repeatOptions = useMemo<DropdownOption[]>(
    () => [
      { value: 'unlimited', label: t('recurringTransactions.repeatUnlimited') },
      { value: '3', label: t('recurringTransactions.repeatTimes', { count: 3 }) },
      { value: '6', label: t('recurringTransactions.repeatTimes', { count: 6 }) },
      { value: '12', label: t('recurringTransactions.repeatTimes', { count: 12 }) },
      { value: '24', label: t('recurringTransactions.repeatTimes', { count: 24 }) },
    ],
    [t],
  );

  const categoryOptions = useMemo<DropdownOption[]>(() => {
    return categories
      .filter((c) => c.type === txType)
      .map((cat) => ({
        value: cat.id,
        label: cat.name,
        icon: <CategoryIcon icon={cat.icon} color={cat.color} size={34} />,
      }));
  }, [categories, txType]);

  const openAddModal = () => {
    setEditingId(null);
    setName('');
    setTxType('expense');
    const firstExp = categories.find((c) => c.type === 'expense');
    setCategoryId(firstExp?.id ?? '');
    setFrequency('monthly');
    setStartDate(new Date().toISOString().split('T')[0]);
    setAmount('');
    setRepeatCount('unlimited');
    setNote('');
    setIsEnabled(true);
    setIsModalVisible(true);
  };

  const openEditModal = (plan: RecurringTransaction) => {
    setEditingId(plan.id);
    setName(plan.name);
    setTxType(plan.type);
    setCategoryId(plan.categoryId);
    setFrequency(plan.frequency);
    setStartDate(plan.startDate);
    setAmount(String(plan.amount));
    setRepeatCount(plan.repeatCount === null ? 'unlimited' : String(plan.repeatCount));
    setNote(plan.note);
    setIsEnabled(plan.isEnabled);
    setIsModalVisible(true);
  };

  const shiftStartDate = (daysDelta: number) => {
    const parsed = new Date(startDate);
    const next = Number.isNaN(parsed.getTime()) ? new Date() : parsed;
    next.setDate(next.getDate() + daysDelta);
    setStartDate(next.toISOString().split('T')[0]);
  };

  const handleSave = async () => {
    const trimmedName = name.trim();
    const numericAmount = parseFloat(amount.replace(/[^0-9]/g, '')) || 0;
    if (!trimmedName || numericAmount <= 0) return;

    const resolvedRepeat = repeatCount === 'unlimited' ? null : parseInt(repeatCount, 10) || null;
    const payload = {
      name: trimmedName,
      type: txType,
      categoryId,
      frequency,
      startDate,
      amount: numericAmount,
      repeatCount: resolvedRepeat,
      note: note.trim(),
      isEnabled,
    };

    if (editingId) {
      await updateRecurringPlan(editingId, payload);
    } else {
      await addRecurringPlan(payload);
    }

    setIsModalVisible(false);
    showToast({ type: 'success', message: t('recurringTransactions.saveSuccess') });
  };

  const handleDelete = async (id: string) => {
    await deleteRecurringPlan(id);
    showToast({ type: 'success', message: t('recurringTransactions.deleteSuccess') });
  };

  const handleRecordNow = (plan: RecurringTransaction) => {
    router.push({
      pathname: '/add-transaction',
      params: {
        type: plan.type,
        amount: String(plan.amount),
        categoryId: plan.categoryId,
        note: plan.note || plan.name,
        planName: plan.name,
      },
    });
  };

  const frequencyLabel = (freq: RecurringFrequency) => {
    switch (freq) {
      case 'daily':
        return t('recurringTransactions.frequencyDaily');
      case 'weekly':
        return t('recurringTransactions.frequencyWeekly');
      case 'monthly':
        return t('recurringTransactions.frequencyMonthly');
      case 'yearly':
        return t('recurringTransactions.frequencyYearly');
    }
  };

  const canSubmit = name.trim().length > 0 && (parseFloat(amount.replace(/[^0-9]/g, '')) || 0) > 0;

  return (
    <SafeAreaView className="flex-1 bg-background-warm">
      {/* Header */}
      <View className="flex-row items-center justify-between px-5 pt-3 pb-3">
        <TouchableOpacity
          activeOpacity={0.75}
          onPress={() => router.back()}
          hitSlop={8}
          className="h-10 w-10 rounded-full bg-white border border-gray-100 items-center justify-center shadow-sm"
        >
          <ArrowLeft size={20} color="#1F2937" />
        </TouchableOpacity>

        <Text className="text-lg font-extrabold text-text-main">
          {t('recurringTransactions.title')}
        </Text>

        <TouchableOpacity
          activeOpacity={0.8}
          onPress={openAddModal}
          hitSlop={8}
          className="h-10 w-10 rounded-full bg-brand items-center justify-center shadow-sm"
        >
          <Plus size={20} color="#FFFFFF" strokeWidth={2.5} />
        </TouchableOpacity>
      </View>

      <ScrollView
        className="flex-1 px-5"
        contentContainerStyle={{ paddingBottom: 36 }}
        showsVerticalScrollIndicator={false}
      >
        <View className="flex-row items-center gap-x-2.5 bg-brand-light border border-orange-200/70 rounded-2xl px-4 py-3 mb-4">
          <BellRing size={18} color="#F15C22" />
          <Text className="text-xs text-text-main font-medium flex-1 leading-4">
            {t('recurringTransactions.subtitle')}
          </Text>
        </View>

        {recurringPlans.length === 0 ? (
          <Pressable
            onPress={openAddModal}
            className="bg-white rounded-3xl p-7 border border-gray-100 shadow-sm items-center active:opacity-90"
          >
            <View className="h-14 w-14 rounded-2xl bg-brand-light items-center justify-center mb-3">
              <Calendar size={26} color="#F15C22" />
            </View>
            <Text className="text-base font-bold text-text-main mb-1.5 text-center">
              {t('recurringTransactions.emptyTitle')}
            </Text>
            <Text className="text-xs text-text-muted text-center leading-5">
              {t('recurringTransactions.empty')}
            </Text>
          </Pressable>
        ) : (
          <View className="gap-y-3">
            {recurringPlans.map((plan) => {
              const cat = categories.find((c) => c.id === plan.categoryId);
              const isIncome = plan.type === 'income';

              return (
                <View
                  key={plan.id}
                  className="bg-white rounded-3xl p-4 border border-gray-100 shadow-sm"
                >
                  <View className="flex-row items-center">
                    <CategoryIcon
                      icon={cat?.icon ?? 'Package'}
                      color={cat?.color ?? '#F15C22'}
                      size={44}
                    />
                    <View className="flex-1 min-w-0 ml-3">
                      <Text className="text-sm font-bold text-text-main" numberOfLines={1}>
                        {plan.name}
                      </Text>
                      <Text className="text-xs text-text-muted mt-0.5" numberOfLines={1}>
                        {frequencyLabel(plan.frequency)} • {cat?.name ?? ''} •{' '}
                        {formatShortDate(plan.startDate, i18n.language)}
                      </Text>
                    </View>
                    <Text
                      className={`text-sm font-extrabold ml-2 ${
                        isIncome ? 'text-emerald-600' : 'text-red-500'
                      }`}
                      style={{ fontVariant: ['tabular-nums'] }}
                    >
                      {isIncome ? '+' : '-'}
                      {AMOUNT_FORMATTER.format(plan.amount)} ₫
                    </Text>
                  </View>

                  <View className="h-px bg-gray-100 my-3" />

                  <View className="flex-row items-center justify-between">
                    <TouchableOpacity
                      activeOpacity={0.75}
                      onPress={() => handleRecordNow(plan)}
                      className="rounded-full bg-brand-light px-3.5 py-1.5"
                    >
                      <Text className="text-xs font-bold text-brand">
                        {t('recurringTransactions.recordNow')}
                      </Text>
                    </TouchableOpacity>

                    <View className="flex-row items-center gap-x-2">
                      <AnimatedSwitch
                        value={plan.isEnabled}
                        onValueChange={(v) => toggleRecurringPlan(plan.id, v)}
                        trackColor={{ false: '#E5E7EB', true: '#F15C22' }}
                        thumbColor="#FFFFFF"
                      />
                      <TouchableOpacity
                        activeOpacity={0.7}
                        onPress={() => openEditModal(plan)}
                        className="h-9 w-9 rounded-xl items-center justify-center bg-gray-50"
                      >
                        <Pencil size={15} color="#4B5563" />
                      </TouchableOpacity>
                      <TouchableOpacity
                        activeOpacity={0.7}
                        onPress={() => handleDelete(plan.id)}
                        className="h-9 w-9 rounded-xl items-center justify-center bg-red-50"
                      >
                        <Trash2 size={15} color="#EF4444" />
                      </TouchableOpacity>
                    </View>
                  </View>
                </View>
              );
            })}
          </View>
        )}
      </ScrollView>

      {/* Add / Edit Recurring Plan Modal */}
      <Modal
        visible={isModalVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setIsModalVisible(false)}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          className="flex-1 bg-background-warm"
        >
          <SafeAreaView className="flex-1">
            {/* Top Action Bar (Hủy | Thêm | ✓) */}
            <View className="flex-row items-center justify-between px-5 py-3 bg-white border-b border-gray-100">
              <TouchableOpacity
                activeOpacity={0.75}
                onPress={() => setIsModalVisible(false)}
                hitSlop={8}
              >
                <Text className="text-base font-semibold text-text-muted">
                  {t('common.cancel')}
                </Text>
              </TouchableOpacity>

              <Text className="text-base font-extrabold text-text-main">
                {editingId
                  ? t('recurringTransactions.editTitle')
                  : t('recurringTransactions.addTitle')}
              </Text>

              <TouchableOpacity
                activeOpacity={0.75}
                disabled={!canSubmit}
                onPress={handleSave}
                hitSlop={8}
                className={`h-9 w-9 rounded-full items-center justify-center ${
                  canSubmit ? 'bg-brand' : 'bg-gray-200'
                }`}
              >
                <Check size={18} color="#FFFFFF" strokeWidth={2.5} />
              </TouchableOpacity>
            </View>

            <ScrollView
              className="flex-1 px-5 pt-5"
              contentContainerStyle={{ flexGrow: 1, paddingBottom: 48 }}
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}
            >
              <Pressable accessible={false} style={{ flexGrow: 1 }} onPress={Keyboard.dismiss}>
              <SectionLabel text={t('recurringTransactions.nameLabel')} />
              <Input
                label=""
                placeholder={t('recurringTransactions.namePlaceholder')}
                value={name}
                onChangeText={setName}
                className="mb-5"
              />

              <SectionLabel text={t('recurringTransactions.typeLabel')} />
              <Dropdown
                label=""
                placeholder={t('recurringTransactions.typeLabel')}
                value={txType}
                options={typeOptions}
                onChange={(val) => {
                  const nextType = val as TransactionKind;
                  setTxType(nextType);
                  const firstMatch = categories.find((c) => c.type === nextType);
                  if (firstMatch) setCategoryId(firstMatch.id);
                }}
                className="mb-5"
              />

              <SectionLabel text={t('recurringTransactions.categoryLabel')} />
              <Dropdown
                label=""
                placeholder={t('recurringTransactions.categoryLabel')}
                value={categoryId}
                options={categoryOptions}
                onChange={setCategoryId}
                className="mb-5"
              />

              <SectionLabel text={t('recurringTransactions.frequencyLabel')} />
              <Dropdown
                label=""
                placeholder={t('recurringTransactions.frequencyLabel')}
                value={frequency}
                options={frequencyOptions}
                onChange={(val) => setFrequency(val as RecurringFrequency)}
                className="mb-5"
              />

              <SectionLabel text={t('recurringTransactions.startDateLabel')} />
              <View className="bg-white rounded-2xl border border-gray-200 px-4 py-3 mb-2.5">
                <View className="flex-row items-center justify-between">
                  <View className="flex-row items-center gap-x-2">
                    <Calendar size={18} color="#F15C22" />
                    <Text className="text-sm font-bold text-text-main">
                      {formatShortDate(startDate, i18n.language)}
                    </Text>
                  </View>
                  <View className="flex-row items-center gap-x-1.5">
                    <TouchableOpacity
                      activeOpacity={0.75}
                      onPress={() => shiftStartDate(-1)}
                      className="rounded-lg bg-gray-100 px-2.5 py-1"
                    >
                      <Text className="text-xs font-bold text-text-main">-1d</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      activeOpacity={0.75}
                      onPress={() => setStartDate(new Date().toISOString().split('T')[0])}
                      className="rounded-lg bg-brand-light px-2.5 py-1"
                    >
                      <Text className="text-xs font-bold text-brand">Hôm nay</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      activeOpacity={0.75}
                      onPress={() => shiftStartDate(1)}
                      className="rounded-lg bg-gray-100 px-2.5 py-1"
                    >
                      <Text className="text-xs font-bold text-text-main">+1d</Text>
                    </TouchableOpacity>
                  </View>
                </View>
              </View>

              <Text className="text-xs font-semibold text-brand mb-1.5">
                {t('recurringTransactions.paymentSchedulePreview', {
                  dates: buildSchedulePreview(startDate, frequency, i18n.language),
                })}
              </Text>
              <Text className="text-xs text-text-muted leading-4 mb-5">
                {t('recurringTransactions.notificationNote')}
              </Text>

              <SectionLabel text={t('recurringTransactions.amountLabel')} />
              <Input
                label=""
                placeholder={t('recurringTransactions.amountPlaceholder')}
                keyboardType="numeric"
                value={amount}
                onChangeText={setAmount}
                className="mb-5"
              />

              <SectionLabel text={t('recurringTransactions.repeatCountLabel')} />
              <Dropdown
                label=""
                placeholder={t('recurringTransactions.repeatUnlimited')}
                value={repeatCount}
                options={repeatOptions}
                onChange={setRepeatCount}
                className="mb-5"
              />

              <SectionLabel text={t('recurringTransactions.noteLabel')} />
              <Input
                label=""
                placeholder={t('recurringTransactions.notePlaceholder')}
                value={note}
                onChangeText={setNote}
                className="mb-5"
              />

              <View className="flex-row items-center justify-between bg-white rounded-2xl border border-gray-200 px-4 py-3.5">
                <Text className="text-sm font-bold text-text-main">
                  {t('recurringTransactions.enabledLabel')}
                </Text>
                <AnimatedSwitch
                  value={isEnabled}
                  onValueChange={setIsEnabled}
                  trackColor={{ false: '#E5E7EB', true: '#F15C22' }}
                  thumbColor="#FFFFFF"
                />
              </View>
              </Pressable>
            </ScrollView>
          </SafeAreaView>
        </KeyboardAvoidingView>
      </Modal>
    </SafeAreaView>
  );
}