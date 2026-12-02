import React, { useState } from 'react';
import { Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { useAuthStore } from '@/stores/auth.store';
import { LoginRequiredModal } from '@/components/ui/LoginRequiredModal';

export default function SplitScreen() {
  const { redirect } = useLocalSearchParams<{ redirect?: string }>();
  const { t } = useTranslation();
  const { isAuthenticated } = useAuthStore();

  const [showLoginModal, setShowLoginModal] = useState(!isAuthenticated);

  const getRedirectPath = () => {
    if (redirect && redirect.startsWith('/')) {
      return redirect;
    }
    return '/(tabs)/split';
  };

  if (!isAuthenticated) {
    return (
      <SafeAreaView className="flex-1 bg-background-warm font-sans">
        <View className="flex-1 items-center justify-center bg-background-warm px-6">
          <Text className="text-xl font-bold text-text-main">{t('tabs.splitTitle')}</Text>
          <Text className="mt-2 text-center text-sm text-text-muted">
            {t('tabs.splitDesc')}
          </Text>
        </View>

        <LoginRequiredModal
          visible={showLoginModal}
          onClose={() => setShowLoginModal(false)}
          redirect={getRedirectPath()}
        />
      </SafeAreaView>
    );
  }

  return (
    <View className="flex-1 items-center justify-center bg-background-warm px-6">
      <Text className="text-xl font-bold text-text-main">{t('tabs.splitTitle')}</Text>
      <Text className="mt-2 text-center text-sm text-text-muted">
        {t('tabs.splitDesc')}
      </Text>
    </View>
  );
}