import React, { useState } from 'react';
import { Modal, ScrollView, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { useAuthStore } from '@/stores/auth.store';
import { Button } from '@/components/ui/Button';

export default function AddScreen() {
  const router = useRouter();
  const { t } = useTranslation();
  const { isAuthenticated } = useAuthStore();
  const [showLoginModal, setShowLoginModal] = useState(false);

  const handleSavePress = () => {
    if (isAuthenticated) {
      // TODO: Implement actual save logic when API is wired
    } else {
      setShowLoginModal(true);
    }
  };

  const handleLoginPress = () => {
    setShowLoginModal(false);
    router.push('/(auth)/login?redirect=/tabs/add' as any);
  };

  return (
    <View className="flex-1 bg-background-warm">
      {/* Main content - always visible for guest */}
      <ScrollView className="flex-1 px-6 pt-8" contentContainerStyle={{ flexGrow: 1 }}>
        <View className="space-y-6">
          {/* Placeholder for actual add transaction form */}
          <View className="bg-white rounded-2xl p-6 shadow-sm border border-gray-100">
            <Text className="text-xl font-bold text-text-main mb-4">{t('tabs.addTitle')}</Text>
            <Text className="text-sm text-text-muted mb-6">{t('tabs.addDesc')}</Text>

            {/* Example form fields - replace with actual form when ready */}
            <View className="space-y-4">
              <View>
                <Text className="text-sm font-medium text-text-main mb-1">Loại giao dịch</Text>
                <View className="flex-row gap-3">
                  <TouchableOpacity className="flex-1 py-3 items-center justify-center bg-green-50 rounded-xl border border-green-200">
                    <Text className="text-green-700 font-medium">Thu nhập</Text>
                  </TouchableOpacity>
                  <TouchableOpacity className="flex-1 py-3 items-center justify-center bg-red-50 rounded-xl border border-red-200">
                    <Text className="text-red-700 font-medium">Chi tiêu</Text>
                  </TouchableOpacity>
                </View>
              </View>
              <View>
                <Text className="text-sm font-medium text-text-main mb-1">Số tiền</Text>
                <TextInput
                  className="bg-gray-50 border border-gray-200 rounded-xl px-4 py-3 text-lg font-medium text-text-main"
                  placeholder="0 VND"
                  keyboardType="numeric"
                />
              </View>
              <View>
                <Text className="text-sm font-medium text-text-main mb-1">Danh mục</Text>
                <TouchableOpacity className="flex-1 py-3 items-center justify-center bg-gray-50 rounded-xl border border-gray-200">
                  <Text className="text-text-muted">Chọn danh mục</Text>
                </TouchableOpacity>
              </View>
              <View>
                <Text className="text-sm font-medium text-text-main mb-1">Ghi chú</Text>
                <TextInput
                  className="bg-gray-50 border border-gray-200 rounded-xl px-4 py-3 text-text-main"
                  placeholder="Thêm ghi chú..."
                  multiline
                  numberOfLines={3}
                />
              </View>
            </View>

            {/* Save button - gated by auth */}
            <Button
              title={t('common.save') || 'Lưu giao dịch'}
              className="mt-6"
              onPress={handleSavePress}
              variant="primary"
            />

            {!isAuthenticated && (
              <Text className="mt-3 text-center text-xs text-text-muted">
                {t('tabs.addDesc')}
              </Text>
            )}
          </View>
        </View>
      </ScrollView>

      {/* Login modal for guest */}
      <Modal visible={showLoginModal} animationType="slide" transparent={true}>
        <View className="flex-1 bg-black/50 items-center justify-center p-6">
          <View className="w-full max-w-md bg-white rounded-2xl p-6 shadow-xl">
            <Text className="text-xl font-bold text-text-main text-center mb-2">
              {t('tabs.loginToSaveTitle')}
            </Text>
            <Text className="text-sm text-text-muted text-center mb-6 px-4">
              {t('tabs.loginToSaveMessage')}
            </Text>
            <View className="space-y-3">
              <Button
                title={t('tabs.loginButton')}
                onPress={handleLoginPress}
                variant="primary"
              />
              <Button
                title={t('tabs.continueAsGuest')}
                onPress={() => setShowLoginModal(false)}
                variant="outline"
              />
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}
