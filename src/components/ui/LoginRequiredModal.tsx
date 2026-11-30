import React from 'react';
import { Image, Modal, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { Button } from '@/components/ui/Button';

const MIU_MIU_IMAGE = require('@/assets/images/miu-miu.png');

interface LoginRequiredModalProps {
  visible: boolean;
  onClose: () => void;
  /** Route quay lại sau khi đăng nhập thành công */
  redirect: string;
  title?: string;
  message?: string;
}

/**
 * Bottom-sheet nhắc đăng nhập dùng chung cho các hành động cần auth
 * (chia tiền, lưu giao dịch, thêm nguồn tiền...).
 */
export function LoginRequiredModal({
  visible,
  onClose,
  redirect,
  title,
  message,
}: LoginRequiredModalProps) {
  const router = useRouter();
  const { t } = useTranslation();

  const handleLoginPress = () => {
    onClose();
    router.push(`/(auth)/login?redirect=${encodeURIComponent(redirect)}` as any);
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent
      onRequestClose={onClose}
    >
      <View className="flex-1 bg-black/50 justify-end">
        <View className="bg-white rounded-t-3xl px-6 pt-4 pb-10 shadow-2xl items-center">
          <View className="h-1 w-12 rounded-full bg-gray-200 mb-5" />

          <View className="h-20 w-20 items-center justify-center rounded-full bg-amber-100 border-2 border-amber-200/80 mb-4">
            <Image
              source={MIU_MIU_IMAGE}
              style={{ width: 60, height: 60 }}
              resizeMode="contain"
            />
          </View>

          <Text className="text-xl font-extrabold text-text-main text-center mb-2">
            {title || t('tabs.loginToSaveTitle')}
          </Text>
          <Text className="text-sm text-text-muted text-center font-sans mb-6 px-4">
            {message || t('tabs.guestModeMessage')}
          </Text>

          <View className="w-full gap-y-3">
            <Button
              title={t('tabs.loginButton')}
              onPress={handleLoginPress}
              variant="primary"
            />
            <Button
              title={t('tabs.continueAsGuest')}
              onPress={onClose}
              variant="outline"
            />
          </View>
        </View>
      </View>
    </Modal>
  );
}
