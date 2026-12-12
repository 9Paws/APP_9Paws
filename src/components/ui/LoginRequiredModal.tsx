import React from 'react';
import { Text, View } from 'react-native';
import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { Button } from '@/components/ui/Button';
import { AnimatedBottomSheet } from '@/components/ui/AnimatedBottomSheet';

const MIU_MIU_IMAGE = require('@/assets/images/miu-miu.webp');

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

  // Snapshot title, message, and redirect while visible so closing animation
  // never flickers to fallback/different text when parent clears props.
  const [snapshot, setSnapshot] = React.useState({
    redirect,
    title,
    message,
  });

  if (
    visible &&
    (snapshot.redirect !== redirect ||
      snapshot.title !== title ||
      snapshot.message !== message)
  ) {
    setSnapshot({ redirect, title, message });
  }

  const activeRedirect = visible ? redirect : snapshot.redirect;
  const activeTitle = visible ? title : snapshot.title;
  const activeMessage = visible ? message : snapshot.message;

  const handleLoginPress = () => {
    onClose();
    router.push(`/(auth)/login?redirect=${encodeURIComponent(activeRedirect)}` as any);
  };

  return (
    <AnimatedBottomSheet
      visible={visible}
      onClose={onClose}
      contentStyle={{ paddingBottom: 34 }}
    >
      <View className="items-center">
        <View className="h-20 w-20 items-center justify-center rounded-full bg-amber-100 border-2 border-amber-200/80 mb-4">
          <Image
            source={MIU_MIU_IMAGE}
            style={{ width: 60, height: 60 }}
            contentFit="contain"
            cachePolicy="memory-disk"
          />
        </View>

        <Text className="text-xl font-extrabold text-text-main text-center mb-2">
          {activeTitle || t('tabs.loginToSaveTitle')}
        </Text>
        <Text className="text-sm text-text-muted text-center font-sans mb-6 px-4">
          {activeMessage || t('tabs.guestModeMessage')}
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
    </AnimatedBottomSheet>
  );
}
