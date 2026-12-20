import '@/lib/suppress-warnings';
import '../global.css';
import { initI18n } from '@/i18n';
import React, { useEffect, useRef, useState } from 'react';
import { Stack, useRouter } from 'expo-router';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { Platform, View } from 'react-native';
import { enableScreens } from 'react-native-screens';
import * as LocalAuthentication from 'expo-local-authentication';
import * as SplashScreen from 'expo-splash-screen';
import { useTranslation } from 'react-i18next';

import {
  useFonts,
  BeVietnamPro_400Regular,
  BeVietnamPro_500Medium,
  BeVietnamPro_600SemiBold,
  BeVietnamPro_700Bold,
  BeVietnamPro_800ExtraBold,
} from '@expo-google-fonts/be-vietnam-pro';

import { useAuthStore } from '@/stores/auth.store';
import { useFinanceStore } from '@/stores/finance.store';
import { useSettingsStore } from '@/stores/settings.store';
import { Toast } from '@/components/ui/Toast';
import { AppErrorBoundary } from '@/components/ui/ErrorBoundary';
import { AnimatedSplashScreen } from '@/components/ui/AnimatedSplashScreen';
import { STORAGE_KEYS } from '@/lib/constants';
import { getItem, setItem } from '@/lib/secure-storage';
import {
  requestPushPermissions,
  setupNotificationHandler,
  subscribeToNotificationResponses,
} from '@/services/notification.service';
import { googleAuthService } from '@/services/google-auth.service';

enableScreens(true);
SplashScreen.preventAutoHideAsync().catch(() => {});
setupNotificationHandler();

const MIN_SPLASH_MS = 150;

export default function RootLayout() {
  const router = useRouter();
  const { t } = useTranslation();
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const isGuestMode = useAuthStore((s) => s.isGuestMode);
  const isLoading = useAuthStore((s) => s.isLoading);
  const initializeAuth = useAuthStore((s) => s.initializeAuth);
  const [isI18nReady, setIsI18nReady] = useState(false);
  const [isBiometricVerified, setIsBiometricVerified] = useState(false);
  const [minSplashTimePassed, setMinSplashTimePassed] = useState(false);
  const [isSplashFinished, setIsSplashFinished] = useState(false);
  const hasHandledInitialAuthRef = useRef(false);
  const prevIsAuthenticatedRef = useRef(isAuthenticated);

  const [fontsLoaded] = useFonts({
    BeVietnamPro_400Regular,
    BeVietnamPro_500Medium,
    BeVietnamPro_600SemiBold,
    BeVietnamPro_700Bold,
    BeVietnamPro_800ExtraBold,
  });

  useEffect(() => {
    // Hide static native splash as soon as our React tree mounts
    SplashScreen.hideAsync().catch(() => {});

    // Giữ splash animation tối thiểu 450ms để hiệu ứng xuất hiện mượt mà
    const timer = setTimeout(() => {
      setMinSplashTimePassed(true);
    }, MIN_SPLASH_MS);

    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    // Khởi tạo cấu hình Google Sign-In SDK
    googleAuthService.configure();

    let deferredTimer: ReturnType<typeof setTimeout> | null = null;
    const rafId = requestAnimationFrame(() => {
      deferredTimer = setTimeout(() => {
        // Yêu cầu quyền thông báo đẩy lần đầu mở app
        const requestInitialPushPermission = async () => {
          if (Platform.OS === 'web') return;
          try {
            const requested = await getItem(STORAGE_KEYS.PUSH_PERMISSION_REQUESTED);
            if (!requested) {
              await setItem(STORAGE_KEYS.PUSH_PERMISSION_REQUESTED, 'true');
              const granted = await requestPushPermissions();
              await setItem(
                STORAGE_KEYS.PUSH_NOTIFICATIONS_ENABLED,
                granted ? 'true' : 'false'
              );
            }
          } catch {
            // Ignored in unsupported platforms
          }
        };
        requestInitialPushPermission();
      }, 0);
    });

    return () => {
      cancelAnimationFrame(rafId);
      if (deferredTimer) clearTimeout(deferredTimer);
    };
  }, []);

  useEffect(() => {
    initI18n().then(() => setIsI18nReady(true));
    initializeAuth();
    useSettingsStore.getState().loadSettings();
    useFinanceStore.getState().loadFinanceData();
  }, [initializeAuth]);

  useEffect(() => {
    const unsubscribe = subscribeToNotificationResponses((payload) => {
      router.push({
        pathname: '/add-transaction',
        params: {
          type: payload.type,
          amount: payload.amount,
          categoryId: payload.categoryId,
          note: payload.note,
          planName: payload.planName,
        },
      });
    });
    return unsubscribe;
  }, [router]);

  useEffect(() => {
    let cancelled = false;
    if (prevIsAuthenticatedRef.current && !isAuthenticated) {
      hasHandledInitialAuthRef.current = false;
    }
    prevIsAuthenticatedRef.current = isAuthenticated;

    if (!isLoading && fontsLoaded && isI18nReady && !hasHandledInitialAuthRef.current) {
      if (isAuthenticated) {
        // Kiểm tra xem người dùng có bật khóa sinh trắc học không
        getItem(STORAGE_KEYS.BIOMETRIC_ENABLED).then(async (enabled) => {
          if (cancelled) return;
          if (enabled === 'true' && !isBiometricVerified) {
            const hasHardware = await LocalAuthentication.hasHardwareAsync();
            const isEnrolled = await LocalAuthentication.isEnrolledAsync();
            if (cancelled) return;
            if (hasHardware && isEnrolled) {
              const res = await LocalAuthentication.authenticateAsync({
                promptMessage: t('common.biometricPrompt'),
                fallbackLabel: t('common.biometricFallback'),
              });
              if (cancelled) return;
              if (res.success) {
                setIsBiometricVerified(true);
                hasHandledInitialAuthRef.current = true;
                router.replace('/(tabs)' as any);
              }
              return;
            }
          }
          hasHandledInitialAuthRef.current = true;
          router.replace('/(tabs)' as any);
        });
      } else if (isGuestMode) {
        hasHandledInitialAuthRef.current = true;
        router.replace('/(tabs)' as any);
      } else {
        hasHandledInitialAuthRef.current = true;
        router.replace('/(auth)/login' as any);
      }
    }
    return () => {
      cancelled = true;
    };
  }, [isLoading, fontsLoaded, isI18nReady, isAuthenticated, isGuestMode, isBiometricVerified, router, t]);

  const isAppReady = fontsLoaded && isI18nReady && !isLoading && minSplashTimePassed;

  if (!fontsLoaded || !isI18nReady) {
    return (
      <View style={{ flex: 1 }}>
        <AnimatedSplashScreen isReady={false} />
      </View>
    );
  }

  return (
    <SafeAreaProvider>
      <GestureHandlerRootView style={{ flex: 1 }}>
        <AppErrorBoundary>
          <Stack
            screenOptions={{
              headerShown: false,
              animation: 'fade',
              animationDuration: 220,
              freezeOnBlur: true,
            }}
          >
          <Stack.Screen
            name="add-transaction"
            options={{
              presentation: 'modal',
              animation: 'slide_from_bottom',
              animationDuration: 280,
            }}
          />
          <Stack.Screen
            name="miumiu-chat"
            options={{
              animation: 'slide_from_right',
              animationDuration: 260,
              gestureEnabled: true,
            }}
          />
          <Stack.Screen
            name="qr-scanner"
            options={{
              animation: 'slide_from_bottom',
              animationDuration: 280,
            }}
          />
          <Stack.Screen
            name="budget"
            options={{
              animation: 'slide_from_right',
              animationDuration: 250,
              gestureEnabled: true,
            }}
          />
          <Stack.Screen
            name="category-detail"
            options={{
              animation: 'slide_from_right',
              animationDuration: 250,
              gestureEnabled: true,
            }}
          />
          <Stack.Screen
            name="edit-transaction"
            options={{
              presentation: 'modal',
              animation: 'slide_from_bottom',
              animationDuration: 280,
            }}
          />
          <Stack.Screen
            name="create-split"
            options={{
              animation: 'slide_from_right',
              animationDuration: 260,
              gestureEnabled: true,
            }}
          />
          <Stack.Screen
            name="split-detail"
            options={{
              animation: 'slide_from_right',
              animationDuration: 250,
              gestureEnabled: true,
            }}
          />
          <Stack.Screen
            name="categories"
            options={{
              animation: 'slide_from_right',
              animationDuration: 250,
              gestureEnabled: true,
            }}
          />
          <Stack.Screen
            name="recurring-transactions"
            options={{
              animation: 'slide_from_right',
              animationDuration: 250,
              gestureEnabled: true,
            }}
          />
          <Stack.Screen
            name="edit-profile"
            options={{
              animation: 'slide_from_right',
              animationDuration: 250,
              gestureEnabled: true,
            }}
          />
          <Stack.Screen
            name="about"
            options={{
              animation: 'slide_from_right',
              animationDuration: 250,
              gestureEnabled: true,
            }}
          />
          <Stack.Screen
            name="feedback"
            options={{
              animation: 'slide_from_right',
              animationDuration: 250,
              gestureEnabled: true,
            }}
          />
          </Stack>
        </AppErrorBoundary>
        <Toast />
        {!isSplashFinished && (
          <AnimatedSplashScreen
            isReady={isAppReady}
            onFinish={() => setIsSplashFinished(true)}
          />
        )}
      </GestureHandlerRootView>
    </SafeAreaProvider>
  );
}
