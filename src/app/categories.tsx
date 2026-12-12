import React, { useCallback, useMemo, useRef, useState } from 'react';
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
  Check,
  GripVertical,
  Pencil,
  Plus,
  Trash2,
} from 'lucide-react-native';

import { Button } from '@/components/ui/Button';
import {
  CATEGORY_COLOR_PALETTE,
  CATEGORY_ICON_LIST,
  CategoryIcon,
} from '@/components/ui/CategoryIcon';
import { DraggableSortableList } from '@/components/ui/DraggableSortableList';
import { Input } from '@/components/ui/Input';
import {
  useFinanceStore,
  type CategoryItem,
  type TransactionKind,
} from '@/stores/finance.store';
import { useToastStore } from '@/stores/toast.store';

export default function CategoriesScreen() {
  const router = useRouter();
  const { t } = useTranslation();
  const showToast = useToastStore((s) => s.showToast);

  const categories = useFinanceStore((s) => s.categories);
  const addCategory = useFinanceStore((s) => s.addCategory);
  const updateCategory = useFinanceStore((s) => s.updateCategory);
  const deleteCategory = useFinanceStore((s) => s.deleteCategory);
  const reorderCategories = useFinanceStore((s) => s.reorderCategories);

  const scrollViewRef = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const [activeTab, setActiveTab] = useState<TransactionKind>('expense');
  const [isModalVisible, setIsModalVisible] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [icon, setIcon] = useState<string>('ShoppingBag');
  const [color, setColor] = useState<string>('#F15C22');
  const [formType, setFormType] = useState<TransactionKind>('expense');

  const filteredCategories = useMemo(
    () => categories.filter((c) => c.type === activeTab),
    [categories, activeTab],
  );

  const openAddModal = () => {
    setEditingId(null);
    setName('');
    setIcon(activeTab === 'income' ? 'Briefcase' : 'ShoppingBag');
    setColor('#F15C22');
    setFormType(activeTab);
    setIsModalVisible(true);
  };

  const openEditModal = useCallback((cat: CategoryItem) => {
    setEditingId(cat.id);
    setName(cat.name);
    setIcon(cat.icon);
    setColor(cat.color);
    setFormType(cat.type);
    setIsModalVisible(true);
  }, []);

  const handleSubmit = async () => {
    const trimmed = name.trim();
    if (!trimmed) return;

    if (editingId) {
      await updateCategory(editingId, {
        name: trimmed,
        icon,
        color,
        type: formType,
      });
    } else {
      await addCategory({
        name: trimmed,
        icon,
        color,
        type: formType,
      });
    }

    setIsModalVisible(false);
    showToast({ type: 'success', message: t('categories.saveSuccess') });
  };

  const handleDelete = useCallback(
    async (id: string) => {
      await deleteCategory(id);
      showToast({ type: 'success', message: t('categories.deleteSuccess') });
    },
    [deleteCategory, showToast, t],
  );

  const handleDragStateChange = useCallback((isDragging: boolean) => {
    scrollViewRef.current?.setNativeProps({ scrollEnabled: !isDragging });
  }, []);

  const handleReorder = useCallback(
    (fromIndex: number, toIndex: number) => {
      reorderCategories(activeTab, fromIndex, toIndex);
    },
    [reorderCategories, activeTab],
  );

  const renderCategoryRow = useCallback(
    (cat: CategoryItem) => (
      <>
        <CategoryIcon icon={cat.icon} color={cat.color} size={42} />

        <Text className="flex-1 ml-3.5 text-sm font-bold text-text-main" numberOfLines={1}>
          {cat.name}
        </Text>

        <View className="flex-row items-center gap-x-1">
          <TouchableOpacity
            activeOpacity={0.7}
            onPress={() => handleDelete(cat.id)}
            hitSlop={6}
            className="h-9 w-9 rounded-xl items-center justify-center active:bg-red-50"
          >
            <Trash2 size={17} color="#EF4444" />
          </TouchableOpacity>

          <TouchableOpacity
            activeOpacity={0.7}
            onPress={() => openEditModal(cat)}
            hitSlop={6}
            className="h-9 w-9 rounded-xl items-center justify-center active:bg-gray-100"
          >
            <Pencil size={17} color="#6B7280" />
          </TouchableOpacity>

          {filteredCategories.length > 1 ? (
            <GripVertical size={17} color="#CBD5E1" className="ml-1" />
          ) : null}
        </View>
      </>
    ),
    [handleDelete, openEditModal, filteredCategories.length],
  );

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
          {t('categories.title')}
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

      {/* Segmented Control */}
      <View className="px-5 mb-4">
        <View className="flex-row rounded-2xl bg-white p-1 border border-gray-100 shadow-sm">
          {(['expense', 'income'] as const).map((tab) => {
            const isActive = activeTab === tab;
            return (
              <Pressable
                key={tab}
                onPress={() => setActiveTab(tab)}
                className={`flex-1 py-2.5 rounded-xl items-center justify-center ${
                  isActive ? 'bg-brand' : 'bg-transparent'
                }`}
              >
                <Text
                  className={`text-sm font-bold ${
                    isActive ? 'text-white' : 'text-text-muted'
                  }`}
                >
                  {tab === 'expense' ? t('categories.expenseTitle') : t('categories.incomeTitle')}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </View>

      {/* Category List */}
      <ScrollView
        ref={scrollViewRef}
        className="flex-1 px-5"
        contentContainerStyle={{ paddingBottom: 36 }}
        showsVerticalScrollIndicator={false}
      >
        <View className="bg-white rounded-3xl border border-gray-100 shadow-sm overflow-hidden">
          {filteredCategories.length === 0 ? (
            <View className="items-center py-10 px-6">
              <Text className="text-sm text-text-muted">{t('categories.empty')}</Text>
            </View>
          ) : (
            <DraggableSortableList
              items={filteredCategories}
              rowHeight={66}
              renderContent={renderCategoryRow}
              onDragStateChange={handleDragStateChange}
              onReorder={handleReorder}
            />
          )}
        </View>
      </ScrollView>

      {/* Add / Edit Modal */}
      <Modal
        visible={isModalVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setIsModalVisible(false)}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          className="flex-1 justify-end bg-black/50"
        >
          <Pressable className="flex-1" onPress={() => setIsModalVisible(false)} />
          <View className="bg-white rounded-t-3xl px-6 pt-4 pb-8 shadow-2xl max-h-[85%]">
            <View className="mb-4 items-center">
              <View className="h-1 w-12 rounded-full bg-gray-200" />
            </View>

            <Text className="text-lg font-extrabold text-text-main text-center mb-4">
              {editingId ? t('categories.editTitle') : t('categories.addTitle')}
            </Text>

            <ScrollView
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}
              bounces={false}
              contentContainerStyle={{ flexGrow: 1 }}
            >
              <Pressable accessible={false} style={{ flexGrow: 1 }} onPress={Keyboard.dismiss}>
              <Input
                label={t('categories.nameLabel')}
                placeholder={t('categories.namePlaceholder')}
                value={name}
                onChangeText={setName}
                className="mb-4"
              />

              <Text className="text-xs font-bold text-text-muted mb-2">
                {t('categories.typeLabel')}
              </Text>
              <View className="flex-row gap-2.5 mb-4">
                {(['expense', 'income'] as const).map((kind) => {
                  const isSelected = formType === kind;
                  return (
                    <TouchableOpacity
                      key={kind}
                      activeOpacity={0.75}
                      onPress={() => setFormType(kind)}
                      className={`flex-1 py-2.5 rounded-2xl border items-center ${
                        isSelected
                          ? 'bg-brand-light border-brand'
                          : 'bg-gray-50 border-gray-200'
                      }`}
                    >
                      <Text
                        className={`text-sm font-bold ${
                          isSelected ? 'text-brand' : 'text-text-muted'
                        }`}
                      >
                        {kind === 'expense'
                          ? t('categories.typeExpense')
                          : t('categories.typeIncome')}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              <Text className="text-xs font-bold text-text-muted mb-2">
                {t('categories.iconLabel')}
              </Text>
              <View className="flex-row flex-wrap gap-2.5 mb-4">
                {CATEGORY_ICON_LIST.map((iconName) => {
                  const isSelected = icon === iconName;
                  return (
                    <TouchableOpacity
                      key={iconName}
                      activeOpacity={0.75}
                      onPress={() => setIcon(iconName)}
                      className={`p-1 rounded-full border-2 ${
                        isSelected ? 'border-brand' : 'border-transparent'
                      }`}
                    >
                      <CategoryIcon
                        icon={iconName}
                        color={isSelected ? color : '#9CA3AF'}
                        size={38}
                      />
                    </TouchableOpacity>
                  );
                })}
              </View>

              <Text className="text-xs font-bold text-text-muted mb-2">
                {t('categories.colorLabel')}
              </Text>
              <View className="flex-row flex-wrap gap-2.5 mb-6">
                {CATEGORY_COLOR_PALETTE.map((swatch) => {
                  const isSelected = color === swatch;
                  return (
                    <TouchableOpacity
                      key={swatch}
                      activeOpacity={0.75}
                      onPress={() => setColor(swatch)}
                      className="h-9 w-9 rounded-full items-center justify-center"
                      style={{ backgroundColor: swatch }}
                    >
                      {isSelected && <Check size={16} color="#FFFFFF" strokeWidth={3} />}
                    </TouchableOpacity>
                  );
                })}
              </View>

              <View className="flex-row gap-3">
                <Button
                  title={t('common.cancel')}
                  onPress={() => setIsModalVisible(false)}
                  variant="outline"
                  className="flex-1"
                />
                <Button
                  title={t('common.save')}
                  onPress={handleSubmit}
                  disabled={!name.trim()}
                  variant="primary"
                  className="flex-1"
                />
              </View>
              </Pressable>
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </SafeAreaView>
  );
}