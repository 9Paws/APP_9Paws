import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Modal,
  RefreshControl,
  ScrollView,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import * as LocalAuthentication from 'expo-local-authentication';
import {
  BellRing,
  Check,
  ChevronRight,
  Clock,
  CreditCard,
  Fingerprint,
  Globe,
  Heart,
  HelpCircle,
  LogOut,
  MessageSquare,
  Plus,
  Wallet,
} from 'lucide-react-native';

import { useAuthStore } from '@/stores/auth.store';
import { useSettingsStore, type WalletItem } from '@/stores/settings.store';
import { useToastStore } from '@/stores/toast.store';
import { authService } from '@/services/auth.service';
import { userService } from '@/services/user.service';
import { googleAuthService } from '@/services/google-auth.service';
import { requestPushPermissions } from '@/services/notification.service';
import { getItem } from '@/lib/secure-storage';
import { STORAGE_KEYS } from '@/lib/constants';
import { changeLanguage, type SupportedLanguage } from '@/i18n';
import i18n from '@/i18n';

import { ProfileSkeleton } from '@/components/ui/Skeleton';
import { AnimatedSwitch } from '@/components/ui/AnimatedSwitch';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { LoginRequiredModal } from '@/components/ui/LoginRequiredModal';

const MIU_MIU_IMAGE = require('@/assets/images/miu-miu.png');

const CURRENCIES = [
  { code: 'VND', name: 'profile.currencyVnd', symbol: '₫', flag: '🇻🇳', locale: 'vi-VN' },
  { code: 'USD', name: 'profile.currencyUsd', symbol: '$', flag: '🇺🇸', locale: 'en-US' },
  { code: 'EUR', name: 'profile.currencyEur', symbol: '€', flag: '🇪🇺', locale: 'de-DE' },
  { code: 'JPY', name: 'profile.currencyJpy', symbol: '¥', flag: '🇯🇵', locale: 'ja-JP' },
  { code: 'KRW', name: 'profile.currencyKrw', symbol: '₩', flag: '🇰🇷', locale: 'ko-KR' },
  { code: 'CNY', name: 'profile.currencyCny', symbol: '¥', flag: '🇨🇳', locale: 'zh-CN' },
] as const;

const REMINDER_TIMES = ['20:00', '20:30', '21:00', '21:30', '22:00', '22:30'] as const;

const WALLET_TYPE_ICON = {
  bank: <CreditCard size={18} color="#F15C22" />,
  wallet: <Wallet size={18} color="#F15C22" />,
  cash: <Text className="text-base">💵</Text>,
} as const;

const isImageUri = (uri?: string | null) => {
  if (!uri) return false;
  return (
    uri.startsWith('file://') ||
    uri.startsWith('content://') ||
    uri.startsWith('http://') ||
    uri.startsWith('https://') ||
    uri.startsWith('data:image') ||
    uri.startsWith('ph://')
  );
};

interface SettingRowProps {
  icon: React.ReactNode;
  iconBgColor?: string;
  title: string;
  subtitle?: string;
  rightElement?: React.ReactNode;
  onPress?: () => void;
}

function SettingRow({
  icon,
  iconBgColor = 'bg-gray-100',
  title,
  subtitle,
  rightElement,
  onPress,
}: SettingRowProps) {
  const content = (
    <View className="flex-row items-center py-3.5">
      <View className={`h-11 w-11 items-center justify-center rounded-2xl ${iconBgColor} mr-3.5`}>
        {icon}
      </View>
      <View className="flex-1 mr-2">
        <Text className="text-sm font-bold text-text-main">{title}</Text>
        {subtitle && (
          <Text className="mt-0.5 text-xs text-text-muted leading-4 font-sans">{subtitle}</Text>
        )}
      </View>
      {rightElement || (
        <ChevronRight size={18} color="#9CA3AF" />
      )}
    </View>
  );

  if (onPress) {
    return (
      <TouchableOpacity activeOpacity={0.7} onPress={onPress}>
        {content}
      </TouchableOpacity>
    );
  }

  return content;
}

export default function ProfileScreen() {
  const router = useRouter();
  const { t } = useTranslation();
  const { user, logout, updateUser, isAuthenticated } = useAuthStore();
  const showToast = useToastStore((state) => state.showToast);

  const [isProfileLoading, setIsProfileLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);

  const {
    isLoaded: isSettingsLoaded,
    loadSettings,
    wallets,
    addWallet,
    faceIdEnabled,
    isBiometricSupported,
    setFaceIdEnabled,
    pushNotificationEnabled,
    setPushNotificationEnabled,
    reminderEnabled,
    reminderTime,
    setReminder,
    currentCurrency,
    setCurrentCurrency,
  } = useSettingsStore();
  const [isLoggingOut, setIsLoggingOut] = useState(false);

  const [isLogoutModalVisible, setIsLogoutModalVisible] = useState(false);
  const [showLoginModal, setShowLoginModal] = useState(false);

  const [isAddWalletModalVisible, setIsAddWalletModalVisible] = useState(false);
  const [newWalletName, setNewWalletName] = useState('');
  const [newWalletBalance, setNewWalletBalance] = useState('');
  const [newWalletType, setNewWalletType] = useState<'bank' | 'wallet' | 'cash'>('bank');

  const [isReminderModalVisible, setIsReminderModalVisible] = useState(false);
  const [isCurrencyModalVisible, setIsCurrencyModalVisible] = useState(false);
  const [isLanguageModalVisible, setIsLanguageModalVisible] = useState(false);
  const [isGoogleLinkModalVisible, setIsGoogleLinkModalVisible] = useState(false);
  const [isUpdatingGoogleLink, setIsUpdatingGoogleLink] = useState(false);

  const handleLoginPress = () => {
    setShowLoginModal(false);
    router.push('/(auth)/login?redirect=/tabs/profile' as any);
  };

  const handleTogglePushNotification = async (value: boolean) => {
    if (value && !pushNotificationEnabled) {
      const granted = await requestPushPermissions();
      if (!granted) {
        showToast({ type: 'info', title: t('common.notice'), message: t('profile.pushNotificationDisabledNotice') });
        return;
      }
      await setPushNotificationEnabled(true);
      showToast({ type: 'success', title: t('common.success'), message: t('profile.pushNotificationEnabledSuccess') });
      return;
    }
    await setPushNotificationEnabled(false);
    showToast({ type: 'info', title: t('common.notice'), message: t('profile.pushNotificationOffNotice') });
  };

  const handleToggleBiometric = async (value: boolean) => {
    if (value) {
      const res = await LocalAuthentication.authenticateAsync({
        promptMessage: t('profile.biometricPrompt'),
        fallbackLabel: t('common.cancel'),
      });
      if (!res.success) return;
      await setFaceIdEnabled(true);
      showToast({ type: 'success', title: t('common.success'), message: t('profile.biometricEnabledSuccess') });
      return;
    }
    await setFaceIdEnabled(false);
    showToast({ type: 'info', title: t('common.notice'), message: t('profile.biometricDisabledNotice') });
  };

  const handleToggleReminder = async (value: boolean) => {
    if (value && !pushNotificationEnabled) {
      showToast({ type: 'info', title: t('common.notice'), message: t('profile.reminderNeedsPushNotice') });
      return;
    }
    await setReminder(value);
    if (value) {
      setIsReminderModalVisible(true);
    } else {
      showToast({ type: 'info', title: t('common.notice'), message: t('profile.reminderDisabledNotice') });
    }
  };

  const handleSelectReminderTime = async (time: string) => {
    await setReminder(true, time);
    setIsReminderModalVisible(false);
    showToast({ type: 'success', title: t('common.success'), message: t('profile.reminderTimeSetSuccess', { time }) });
  };

  const handleSelectCurrency = async (code: string) => {
    const curr = CURRENCIES.find((c) => c.code === code);
    await setCurrentCurrency(code);
    setIsCurrencyModalVisible(false);
    if (curr) {
      showToast({ type: 'success', title: t('profile.currencyChangedTitle'), message: t('profile.currencyChangedMessage', { name: t(curr.name) }) });
    }
  };

  const handleSelectLanguage = async (lang: SupportedLanguage) => {
    await changeLanguage(lang);
    setIsLanguageModalVisible(false);
  };

  const handleConfirmLinkGoogle = async () => {
    setIsUpdatingGoogleLink(true);
    try {
      const { idToken } = await googleAuthService.signIn();
      const res = await userService.linkGoogle({ idToken });
      updateUser({ isGoogleLinked: res.data.isGoogleLinked });
      setIsGoogleLinkModalVisible(false);
      showToast({ type: 'success', title: t('common.success'), message: t('profile.googleLinkSuccess') });
    } catch {
      showToast({ type: 'error', title: t('common.error'), message: t('profile.googleLinkFailed') });
    } finally {
      setIsUpdatingGoogleLink(false);
    }
  };

  const handleCreateWallet = async () => {
    if (!isAuthenticated) {
      setIsAddWalletModalVisible(false);
      setShowLoginModal(true);
      return;
    }
    if (!newWalletName.trim()) {
      showToast({ type: 'info', title: t('common.notice'), message: t('profile.enterSourceNameNotice') });
      return;
    }
    const balanceNum = parseFloat(newWalletBalance.replace(/[^0-9]/g, '')) || 0;
    const newSource: WalletItem = {
      id: Date.now().toString(),
      name: newWalletName.trim(),
      type: newWalletType,
      balance: balanceNum,
    };
    await addWallet(newSource);
    setNewWalletName('');
    setNewWalletBalance('');
    setNewWalletType('bank');
    setIsAddWalletModalVisible(false);
    showToast({ type: 'success', title: t('common.success'), message: t('profile.addSourceSuccess') });
  };

  const formatBalance = (amount: number) => {
    const curr = CURRENCIES.find((c) => c.code === currentCurrency) || CURRENCIES[0];
    return `${new Intl.NumberFormat(curr.locale).format(amount)} ${curr.symbol}`;
  };

  const onRefresh = React.useCallback(async () => {
    setIsRefreshing(true);
    try {
      const [res] = await Promise.all([
        userService.getProfile(),
        loadSettings(),
      ]);
      if (res?.data) {
        const localAvatar = await getItem(STORAGE_KEYS.AVATAR);
        updateUser({
          fullName: res.data.fullName,
          phoneNumber: res.data.phoneNumber,
          avatarUrl: res.data.avatarUrl || localAvatar || user?.avatarUrl,
          isGoogleLinked: res.data.isGoogleLinked,
          companionDays: res.data.companionDays,
        });
      }
    } catch {
      // ignore
    } finally {
      setIsRefreshing(false);
    }
  }, [updateUser, user, loadSettings]);

  const fullName = user?.fullName || (isAuthenticated ? t('profile.defaultUserName') : '');
  const email = user?.email || '';
  const firstName = fullName.split(' ').pop() || (isAuthenticated ? t('profile.defaultFirstName') : '');

  useEffect(() => {
    if (!isSettingsLoaded) {
      loadSettings();
    }

    userService.getProfile().then(async (res) => {
      if (res?.data) {
        const localAvatar = await getItem(STORAGE_KEYS.AVATAR);
        updateUser({
          fullName: res.data.fullName,
          phoneNumber: res.data.phoneNumber,
          avatarUrl: res.data.avatarUrl || localAvatar || user?.avatarUrl,
          isGoogleLinked: res.data.isGoogleLinked,
          companionDays: res.data.companionDays,
        });
      }
    }).catch(() => {})
      .finally(() => {
        setIsProfileLoading(false);
      });
  }, [updateUser, user, isSettingsLoaded, loadSettings]);

  const handleLogout = () => {
    setIsLogoutModalVisible(true);
  };

  const handleConfirmLogout = async () => {
    if (!isAuthenticated) {
      setIsLogoutModalVisible(false);
      router.push('/(auth)/login?redirect=/tabs/profile' as any);
      return;
    }
    setIsLoggingOut(true);
    try {
      const refreshToken = await getItem(STORAGE_KEYS.REFRESH_TOKEN);
      if (refreshToken) {
        await authService.logout(refreshToken);
      }
    } catch {
    } finally {
      await logout();
      setIsLoggingOut(false);
      setIsLogoutModalVisible(false);
      router.replace('/(auth)/login' as any);
    }
  };

  if (isProfileLoading || !isSettingsLoaded) {
    return <ProfileSkeleton />;
  }

  return (
    <SafeAreaView className="flex-1 bg-background-warm font-sans">
      <ScrollView
        contentContainerStyle={{ flexGrow: 1 }}
        showsVerticalScrollIndicator={false}
        className="px-5 pt-3 pb-12"
        refreshControl={<RefreshControl refreshing={isRefreshing} onRefresh={onRefresh} tintColor="#F15C22" colors={["#F15C22"]} />}
      >
        {/* Top bar - Greeting */}
        <View className="flex-row items-center justify-between mb-6">
          <View>
            {isAuthenticated ? (
              <>
                <Text className="text-xl font-extrabold text-text-main">
                  {t('profile.greeting', { name: firstName })}
                </Text>
                <Text className="mt-1 text-sm text-text-muted font-medium">
                  {t('profile.subtitle')}
                </Text>
              </>
            ) : (
              <Text className="text-xl font-extrabold text-text-main">
                {t('tabs.guestModeTitle')}
              </Text>
            )}
          </View>

          {/* Avatar in top bar */}
          <View className="h-12 w-12 items-center justify-center rounded-full overflow-hidden bg-amber-100 border border-amber-200">
            {isImageUri(user?.avatarUrl) ? (
              <Image source={{ uri: user!.avatarUrl! }} style={{ width: 48, height: 48, borderRadius: 24 }} resizeMode="cover" />
            ) : user?.avatarUrl && user.avatarUrl !== '🐱' ? (
              <Text className="text-2xl">{user.avatarUrl}</Text>
            ) : (
              <Image source={MIU_MIU_IMAGE} style={{ width: 40, height: 40 }} resizeMode="contain" />
            )}
          </View>
        </View>

        {/* Profile Card - Only for authenticated */}
        {isAuthenticated && (
          <View className="bg-white rounded-3xl p-5 border border-gray-100 shadow-sm flex-row items-center mb-6">
            <View className="h-20 w-20 rounded-full overflow-hidden bg-amber-100 items-center justify-center border-2 border-amber-200 mr-4">
              {isImageUri(user?.avatarUrl) ? (
                <Image source={{ uri: user!.avatarUrl! }} style={{ width: 80, height: 80, borderRadius: 40 }} resizeMode="cover" />
              ) : user?.avatarUrl && user.avatarUrl !== '🐱' ? (
                <Text className="text-4xl">{user.avatarUrl}</Text>
              ) : (
                <Image source={MIU_MIU_IMAGE} style={{ width: 60, height: 60 }} resizeMode="contain" />
              )}
            </View>

            <View className="flex-1">
              <Text className="text-lg font-bold text-text-main">{fullName}</Text>
              <Text className="text-sm text-text-muted mt-1 font-sans">{email}</Text>
              <Text className="mt-2 text-xs text-text-muted font-sans">
                {t('profile.companionWithMiuMiu', { days: user?.companionDays || 142 })}
              </Text>
            </View>

            <TouchableOpacity
              activeOpacity={0.7}
              onPress={() => router.push('/edit-profile' as any)}
              className="h-10 w-10 items-center justify-center rounded-full bg-gray-50 border border-gray-200"
            >
              <ChevronRight size={20} color="#6B7280" />
            </TouchableOpacity>
          </View>
        )}

        {!isAuthenticated && (
          <View className="bg-white rounded-3xl p-6 border border-gray-100 shadow-sm items-center mb-6">
            <View className="h-24 w-24 rounded-full bg-amber-100 items-center justify-center border-2 border-amber-200 mb-4">
              <Image source={MIU_MIU_IMAGE} style={{ width: 80, height: 80 }} resizeMode="contain" />
            </View>
            <Text className="text-lg font-bold text-text-main text-center mb-2">
              {t('tabs.guestModeTitle')}
            </Text>
            <Text className="text-sm text-text-muted text-center mb-4 px-4">
              {t('tabs.guestModeMessage')}
            </Text>
            <Button
              title={t('tabs.guestLoginButton')}
              onPress={handleLoginPress}
              variant="primary"
              className="w-auto min-w-[200px]"
            />
          </View>
        )}

        {/* Wallets / Sources of funds - authenticated only */}
        {isAuthenticated && (
          <View className="mb-6">
            <View className="flex-row items-center justify-between mb-3 px-1">
              <View className="flex-row items-center gap-x-2">
                <View className="h-6 w-6 items-center justify-center rounded-md bg-orange-100">
                  <Wallet size={14} color="#F15C22" />
                </View>
                <Text className="text-sm font-bold text-text-main">
                  {t('profile.walletsSection')}
                </Text>
              </View>
              <TouchableOpacity
                activeOpacity={0.7}
                onPress={() => setIsAddWalletModalVisible(true)}
                className="flex-row items-center gap-x-1"
              >
                <Plus size={14} color="#F15C22" />
                <Text className="text-xs font-bold text-brand">{t('profile.addWallet')}</Text>
              </TouchableOpacity>
            </View>

            <View className="bg-white rounded-3xl p-4 border border-gray-100 shadow-sm">
              {wallets.length === 0 ? (
                <TouchableOpacity
                  activeOpacity={0.7}
                  onPress={() => setIsAddWalletModalVisible(true)}
                  className="items-center py-4"
                >
                  <View className="h-12 w-12 rounded-full bg-orange-50 items-center justify-center mb-2.5">
                    <Wallet size={22} color="#F15C22" />
                  </View>
                  <Text className="text-sm font-bold text-text-main">{t('profile.emptyWalletsTitle')}</Text>
                  <Text className="text-xs text-text-muted mt-1 text-center font-sans">
                    {t('profile.emptyWalletsSub')}
                  </Text>
                </TouchableOpacity>
              ) : (
                <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                  {wallets.map((wallet) => (
                    <View
                      key={wallet.id}
                      className="w-40 bg-gray-50 rounded-2xl p-4 border border-gray-100 mr-3"
                    >
                      <View className="h-9 w-9 rounded-xl bg-orange-100 items-center justify-center mb-2.5">
                        {WALLET_TYPE_ICON[wallet.type]}
                      </View>
                      <Text className="text-sm font-bold text-text-main" numberOfLines={1}>
                        {wallet.name}
                      </Text>
                      <Text className="text-xs text-text-muted font-sans mt-0.5">
                        {t(wallet.type === 'bank' ? 'profile.typeBank' : wallet.type === 'wallet' ? 'profile.typeWallet' : 'profile.typeCash')}
                      </Text>
                      <Text className="text-sm font-extrabold text-brand mt-1.5" numberOfLines={1}>
                        {formatBalance(wallet.balance)}
                      </Text>
                    </View>
                  ))}
                </ScrollView>
              )}
            </View>
          </View>
        )}

        {/* Settings & Security - authenticated only */}
        {isAuthenticated && (
          <View className="mb-6">
            <View className="flex-row items-center gap-x-2.5 mb-3 px-1">
              <Fingerprint size={16} color="#F15C22" />
              <Text className="text-sm font-bold text-text-main">
                {t('profile.securitySection')}
              </Text>
            </View>

            <View className="bg-white rounded-3xl p-4 border border-gray-100 shadow-sm">
              <SettingRow
                icon={<BellRing size={20} color="#F97316" />}
                iconBgColor="bg-orange-50"
                title={t('profile.pushNotification')}
                subtitle={t('profile.pushNotificationSub')}
                rightElement={
                  <AnimatedSwitch
                    value={pushNotificationEnabled}
                    onValueChange={handleTogglePushNotification}
                    trackColor={{ false: '#E5E7EB', true: '#F15C22' }}
                    thumbColor="#FFFFFF"
                  />
                }
              />
              <View className="h-px bg-gray-100 my-1" />

              <View style={{ opacity: isBiometricSupported ? 1 : 0.55 }}>
                <SettingRow
                  icon={<Fingerprint size={20} color={isBiometricSupported ? '#8B5CF6' : '#9CA3AF'} />}
                  iconBgColor={isBiometricSupported ? 'bg-purple-50' : 'bg-gray-100'}
                  title={t('profile.biometric')}
                  subtitle={isBiometricSupported ? t('profile.biometricSub') : t('profile.biometricUnsupported')}
                  rightElement={
                    <AnimatedSwitch
                      value={isBiometricSupported && faceIdEnabled}
                      onValueChange={handleToggleBiometric}
                      disabled={!isBiometricSupported}
                      trackColor={{ false: '#E5E7EB', true: '#F15C22' }}
                      thumbColor="#FFFFFF"
                    />
                  }
                />
              </View>
              <View className="h-px bg-gray-100 my-1" />

              <SettingRow
                icon={<Clock size={20} color="#0EA5E9" />}
                iconBgColor="bg-sky-50"
                title={t('profile.reminder')}
                subtitle={t('profile.reminderSub', { time: reminderTime })}
                rightElement={
                  <AnimatedSwitch
                    value={reminderEnabled}
                    onValueChange={handleToggleReminder}
                    trackColor={{ false: '#E5E7EB', true: '#F15C22' }}
                    thumbColor="#FFFFFF"
                  />
                }
              />
              <View className="h-px bg-gray-100 my-1" />

              <SettingRow
                icon={<CreditCard size={20} color="#10B981" />}
                iconBgColor="bg-emerald-50"
                title={t('profile.currency')}
                subtitle={`${t((CURRENCIES.find((c) => c.code === currentCurrency) || CURRENCIES[0]).name)} (${currentCurrency})`}
                onPress={() => setIsCurrencyModalVisible(true)}
              />
              <View className="h-px bg-gray-100 my-1" />

              <SettingRow
                icon={<Globe size={20} color="#6366F1" />}
                iconBgColor="bg-indigo-50"
                title={t('profile.language')}
                subtitle={i18n.language === 'vi' ? t('profile.languageVi') : t('profile.languageEn')}
                onPress={() => setIsLanguageModalVisible(true)}
              />
              <View className="h-px bg-gray-100 my-1" />

              <SettingRow
                icon={<Globe size={20} color="#EA580C" />}
                iconBgColor="bg-orange-50"
                title={t('profile.googleAccount')}
                subtitle={user?.isGoogleLinked ? t('profile.googleAccountLinked') : t('profile.googleAccountUnlinked')}
                onPress={() => user?.isGoogleLinked ? null : setIsGoogleLinkModalVisible(true)}
              />
            </View>
          </View>
        )}

        {/* Support Section */}
        <View className="mb-6">
          <View className="flex-row items-center gap-x-2.5 mb-3 px-1">
            <HelpCircle size={16} color="#F15C22" />
            <Text className="text-sm font-bold text-text-main">
              {t('profile.supportSection')}
            </Text>
          </View>

          <View className="bg-white rounded-3xl p-4 border border-gray-100 shadow-sm">
            <SettingRow
              icon={<MessageSquare size={20} color="#F59E0B" />}
              iconBgColor="bg-amber-50"
              title={t('profile.feedback')}
              subtitle={t('profile.feedbackSub')}
              onPress={() => router.push('/feedback' as any)}
            />
            <View className="h-px bg-gray-100 my-1" />

            <SettingRow
              icon={<Heart size={20} color="#EC4899" />}
              iconBgColor="bg-pink-50"
              title={t('profile.about')}
              subtitle={t('profile.aboutSub')}
              onPress={() => router.push('/about' as any)}
            />
          </View>
        </View>

        {/* Authenticated: Logout button | Guest: Login button already shown above */}
        {isAuthenticated && (
          <TouchableOpacity
            activeOpacity={0.8}
            onPress={handleLogout}
            disabled={isLoggingOut}
            className="h-14 w-full flex-row items-center justify-center gap-x-2.5 rounded-2xl bg-red-50 border border-red-200/70 shadow-sm"
          >
            <LogOut size={18} color="#EF4444" />
            <Text className="text-base font-bold text-red-500">
              {isLoggingOut ? '...' : t('profile.logoutButton')}
            </Text>
          </TouchableOpacity>
        )}
      </ScrollView>

      {/* Logout Confirmation Modal */}
      <Modal
        visible={isLogoutModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setIsLogoutModalVisible(false)}
      >
        <View className="flex-1 items-center justify-center bg-black/50 px-6">
          <View className="w-full max-w-sm bg-white rounded-3xl p-6 shadow-2xl items-center">
            <View className="h-16 w-16 rounded-full bg-red-50 border border-red-100 items-center justify-center mb-4">
              <LogOut size={26} color="#EF4444" />
            </View>

            <Text className="text-lg font-bold text-text-main text-center mb-2">
              {t('profile.logoutConfirmTitle')}
            </Text>

            <Text className="text-sm text-text-muted text-center font-sans mb-6">
              {t('profile.logoutConfirmMessage')}
            </Text>

            <View className="w-full flex-row gap-3">
              <TouchableOpacity
                activeOpacity={0.7}
                onPress={() => setIsLogoutModalVisible(false)}
                className="flex-1 h-12 rounded-2xl bg-gray-100 items-center justify-center"
              >
                <Text className="text-sm font-semibold text-text-main">
                  {t('common.cancel')}
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                activeOpacity={0.8}
                onPress={handleConfirmLogout}
                disabled={isLoggingOut}
                className="flex-1 h-12 rounded-2xl bg-red-500 items-center justify-center shadow-sm"
              >
                {isLoggingOut ? (
                  <ActivityIndicator color="#FFFFFF" size="small" />
                ) : (
                  <Text className="text-sm font-bold text-white">
                    {t('profile.logoutButton')}
                  </Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Login Modal for Guest */}
      <LoginRequiredModal
        visible={showLoginModal}
        onClose={() => setShowLoginModal(false)}
        redirect="/tabs/profile"
        title={t('tabs.guestModeTitle')}
        message={t('tabs.guestModeMessage')}
      />

      {/* Add Wallet / Source Modal */}
      <Modal
        visible={isAddWalletModalVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setIsAddWalletModalVisible(false)}
      >
        <View className="flex-1 bg-black/50 justify-end">
          <View className="bg-white rounded-t-3xl px-6 pt-4 pb-10 shadow-2xl">
            <View className="mb-5 items-center">
              <View className="h-1 w-12 rounded-full bg-gray-200" />
            </View>
            <Text className="text-lg font-extrabold text-text-main text-center mb-5">
              {t('profile.modalAddSourceTitle')}
            </Text>

            <Text className="text-xs font-bold text-text-muted mb-2 px-1">{t('profile.sourceTypeLabel')}</Text>
            <View className="flex-row gap-2 mb-4">
              {(['bank', 'wallet', 'cash'] as const).map((type) => (
                <TouchableOpacity
                  key={type}
                  activeOpacity={0.7}
                  onPress={() => setNewWalletType(type)}
                  className={`flex-1 flex-row items-center justify-center gap-x-1.5 py-3 rounded-2xl border ${
                    newWalletType === type ? 'bg-orange-50 border-brand' : 'bg-gray-50 border-gray-200'
                  }`}
                >
                  {WALLET_TYPE_ICON[type]}
                  <Text className={`text-xs font-bold ${newWalletType === type ? 'text-brand' : 'text-text-muted'}`}>
                    {t(type === 'bank' ? 'profile.typeBank' : type === 'wallet' ? 'profile.typeWallet' : 'profile.typeCash')}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            <Input
              label={t('profile.sourceNameLabel')}
              placeholder={t('profile.sourceNamePlaceholder')}
              value={newWalletName}
              onChangeText={setNewWalletName}
              className="mb-4"
            />
            <Input
              label={t('profile.initialBalanceLabel')}
              placeholder={t('profile.initialBalancePlaceholder')}
              keyboardType="numeric"
              value={newWalletBalance}
              onChangeText={setNewWalletBalance}
              className="mb-6"
            />

            <Button title={t('profile.confirmAddSource')} onPress={handleCreateWallet} variant="primary" />
          </View>
        </View>
      </Modal>

      {/* Reminder Time Modal */}
      <Modal
        visible={isReminderModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setIsReminderModalVisible(false)}
      >
        <View className="flex-1 bg-black/50 items-center justify-center px-6">
          <View className="w-full max-w-sm bg-white rounded-3xl p-6 shadow-2xl">
            <Text className="text-lg font-bold text-text-main text-center mb-1.5">
              {t('profile.reminderModalTitle')}
            </Text>
            <Text className="text-xs text-text-muted text-center font-sans mb-5">
              {t('profile.reminderModalDesc')}
            </Text>
            {REMINDER_TIMES.map((time) => (
              <TouchableOpacity
                key={time}
                activeOpacity={0.7}
                onPress={() => handleSelectReminderTime(time)}
                className={`flex-row items-center justify-between py-3.5 border-b border-gray-50 ${
                  reminderTime === time ? 'bg-orange-50/50 rounded-xl px-3' : 'px-3'
                }`}
              >
                <Text className={`text-sm font-bold ${reminderTime === time ? 'text-brand' : 'text-text-main'}`}>
                  {time}
                </Text>
                {reminderTime === time && <Check size={18} color="#F15C22" strokeWidth={2.5} />}
              </TouchableOpacity>
            ))}
          </View>
        </View>
      </Modal>

      {/* Currency Modal */}
      <Modal
        visible={isCurrencyModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setIsCurrencyModalVisible(false)}
      >
        <View className="flex-1 bg-black/50 items-center justify-center px-6">
          <View className="w-full max-w-sm bg-white rounded-3xl p-6 shadow-2xl">
            <Text className="text-lg font-bold text-text-main text-center mb-5">
              {t('profile.currencyModalTitle')}
            </Text>
            {CURRENCIES.map((curr) => (
              <TouchableOpacity
                key={curr.code}
                activeOpacity={0.7}
                onPress={() => handleSelectCurrency(curr.code)}
                className={`flex-row items-center justify-between py-3.5 border-b border-gray-50 ${
                  currentCurrency === curr.code ? 'bg-orange-50/50 rounded-xl px-3' : 'px-3'
                }`}
              >
                <View className="flex-row items-center">
                  <Text className="text-2xl mr-3">{curr.flag}</Text>
                  <View>
                    <Text className="text-sm font-bold text-text-main">
                      {t(curr.name)} ({curr.code})
                    </Text>
                    <Text className="text-xs text-text-muted font-sans">
                      {curr.symbol} • {curr.locale}
                    </Text>
                  </View>
                </View>
                {currentCurrency === curr.code && <Check size={20} color="#F15C22" strokeWidth={2.5} />}
              </TouchableOpacity>
            ))}
          </View>
        </View>
      </Modal>

      {/* Language Modal */}
      <Modal
        visible={isLanguageModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setIsLanguageModalVisible(false)}
      >
        <View className="flex-1 bg-black/50 items-center justify-center px-6">
          <View className="w-full max-w-sm bg-white rounded-3xl p-6 shadow-2xl">
            <Text className="text-lg font-bold text-text-main text-center mb-5">
              {t('profile.language')}
            </Text>
            {(['vi', 'en'] as const).map((lang) => (
              <TouchableOpacity
                key={lang}
                activeOpacity={0.7}
                onPress={() => handleSelectLanguage(lang)}
                className={`flex-row items-center justify-between py-3.5 border-b border-gray-50 ${
                  i18n.language === lang ? 'bg-orange-50/50 rounded-xl px-3' : 'px-3'
                }`}
              >
                <Text className={`text-sm font-bold ${i18n.language === lang ? 'text-brand' : 'text-text-main'}`}>
                  {lang === 'vi' ? t('profile.languageVi') : t('profile.languageEn')}
                </Text>
                {i18n.language === lang && <Check size={20} color="#F15C22" strokeWidth={2.5} />}
              </TouchableOpacity>
            ))}
          </View>
        </View>
      </Modal>

      {/* Google Link Modal */}
      <Modal
        visible={isGoogleLinkModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setIsGoogleLinkModalVisible(false)}
      >
        <View className="flex-1 bg-black/50 items-center justify-center px-6">
          <View className="w-full max-w-sm bg-white rounded-3xl p-6 shadow-2xl items-center">
            <Text className="text-lg font-bold text-text-main text-center mb-2">
              {t('profile.googleLinkModalTitle')}
            </Text>
            <Text className="text-sm text-text-muted text-center font-sans mb-6">
              {t('profile.googleLinkModalDesc', { email: user?.email || t('profile.emailNotSet') })}
            </Text>
            <View className="w-full gap-y-3">
              <Button
                title={t('profile.googleLinkConfirm')}
                onPress={handleConfirmLinkGoogle}
                isLoading={isUpdatingGoogleLink}
                variant="primary"
              />
              <Button
                title={t('common.cancel')}
                onPress={() => setIsGoogleLinkModalVisible(false)}
                variant="outline"
              />
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}