import React, { useState } from 'react';
import { SafeAreaView, ScrollView, Text, View, TouchableOpacity, Modal, KeyboardAvoidingView, Platform } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Plus, Trash2, Edit2, Check } from 'lucide-react-native';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';

type Category = {
  id: string;
  key: string;
  name: string;
  icon: string;
  color: string;
  type: 'expense' | 'income';
  isDefault: boolean;
};

const DEFAULT_EXPENSE_CATEGORIES: Omit<Category, 'id'>[] = [
  { key: 'food', name: 'categories.food', icon: '🍔', color: '#FF6B6B', type: 'expense', isDefault: true },
  { key: 'transport', name: 'categories.transport', icon: '🚌', color: '#4ECDC4', type: 'expense', isDefault: true },
  { key: 'shopping', name: 'categories.shopping', icon: '🛒', color: '#45B7D1', type: 'expense', isDefault: true },
  { key: 'health', name: 'categories.health', icon: '💊', color: '#FF6B6B', type: 'expense', isDefault: true },
  { key: 'entertainment', name: 'categories.entertainment', icon: '🎮', color: '#9B59B6', type: 'expense', isDefault: true },
  { key: 'education', name: 'categories.education', icon: '📚', color: '#3498DB', type: 'expense', isDefault: true },
  { key: 'home', name: 'categories.home', icon: '🏠', color: '#F39C12', type: 'expense', isDefault: true },
  { key: 'travel', name: 'categories.travel', icon: '✈️', color: '#1ABC9C', type: 'expense', isDefault: true },
  { key: 'cafe', name: 'categories.cafe', icon: '☕', color: '#E67E22', type: 'expense', isDefault: true },
  { key: 'fitness', name: 'categories.fitness', icon: '💪', color: '#E74C3C', type: 'expense', isDefault: true },
  { key: 'medical', name: 'categories.medical', icon: '🏥', color: '#E74C3C', type: 'expense', isDefault: true },
  { key: 'utilities', name: 'categories.utilities', icon: '💡', color: '#34495E', type: 'expense', isDefault: true },
  { key: 'phone', name: 'categories.phone', icon: '📱', color: '#34495E', type: 'expense', isDefault: true },
  { key: 'other', name: 'categories.other', icon: '📦', color: '#95A5A6', type: 'expense', isDefault: true },
];

const DEFAULT_INCOME_CATEGORIES: Omit<Category, 'id'>[] = [
  { key: 'salary', name: 'categories.salary', icon: '💼', color: '#27AE60', type: 'income', isDefault: true },
  { key: 'freelance', name: 'categories.freelance', icon: '💻', color: '#2ECC71', type: 'income', isDefault: true },
  { key: 'investment', name: 'categories.investment', icon: '📈', color: '#16A085', type: 'income', isDefault: true },
  { key: 'gift', name: 'categories.gift', icon: '🎁', color: '#E91E63', type: 'income', isDefault: true },
  { key: 'other_income', name: 'categories.other', icon: '📦', color: '#95A5A6', type: 'income', isDefault: true },
];

const PRESET_COLORS = [
  '#FF6B6B', '#FF8E8E', '#FFB347', '#FFD93D', '#6BCB77',
  '#4D96FF', '#6A5ACD', '#9B59B6', '#E91E63', '#FF69B4',
  '#00CED1', '#20B2AA', '#F39C12', '#E67E22', '#95A5A6',
] as const;

const PRESET_ICONS = [
  '🍔', '🚌', '🛒', '💊', '🎮', '📚', '🏠', '✈️', '☕', '💪',
  '🏥', '💡', '📱', '📦', '💼', '💻', '📈', '🎁', '🐾', '🌸',
  '⭐', '🎂', '🎓', '🏖️', '🚗', '🏍️', '🛍️', '💄', '🎮', '📺',
] as const;

export default function CategoriesScreen() {
  const { t } = useTranslation();
  const [categories, setCategories] = useState<Category[]>(() => [
    ...DEFAULT_EXPENSE_CATEGORIES.map((c, i) => ({ ...c, id: `default-expense-${i}` })),
    ...DEFAULT_INCOME_CATEGORIES.map((c, i) => ({ ...c, id: `default-income-${i}` })),
  ]);
  const [isModalVisible, setIsModalVisible] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formData, setFormData] = useState({
    name: '',
    icon: '📦',
    color: '#FF6B6B',
    type: 'expense' as 'expense' | 'income',
  });

  const resetForm = () => {
    setFormData({
      name: '',
      icon: '📦',
      color: '#FF6B6B',
      type: 'expense',
    });
    setEditingId(null);
  };

  const handleSubmit = () => {
    if (!formData.name.trim()) return;

    const newCategory: Category = {
      id: editingId || Date.now().toString(),
      key: formData.name.toLowerCase().replace(/\s+/g, '_'),
      name: formData.name.trim(),
      icon: formData.icon,
      color: formData.color,
      type: formData.type,
      isDefault: false,
    };

    if (editingId) {
      setCategories(prev => prev.map(c => c.id === editingId ? newCategory : c));
    } else {
      setCategories(prev => [...prev, newCategory]);
    }
    resetForm();
    setIsModalVisible(false);
  };

  const handleEdit = (cat: Category) => {
    setEditingId(cat.id);
    setFormData({
      name: cat.name,
      icon: cat.icon,
      color: cat.color,
      type: cat.type,
    });
    setIsModalVisible(true);
  };

  const handleDelete = (id: string) => {
    setCategories(prev => prev.filter(c => c.id !== id));
  };

  const renderCategoryList = (type: 'expense' | 'income', sectionTitle: string) => {
    const filtered = categories.filter(c => c.type === type);
    return (
      <View className="mb-6">
        <Text className="text-sm font-bold text-text-main mb-3 px-1">{t(`categories.${sectionTitle}`)}</Text>
        <View className="bg-white rounded-3xl p-4 border border-gray-100 shadow-sm">
          <View className="grid grid-cols-3 gap-3">
            {filtered.map((cat) => (
              <TouchableOpacity
                key={cat.id}
                activeOpacity={0.7}
                className="flex-row items-center gap-2 p-3 rounded-2xl border border-gray-100"
              >
                <View className="h-10 w-10 rounded-xl items-center justify-center" style={{ backgroundColor: `${cat.color}20` }}>
                  <Text className="text-xl">{cat.icon}</Text>
                </View>
                <Text className="text-sm font-bold text-text-main flex-1" numberOfLines={1}>
                  {t(cat.name)}
                </Text>
                {!cat.isDefault && (
                  <TouchableOpacity
                    activeOpacity={0.7}
                    onPress={() => handleEdit(cat)}
                    className="p-1"
                  >
                    <Edit2 size={14} color="#6B7280" />
                  </TouchableOpacity>
                )}
                {!cat.isDefault && (
                  <TouchableOpacity
                    activeOpacity={0.7}
                    onPress={() => handleDelete(cat.id)}
                    className="p-1"
                  >
                    <Trash2 size={14} color="#EF4444" />
                  </TouchableOpacity>
                )}
              </TouchableOpacity>
            ))}
            {/* Add new category button in grid */}
            <TouchableOpacity
              activeOpacity={0.7}
              onPress={() => { resetForm(); setFormData(prev => ({ ...prev, type })); setIsModalVisible(true); }}
              className="flex-row items-center justify-center gap-2 p-3 rounded-2xl border-2 border-dashed border-gray-200"
            >
              <Plus size={20} color="#9CA3AF" />
              <Text className="text-sm font-bold text-text-muted">{t('common.add')}</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    );
  };

  return (
    <SafeAreaView className="flex-1 bg-background-warm font-sans">
      <ScrollView contentContainerStyle={{ flexGrow: 1 }} showsVerticalScrollIndicator={false} className="px-5 pt-5 pb-12">
        <View className="mb-6">
          <View className="flex-row items-center justify-between">
            <View>
              <Text className="text-xl font-extrabold text-text-main">
                {t('categories.title')}
              </Text>
              <Text className="mt-1 text-sm text-text-muted font-medium">
                {t('categories.subtitle')}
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

        {renderCategoryList('expense', 'expenseTitle')}
        {renderCategoryList('income', 'incomeTitle')}
      </ScrollView>

      {/* Add/Edit Category Modal */}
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
                  {editingId ? t('categories.editTitle') : t('categories.addTitle')}
                </Text>

                <Input
                  label={t('categories.nameLabel')}
                  placeholder={t('categories.namePlaceholder')}
                  value={formData.name}
                  onChangeText={(v) => setFormData(prev => ({ ...prev, name: v }))}
                  className="mb-4"
                  autoFocus
                />

                <View className="mb-4">
                  <Text className="text-xs font-bold text-text-muted mb-2">{t('categories.typeLabel')}</Text>
                  <View className="flex-row gap-2">
                    {(['expense', 'income'] as const).map((type) => (
                      <TouchableOpacity
                        key={type}
                        activeOpacity={0.7}
                        onPress={() => setFormData(prev => ({ ...prev, type }))}
                        className={`flex-1 flex-row items-center justify-center gap-x-1.5 py-3 rounded-2xl border ${formData.type === type ? (type === 'expense' ? 'bg-red-50 border-red-200' : 'bg-green-50 border-green-200') : 'bg-gray-50 border-gray-200'}`}
                      >
                        {type === 'expense' ? (
                          <Text className={`text-sm font-bold ${formData.type === type ? 'text-red-500' : 'text-text-muted'}`}>
                            {t('categories.typeExpense')}
                          </Text>
                        ) : (
                          <Text className={`text-sm font-bold ${formData.type === type ? 'text-green-500' : 'text-text-muted'}`}>
                            {t('categories.typeIncome')}
                          </Text>
                        )}
                      </TouchableOpacity>
                    ))}
                  </View>
                </View>

                <View className="mb-4">
                  <Text className="text-xs font-bold text-text-muted mb-2">{t('categories.iconLabel')}</Text>
                  <View className="flex-row flex-wrap gap-2">
                    {PRESET_ICONS.map((icon) => (
                      <TouchableOpacity
                        key={icon}
                        activeOpacity={0.7}
                        onPress={() => setFormData(prev => ({ ...prev, icon }))}
                        className={`h-10 w-10 rounded-xl border-2 items-center justify-center ${formData.icon === icon ? 'border-brand bg-brand/10' : 'border-gray-200'}`}
                      >
                        <Text className="text-xl">{icon}</Text>
                        {formData.icon === icon && <Check size={14} color="#F15C22" strokeWidth={2.5} />}
                      </TouchableOpacity>
                    ))}
                  </View>
                </View>

                <View className="mb-4">
                  <Text className="text-xs font-bold text-text-muted mb-2">{t('categories.colorLabel')}</Text>
                  <View className="flex-row flex-wrap gap-2">
                    {PRESET_COLORS.map((color) => (
                      <TouchableOpacity
                        key={color}
                        activeOpacity={0.7}
                        onPress={() => setFormData(prev => ({ ...prev, color }))}
                        className={`h-10 w-10 rounded-xl border-2 ${formData.color === color ? 'border-brand' : 'border-transparent'}`}
                        style={{ backgroundColor: color }}
                      >
                        {formData.color === color && <Check size={14} color="#FFFFFF" strokeWidth={2.5} />}
                      </TouchableOpacity>
                    ))}
                  </View>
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