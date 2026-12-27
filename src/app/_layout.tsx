import '@/lib/suppress-warnings';
import '../global.css';
import { initI18n } from '@/i18n';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Stack, useRouter } from 'expo-router';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { AppState, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { enableScreens } from 'react-native-screens';
import * as LocalAuthentication from 'expo-local-authentication';
import * as SplashScreen from 'expo-splash-screen';
import { useTranslation } from 'react-i18next';
import { Fingerprint } from 'lucide-react-native';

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
import { useUiStore } from '@/stores/ui.store';
import { Toast } from '@/components/ui/Toast';
import { SyncProgressBanner } from '@/components/ui/SyncProgressBanner';
import { AppErrorBoundary } from '@/components/ui/ErrorBoundary';
import { AnimatedSplashScreen } from '@/components/ui/AnimatedSplashScreen';
import { STORAGE_KEYS } from '@/lib/constants';
import { getItem, setItem } from '@/lib/secure-storage';
import { flushSyncQueue, loadPendingQueueCount } from '@/lib/sync-queue';
import { useNetworkStatus } from '@/hooks/useNetworkStatus';
import {
  notifyHostTransferPending,
  requestPushPermissions,
  setupNotificationHandler,
  subscribeToNotificationResponses,
} from '@/services/notification.service';
import { splitService } from '@/services/split.service';
import { googleAuthService } from '@/services/google-auth.service';

enableScreens(true);
SplashScreen.preventAutoHideAsync().catch(() => {});
setupNotificationHandler();

const MIN_SPLASH_MS = 80;
const MIU_MIU_AVATAR = require('@/assets/images/miu-miu.webp');

export default function RootLayout() {
  const router = useRouter();
  const { t } = useTranslation();
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const isGuestMode = useAuthStore((s) => s.isGuestMode);
  const isLoading = useAuthStore((s) => s.isLoading);
  const initializeAuth = useAuthStore((s) => s.initializeAuth);
  const [isI18nReady, setIsI18nReady] = useState(false);
  const [isBiometricVerified, setIsBiometricVerified] = useState(false);
  const [requiresBiometricLock, setRequiresBiometricLock] = useState(false);
  const [isBiometricPrompting, setIsBiometricPrompting] = useState(false);
  const [minSplashTimePassed, setMinSplashTimePassed] = useState(false);
  const [isSplashFinished, setIsSplashFinished] = useState(false);
  const hasHandledInitialAuthRef = useRef(false);
  const prevIsAuthenticatedRef = useRef(isAuthenticated);
  const notifiedPendingTransfersRef = useRef<Set<string>>(new Set());
  const { isOffline } = useNetworkStatus();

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
    if (!isAuthenticated) return;
    let flushTimer: ReturnType<typeof setTimeout> | null = null;
    void loadPendingQueueCount();
    if (!isOffline) {
      flushTimer = setTimeout(() => {
        void flushSyncQueue();
      }, 600);
    }

    const appStateSub = AppState.addEventListener('change', (nextState) => {
      if (nextState === 'active' && !isOffline) {
        void flushSyncQueue();
      }
    });

    return () => {
      if (flushTimer) clearTimeout(flushTimer);
      appStateSub.remove();
    };
  }, [isAuthenticated, isOffline]);

  useEffect(() => {
    const unsubscribe = subscribeToNotificationResponses(
      (payload) => {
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
      },
      (splitPayload) => {
        router.push({
          pathname: '/split-detail',
          params: { id: splitPayload.billId },
        });
      },
    );
    return unsubscribe;
  }, [router]);

  useEffect(() => {
    if (!isAuthenticated) {
      notifiedPendingTransfersRef.current.clear();
      return;
    }

    let cancelled = false;
    let isChecking = false;

    const checkPendingConfirmations = async () => {
      if (cancelled || isChecking || AppState.currentState !== 'active') return;
      isChecking = true;
      try {
        const listRes = await splitService.list({ status: 'COLLECTING', page: 0, size: 10 });
        const summaries = listRes.data?.items ?? [];
        if (cancelled || summaries.length === 0) return;

        const details = await Promise.all(
          summaries.slice(0, 6).map((item) =>
            splitService.getById(item.id).catch(() => null),
          ),
        );
        if (cancelled) return;

        for (const res of details) {
          const remote = res?.data;
          if (!remote) continue;

          for (const p of remote.participants ?? []) {
            if (p.isHost) continue;
            const key = `${remote.id}:${p.id}`;
            if (p.paymentStatus === 'PENDING_CONFIRMATION') {
              if (!notifiedPendingTransfersRef.current.has(key)) {
                notifiedPendingTransfersRef.current.add(key);
                await notifyHostTransferPending({
                  billId: remote.id,
                  participantId: p.id,
                  participantName: p.name,
                  amount: Math.round(p.amountOwed ?? 0),
                  billTitle: remote.title,
                });
              }
            } else {
              notifiedPendingTransfersRef.current.delete(key);
            }
          }
        }
      } catch {
        // Ignore transient network errors in background poll
      } finally {
        isChecking = false;
      }
    };

    const initialTimer = setTimeout(() => {
      void checkPendingConfirmations();
    }, 2500);
    const interval = setInterval(() => {
      void checkPendingConfirmations();
    }, 20000);
    const appStateSub = AppState.addEventListener('change', (nextState) => {
      if (nextState === 'active') {
        void checkPendingConfirmations();
      }
    });

    return () => {
      cancelled = true;
      clearTimeout(initialTimer);
      clearInterval(interval);
      appStateSub.remove();
    };
  }, [isAuthenticated]);

  const promptBiometricUnlock = useCallback(async () => {
    if (isBiometricPrompting) return false;
    setIsBiometricPrompting(true);
    try {
      const res = await LocalAuthentication.authenticateAsync({
        promptMessage: t('common.biometricPrompt'),
        fallbackLabel: t('common.biometricFallback'),
        cancelLabel: t('common.cancel'),
      });
      if (res.success) {
        setIsBiometricVerified(true);
        setRequiresBiometricLock(false);
        hasHandledInitialAuthRef.current = true;
        router.replace('/(tabs)' as any);
        return true;
      }
      return false;
    } finally {
      setIsBiometricPrompting(false);
    }
  }, [isBiometricPrompting, router, t]);

  useEffect(() => {
    let cancelled = false;
    if (prevIsAuthenticatedRef.current && !isAuthenticated) {
      hasHandledInitialAuthRef.current = false;
      setIsBiometricVerified(false);
      setRequiresBiometricLock(false);
      useUiStore.getState().setIncomeVisible(false);
      useUiStore.getState().setExpenseVisible(false);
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
              setRequiresBiometricLock(true);
              await promptBiometricUnlock();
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
  }, [
    isLoading,
    fontsLoaded,
    isI18nReady,
    isAuthenticated,
    isGuestMode,
    isBiometricVerified,
    promptBiometricUnlock,
    router,
    t,
  ]);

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
            name="notifications"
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
        <SyncProgressBanner />
        <Toast />
        {requiresBiometricLock && !isBiometricVerified ? (
          <View style={biometricGateStyles.overlay}>
            <View style={biometricGateStyles.card}>
              <View style={biometricGateStyles.avatarRing}>
                <Image
                  source={MIU_MIU_AVATAR}
                  style={biometricGateStyles.avatar}
                  contentFit="contain"
                  cachePolicy="memory-disk"
                />
              </View>
              <Text style={biometricGateStyles.title}>
                {t('common.biometricLockTitle')}
              </Text>
              <Text style={biometricGateStyles.subtitle}>
                {t('common.biometricPrompt')}
              </Text>
              <Pressable
                onPress={() => {
                  void promptBiometricUnlock();
                }}
                disabled={isBiometricPrompting}
                style={({ pressed }) => [
                  biometricGateStyles.unlockBtn,
                  pressed && { opacity: 0.85 },
                ]}
                accessibilityRole="button"
              >
                <Fingerprint size={20} color="#FFFFFF" />
                <Text style={biometricGateStyles.unlockBtnText}>
                  {t('common.biometricUnlockBtn')}
                </Text>
              </Pressable>
            </View>
          </View>
        ) : null}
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

const biometricGateStyles = StyleSheet.create({
  overlay: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    zIndex: 9999,
    backgroundColor: '#FDF8F2',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
  },
  card: {
    width: '100%',
    maxWidth: 360,
    backgroundColor: '#FFFFFF',
    borderRadius: 28,
    paddingVertical: 32,
    paddingHorizontal: 24,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#F3EAE0',
    shadowColor: '#1F2937',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.08,
    shadowRadius: 20,
    elevation: 10,
  },
  avatarRing: {
    width: 84,
    height: 84,
    borderRadius: 42,
    backgroundColor: '#FFF7ED',
    borderWidth: 2,
    borderColor: '#FF6B35',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 18,
  },
  avatar: {
    width: 60,
    height: 60,
  },
  title: {
    fontSize: 19,
    fontFamily: 'BeVietnamPro_800ExtraBold',
    color: '#1F2937',
    textAlign: 'center',
  },
  subtitle: {
    marginTop: 8,
    fontSize: 13,
    fontFamily: 'BeVietnamPro_500Medium',
    color: '#6B7280',
    textAlign: 'center',
    lineHeight: 19,
  },
  unlockBtn: {
    marginTop: 24,
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#FF6B35',
    borderRadius: 18,
    paddingVertical: 14,
    paddingHorizontal: 20,
  },
  unlockBtnText: {
    fontSize: 14,
    fontFamily: 'BeVietnamPro_700Bold',
    color: '#FFFFFF',
  },
});
