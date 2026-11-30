import React from 'react';
import { SafeAreaView, ScrollView, Text, View, TouchableOpacity } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Plus, Utensils, ShoppingBag, Heart, Briefcase, Gift, Car, Plane, Home, Gamepad2, BookOpen, Coffee, Dumbbell, Pill, Wifi, Zap, Smile, DollarSign } from 'lucide-react-native';
import { Button } from '@/components/ui/Button';

type CategoryItem = {
  key: string;
  icon: React.ComponentType<{ size?: number; color?: string }>;
  color: string;
  label: string;
};

const EXPENSE_CATEGORIES: readonly CategoryItem[] = [
  { key: 'food', icon: Utensils, color: '#FF6B6B', label: 'food' },
  { key: 'transport', icon: Car, color: '#4ECDC4', label: 'transport' },
  { key: 'shopping', icon: ShoppingBag, color: '#45B7D1', label: 'shopping' },
  { key: 'health', icon: Heart, color: '#FF6B6B', label: 'health' },
  { key: 'entertainment', icon: Gamepad2, color: '#9B59B6', label: 'entertainment' },
  { key: 'education', icon: BookOpen, color: '#3498DB', label: 'education' },
  { key: 'home', icon: Home, color: '#F39C12', label: 'home' },
  { key: 'travel', icon: Plane, color: '#1ABC9C', label: 'travel' },
  { key: 'cafe', icon: Coffee, color: '#E67E22', label: 'cafe' },
  { key: 'fitness', icon: Dumbbell, color: '#E74C3C', label: 'fitness' },
  { key: 'medical', icon: Pill, color: '#E74C3C', label: 'medical' },
  { key: 'utilities', icon: Wifi, color: '#34495E', label: 'utilities' },
  { key: 'phone', icon: Zap, color: '#34495E', label: 'phone' },
  { key: 'other', icon: Smile, color: '#95A5A6', label: 'other' },
];

const INCOME_CATEGORIES: readonly CategoryItem[] = [
  { key: 'salary', icon: Briefcase, color: '#27AE60', label: 'salary' },
  { key: 'freelance', icon: Gift, color: '#2ECC71', label: 'freelance' },
  { key: 'investment', icon: DollarSign, color: '#16A085', label: 'investment' },
  { key: 'gift', icon: Gift, color: '#E91E63', label: 'gift' },
  { key: 'other_income', icon: Smile, color: '#95A5A6', label: 'other' },
];

export default function CategoriesScreen() {
  const { t } = useTranslation();

  type CategoryItem = {
  key: string;
  icon: React.ComponentType<{ size?: number; color?: string }>;
  color: string;
  label: string;
};

const renderCategoryList = (categories: readonly CategoryItem[], sectionTitle: string) => (
    <View className="mb-6">
      <Text className="text-sm font-bold text-text-main mb-3 px-1">{t(`categories.${sectionTitle}`)}</Text>
      <View className="bg-white rounded-3xl p-4 border border-gray-100 shadow-sm">
        <View className="grid grid-cols-3 gap-3">
          {categories.map(({ key, icon: Icon, color, label }) => (
            <TouchableOpacity
              key={key}
              activeOpacity={0.7}
              className="flex-row items-center gap-2 p-3 rounded-2xl border border-gray-100"
            >
              <View className="h-10 w-10 rounded-xl items-center justify-center" style={{ backgroundColor: `${color}20` }}>
                <Icon size={18} color={color} />
              </View>
              <Text className="text-sm font-bold text-text-main flex-1">
                {t(`categories.${label}`)}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
      </View>
    </View>
  );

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
            />
          </View>
        </View>

        {renderCategoryList(EXPENSE_CATEGORIES, 'expenseTitle')}
        {renderCategoryList(INCOME_CATEGORIES, 'incomeTitle')}
      </ScrollView>
    </SafeAreaView>
  );
}