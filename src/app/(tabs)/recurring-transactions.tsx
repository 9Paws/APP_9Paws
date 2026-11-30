import React, { useState } from 'react';
import { SafeAreaView, ScrollView, Text, View, TouchableOpacity, Modal, KeyboardAvoidingView, Platform } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Plus, Calendar, DollarSign, Trash2, Edit2 } from 'lucide-react-native';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { AnimatedSwitch } from '@/components/ui/AnimatedSwitch';

type RecurringTransaction = {
  id: string;
  name: string;
  amount: number;
  type: 'income' | 'expense';
  frequency: 'daily' | 'weekly' | 'monthly';
  startDate: string;
  category: string;
  isEnabled: boolean;
};

const FREQUENCIES = [
  { value: 'daily', label: 'recurring.frequency.daily' },
  { value: 'weekly', label: 'recurring.frequency.weekly' },
  { value: 'monthly', label: 'recurring.frequency.monthly' },
] as const;

const CATEGORIES = [
  { value: 'food', label: 'categories.food', icon: '🍔' },
  { value: 'transport', label: 'categories.transport', icon: '🚌' },
  { value: 'shopping', label: 'categories.shopping', icon: '🛒' },
  { value: 'health', label: 'categories.health', icon: '💊' },
  { value: 'entertainment', label: 'categories.entertainment', icon: '🎮' },
  { value: 'education', label: 'categories.education', icon: '📚' },
  { value: 'home', label: 'categories.home', icon: '🏠' },
  { value: 'travel', label: 'categories.travel', icon: '✈️' },
  { value: 'cafe', label: 'categories.cafe', icon: '☕' },
  { value: 'fitness', label: 'categories.fitness', icon: '💪' },
  { value: 'salary', label: 'categories.salary', icon: '💼' },
  { value: 'freelance', label: 'categories.freelance', icon: '💻' },
  { value: 'investment', label: 'categories.investment', icon: '📈' },
  { value: 'other', label: 'categories.other', icon: '📦' },
] as const;

export default function RecurringTransactionsScreen() {
  const { t } = useTranslation();
  const [transactions, setTransactions] = useState<RecurringTransaction[]>([]);
  const [isModalVisible, setIsModalVisible] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formData, setFormData] = useState({
    name: '',
    amount: '',
    type: 'expense' as 'income' | 'expense',
    frequency: 'monthly' as 'daily' | 'weekly' | 'monthly',
    startDate: new Date().toISOString().split('T')[0],
    category: 'food',
    isEnabled: true,
  });

  const resetForm = () => {
    setFormData({
      name: '',
      amount: '',
      type: 'expense',
      frequency: 'monthly',
      startDate: new Date().toISOString().split('T')[0],
      category: 'food',
      isEnabled: true,
    });
    setEditingId(null);
  };

  const handleSubmit = () => {
    if (!formData.name.trim() || !formData.amount) return;
    const amountNum = parseFloat(formData.amount.replace(/[^0-9]/g, '')) || 0;
    if (amountNum <= 0) return;

    const newTransaction: RecurringTransaction = {
      id: editingId || Date.now().toString(),
      name: formData.name.trim(),
      amount: amountNum,
      type: formData.type,
      frequency: formData.frequency,
      startDate: formData.startDate,
      category: formData.category,
      isEnabled: formData.isEnabled,
    };

    if (editingId) {
      setTransactions(prev => prev.map(t => t.id === editingId ? newTransaction : t));
    } else {
      setTransactions(prev => [...prev, newTransaction]);
    }
    resetForm();
    setIsModalVisible(false);
  };

  const handleEdit = (tx: RecurringTransaction) => {
    setEditingId(tx.id);
    setFormData({
      name: tx.name,
      amount: tx.amount.toString(),
      type: tx.type,
      frequency: tx.frequency,
      startDate: tx.startDate,
      category: tx.category,
      isEnabled: tx.isEnabled,
    });
    setIsModalVisible(true);
  };

  const handleDelete = (id: string) => {
    setTransactions(prev => prev.filter(t => t.id !== id));
  };

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('vi-VN').format(amount) + ' ₫';
  };

  return (
    <SafeAreaView className="flex-1 bg-background-warm font-sans">
      <ScrollView contentContainerStyle={{ flexGrow: 1 }} showsVerticalScrollIndicator={false} className="px-5 pt-5 pb-12">
        <View className="mb-6">
          <View className="flex-row items-center justify-between">
            <View>
              <Text className="text-xl font-extrabold text-text-main">
                {t('recurringTransactions.title')}
              </Text>
              <Text className="mt-1 text-sm text-text-muted font-medium">
                {t('recurringTransactions.subtitle')}
              </Text>
            </View>
            <Button
              title={t('common.add') || 'Thêm mới'}
              variant="primary"
              icon={<Plus size={16} color="#FFFFFF" />}
              className="w-auto"
              onPress={() => { resetForm(); setIsModalVisible(true); }}
            />
          </View>
        </View>

        {transactions.length === 0 ? (
          <View className="bg-white rounded-3xl p-4 border border-gray-100 shadow-sm">
            <Text className="text-center text-text-muted py-12">
              {t('recurringTransactions.empty') || 'Chưa có giao dịch định kỳ nào. Nhấn "Thêm mới" để tạo.'}
            </Text>
          </View>
        ) : (
          <View className="space-y-3">
            {transactions.map((tx) => (
              <View key={tx.id} className="bg-white rounded-3xl p-4 border border-gray-100 shadow-sm flex-row items-center justify-between">
                <View className="flex-row items-center gap-3">
                  <View className={`h-12 w-12 rounded-xl items-center justify-center ${tx.type === 'income' ? 'bg-green-50' : 'bg-red-50'}`}>
                    <Text className="text-xl">{CATEGORIES.find(c => c.value === tx.category)?.icon || '📦'}</Text>
                  </View>
                  <View>
                    <Text className="text-sm font-bold text-text-main">{tx.name}</Text>
                    <Text className="text-xs text-text-muted font-sans">
                      {t(`recurring.frequency.${tx.frequency}`)} • {t(`categories.${tx.category}`)}
                    </Text>
                  </View>
                </View>
                <View className="flex-row items-center gap-2">
                  <Text className={`text-sm font-extrabold ${tx.type === 'income' ? 'text-green-500' : 'text-red-500'}`}>
                    {tx.type === 'income' ? '+' : '-'}{formatCurrency(tx.amount)}
                  </Text>
                  <AnimatedSwitch
                    value={tx.isEnabled}
                    onValueChange={(v) => setTransactions(prev => prev.map(t => t.id === tx.id ? { ...t, isEnabled: v } : t))}
                    trackColor={{ false: '#E5E7EB', true: '#F15C22' }}
                    thumbColor="#FFFFFF"
                  />
                  <TouchableOpacity
                    activeOpacity={0.7}
                    onPress={() => handleEdit(tx)}
                    className="p-2"
                  >
                    <Edit2 size={16} color="#6B7280" />
                  </TouchableOpacity>
                  <TouchableOpacity
                    activeOpacity={0.7}
                    onPress={() => handleDelete(tx.id)}
                    className="p-2"
                  >
                    <Trash2 size={16} color="#EF4444" />
                  </TouchableOpacity>
                </View>
              </View>
            ))}
          </View>
        )}
      </ScrollView>

      {/* Add/Edit Modal */}
      <Modal
        visible={isModalVisible}
        transparent
        animationType="slide"
        onRequestClose={() => { resetForm(); setIsModalVisible(false); }}
      >
        <TouchableOpacity onPress={() => { resetForm(); setIsModalVisible(false); }} className="flex-1">
          <View className="flex-1 bg-black/50 justify-end">
            <KeyboardAvoidingView
              behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
              style={{ flex: 1 }}
              keyboardVerticalOffset={0}
            >
              <View className="bg-white rounded-t-3xl px-6 pt-4 pb-6 shadow-2xl" style={{ maxHeight: '85%' }}>
                <View className="mb-5 items-center">
                  <View className="h-1 w-12 rounded-full bg-gray-200" />
                </View>
                <Text className="text-lg font-extrabold text-text-main text-center mb-5">
                  {editingId ? t('recurringTransactions.editTitle') : t('recurringTransactions.addTitle')}
                </Text>

                <Input
                  label={t('recurringTransactions.nameLabel')}
                  placeholder={t('recurringTransactions.namePlaceholder')}
                  value={formData.name}
                  onChangeText={(v) => setFormData(prev => ({ ...prev, name: v }))}
                  className="mb-4"
                  autoFocus
                />

                <View className="flex-row gap-3 mb-4">
                  <TouchableOpacity
                    activeOpacity={0.7}
                    onPress={() => setFormData(prev => ({ ...prev, type: 'expense' }))}
                    className={`flex-1 flex-row items-center justify-center gap-x-1.5 py-3 rounded-2xl border ${formData.type === 'expense' ? 'bg-red-50 border-red-200' : 'bg-gray-50 border-gray-200'}`}
                  >
                    <DollarSign size={16} color={formData.type === 'expense' ? '#EF4444' : '#9CA3AF'} />
                    <Text className={`text-sm font-bold ${formData.type === 'expense' ? 'text-red-500' : 'text-text-muted'}`}>
                      {t('recurringTransactions.typeExpense')}
                    </Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    activeOpacity={0.7}
                    onPress={() => setFormData(prev => ({ ...prev, type: 'income' }))}
                    className={`flex-1 flex-row items-center justify-center gap-x-1.5 py-3 rounded-2xl border ${formData.type === 'income' ? 'bg-green-50 border-green-200' : 'bg-gray-50 border-gray-200'}`}
                  >
                    <DollarSign size={16} color={formData.type === 'income' ? '#22C55E' : '#9CA3AF'} />
                    <Text className={`text-sm font-bold ${formData.type === 'income' ? 'text-green-500' : 'text-text-muted'}`}>
                      {t('recurringTransactions.typeIncome')}
                    </Text>
                  </TouchableOpacity>
                </View>

                <Input
                  label={t('recurringTransactions.amountLabel')}
                  placeholder={t('recurringTransactions.amountPlaceholder')}
                  keyboardType="numeric"
                  value={formData.amount}
                  onChangeText={(v) => setFormData(prev => ({ ...prev, amount: v }))}
                  className="mb-4"
                />

                <View className="mb-4">
                  <Text className="text-xs font-bold text-text-muted mb-2">{t('recurringTransactions.frequencyLabel')}</Text>
                  <View className="flex-row gap-2">
                    {FREQUENCIES.map((freq) => (
                      <TouchableOpacity
                        key={freq.value}
                        activeOpacity={0.7}
                        onPress={() => setFormData(prev => ({ ...prev, frequency: freq.value }))}
                        className={`flex-1 py-2.5 rounded-2xl border items-center ${formData.frequency === freq.value ? 'bg-orange-50 border-brand' : 'bg-gray-50 border-gray-200'}`}
                      >
                        <Text className={`text-xs font-bold ${formData.frequency === freq.value ? 'text-brand' : 'text-text-muted'}`}>
                          {t(freq.label)}
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                </View>

                <View className="mb-4">
                  <Text className="text-xs font-bold text-text-muted mb-2">{t('recurringTransactions.categoryLabel')}</Text>
                  <View className="flex-row flex-wrap gap-2">
                    {CATEGORIES.map((cat) => (
                      <TouchableOpacity
                        key={cat.value}
                        activeOpacity={0.7}
                        onPress={() => setFormData(prev => ({ ...prev, category: cat.value }))}
                        className={`flex-row items-center gap-x-1.5 py-2 px-3 rounded-2xl border ${formData.category === cat.value ? 'bg-orange-50 border-brand' : 'bg-gray-50 border-gray-200'}`}
                      >
                        <Text className="text-xl">{cat.icon}</Text>
                        <Text className={`text-xs font-bold ${formData.category === cat.value ? 'text-brand' : 'text-text-muted'}`}>
                          {t(cat.label)}
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                </View>

                <View className="mb-4">
                  <Text className="text-xs font-bold text-text-muted mb-2">{t('recurringTransactions.startDateLabel')}</Text>
                  <View className="flex-row items-center justify-between h-12 px-4 border border-gray-200 rounded-2xl bg-white">
                    <Text className="text-sm font-bold text-text-main">{formData.startDate}</Text>
                    <Calendar size={20} color="#F15C22" />
                  </View>
                </View>

                <View className="flex-row items-center justify-between mb-6">
                  <Text className="text-sm font-bold text-text-main">{t('recurringTransactions.enabledLabel')}</Text>
                  <AnimatedSwitch
                    value={formData.isEnabled}
                    onValueChange={(v) => setFormData(prev => ({ ...prev, isEnabled: v }))}
                    trackColor={{ false: '#E5E7EB', true: '#F15C22' }}
                    thumbColor="#FFFFFF"
                  />
                </View>

                <View className="flex-row gap-3">
                  <Button
                    title={t('common.cancel')}
                    onPress={() => { resetForm(); setIsModalVisible(false); }}
                    variant="outline"
                    className="flex-1"
                  />
                  <Button
                    title={editingId ? t('common.save') : t('common.add')}
                    onPress={handleSubmit}
                    variant="primary"
                    className="flex-1"
                  />
                </View>
              </View>
            </KeyboardAvoidingView>
          </View>
        </TouchableOpacity>
      </Modal>
    </SafeAreaView>
  );
}