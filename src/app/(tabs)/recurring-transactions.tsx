import React from 'react';
import { SafeAreaView, ScrollView, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Plus } from 'lucide-react-native';
import { Button } from '@/components/ui/Button';

export default function RecurringTransactionsScreen() {
  const { t } = useTranslation();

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
            />
          </View>
        </View>

        <View className="bg-white rounded-3xl p-4 border border-gray-100 shadow-sm">
          <Text className="text-center text-text-muted py-12">
            {t('recurringTransactions.empty') || 'Chưa có giao dịch định kỳ nào. Nhấn "Thêm mới" để tạo.'}
          </Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}