import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Modal,
  RefreshControl,
  ScrollView,
  Text,
  TouchableOpacity,
  View,
  Dimensions,
} from 'react-native';
import Svg, { Path, Circle, Text as SvgText, Rect } from 'react-native-svg';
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
import { getInstalledBankingApps, isAvailable as isBankingAppsDetectorAvailable, type BankingAppInfo } from '@/plugins/expo-banking-apps-detector/src/BankingAppsDetector';
import * as Linking from 'expo-linking';

const MIU_MIU_IMAGE = require('@/assets/images/miu-miu.png');

const CURRENCIES = [
  { code: 'VND', name: 'profile.currencyVnd', symbol: '₫', flag: '🇻🇳', locale: 'vi-VN' },
  { code: 'USD', name: 'profile.currencyUsd', symbol: '$', flag: '🇺🇸', locale: 'en-US' },
  { code: 'EUR', name: 'profile.currencyEur', symbol: '€', flag: '🇪🇺', locale: 'de-DE' },
  { code: 'JPY', name: 'profile.currencyJpy', symbol: '¥', flag: '🇯🇵', locale: 'ja-JP' },
  { code: 'KRW', name: 'profile.currencyKrw', symbol: '₩', flag: '🇰🇷', locale: 'ko-KR' },
  { code: 'CNY', name: 'profile.currencyCny', symbol: '¥', flag: '🇨🇳', locale: 'zh-CN' },
] as const;

const WALLET_TYPE_ICON = {
  bank: <CreditCard size={18} color="#F15C22" />,
  wallet: <Wallet size={18} color="#F15C22" />,
  cash: <Text className="text-base">💵</Text>,
  payment_account: <CreditCard size={18} color="#F15C22" />,
} as const;


const PRESET_COLORS = [
  '#F15C22', '#FF4081', '#00BCD4', '#9C27B0', '#00E676',
  '#FFD600', '#FF6D00', '#E91E63', '#3F51B5', '#009688',
  '#4CAF50', '#8BC34A', '#CDDC39', '#FFC107', '#FF9800',
] as const;

const PRESET_ICONS = [
  '💵', '🏦', '💳', '💰', '🪙', '💎', '🎒', '🛒', '🏠', '🚗',
  '✈️', '🍔', '☕', '🎮', '📚', '💊', '🐾', '🌸', '⭐', '🎁',
] as const;

// vnlogos - Vietnamese bank/e-wallet icons (SVG components)
// Using inline SVG components with proper paths for better rendering
const VNLOGOS = {
  momo: (
    <Svg width="32" height="32" viewBox="0 0 32 32" fill="none">
      <Circle cx="16" cy="16" r="16" fill="#6B46C1"/>
      <Path d="M16 8C11.5817 8 8 11.5817 8 16C8 20.4183 11.5817 24 16 24C20.4183 24 24 20.4183 24 16C24 11.5817 20.4183 8 16 8Z" fill="white"/>
      <Path d="M16 11C13.2386 11 11 13.2386 11 16C11 18.7614 13.2386 21 16 21C18.7614 21 21 18.7614 21 16C21 13.2386 18.7614 11 16 11Z" fill="#6B46C1"/>
      <Circle cx="16" cy="16" r="3" fill="white"/>
    </Svg>
  ),
  zalopay: (
    <Svg width="32" height="32" viewBox="0 0 32 32" fill="none">
      <Rect width="32" height="32" rx="8" fill="#0068FF"/>
      <Path d="M10 16L14 20L22 12" stroke="white" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"/>
    </Svg>
  ),
  vnpay: (
    <Svg width="32" height="32" viewBox="0 0 32 32" fill="none">
      <Circle cx="16" cy="16" r="16" fill="#E53E3E"/>
      <SvgText x={16} y={22} fontFamily="system-ui" fontSize={14} fontWeight="bold" fill="white" textAnchor="middle">VN</SvgText>
    </Svg>
  ),
  tpbank: (
    <Svg width="32" height="32" viewBox="0 0 32 32" fill="none">
      <Circle cx="16" cy="16" r="16" fill="#0033A0"/>
      <SvgText x={16} y={22} fontFamily="system-ui" fontSize={9} fontWeight="bold" fill="white" textAnchor="middle">TPB</SvgText>
    </Svg>
  ),
  vietcombank: (
    <Svg width="32" height="32" viewBox="0 0 32 32" fill="none">
      <Circle cx="16" cy="16" r="16" fill="#C41E3A"/>
      <SvgText x={16} y={22} fontFamily="system-ui" fontSize={9} fontWeight="bold" fill="white" textAnchor="middle">VCB</SvgText>
    </Svg>
  ),
  techcombank: (
    <Svg width="32" height="32" viewBox="0 0 32 32" fill="none">
      <Circle cx="16" cy="16" r="16" fill="#0056A3"/>
      <SvgText x={16} y={22} fontFamily="system-ui" fontSize={8} fontWeight="bold" fill="white" textAnchor="middle">TCB</SvgText>
    </Svg>
  ),
  bidv: (
    <Svg width="32" height="32" viewBox="0 0 32 32" fill="none">
      <Circle cx="16" cy="16" r="16" fill="#003087"/>
      <SvgText x={16} y={22} fontFamily="system-ui" fontSize={10} fontWeight="bold" fill="white" textAnchor="middle">BIDV</SvgText>
    </Svg>
  ),
  mbbank: (
    <Svg width="32" height="32" viewBox="0 0 32 32" fill="none">
      <Circle cx="16" cy="16" r="16" fill="#D52B1E"/>
      <SvgText x={16} y={22} fontFamily="system-ui" fontSize={9} fontWeight="bold" fill="white" textAnchor="middle">MB</SvgText>
    </Svg>
  ),
  viettelpay: (
    <Svg width="32" height="32" viewBox="0 0 32 32" fill="none">
      <Circle cx="16" cy="16" r="16" fill="#E60012"/>
      <SvgText x={16} y={22} fontFamily="system-ui" fontSize={8} fontWeight="bold" fill="white" textAnchor="middle">VTP</SvgText>
    </Svg>
  ),
  shb: (
    <Svg width="32" height="32" viewBox="0 0 32 32" fill="none">
      <Circle cx="16" cy="16" r="16" fill="#006DBA"/>
      <SvgText x={16} y={22} fontFamily="system-ui" fontSize={10} fontWeight="bold" fill="white" textAnchor="middle">SHB</SvgText>
    </Svg>
  ),
  acb: (
    <Svg width="32" height="32" viewBox="0 0 32 32" fill="none">
      <Circle cx="16" cy="16" r="16" fill="#E81E25"/>
      <SvgText x={16} y={22} fontFamily="system-ui" fontSize={10} fontWeight="bold" fill="white" textAnchor="middle">ACB</SvgText>
    </Svg>
  ),
  vpbank: (
    <Svg width="32" height="32" viewBox="0 0 32 32" fill="none">
      <Circle cx="16" cy="16" r="16" fill="#00A651"/>
      <SvgText x={16} y={22} fontFamily="system-ui" fontSize={8} fontWeight="bold" fill="white" textAnchor="middle">VPB</SvgText>
    </Svg>
  ),
  sacombank: (
    <Svg width="32" height="32" viewBox="0 0 32 32" fill="none">
      <Circle cx="16" cy="16" r="16" fill="#004B87"/>
      <SvgText x={16} y={22} fontFamily="system-ui" fontSize={7} fontWeight="bold" fill="white" textAnchor="middle">SCBK</SvgText>
    </Svg>
  ),
  hdbank: (
    <Svg width="32" height="32" viewBox="0 0 32 32" fill="none">
      <Circle cx="16" cy="16" r="16" fill="#FF6B00"/>
      <SvgText x={16} y={22} fontFamily="system-ui" fontSize={8} fontWeight="bold" fill="white" textAnchor="middle">HDB</SvgText>
    </Svg>
  ),
  agribank: (
    <Svg width="32" height="32" viewBox="0 0 32 32" fill="none">
      <Circle cx="16" cy="16" r="16" fill="#007A33"/>
      <SvgText x={16} y={22} fontFamily="system-ui" fontSize={7} fontWeight="bold" fill="white" textAnchor="middle">AGRI</SvgText>
    </Svg>
  ),
  scb: (
    <Svg width="32" height="32" viewBox="0 0 32 32" fill="none">
      <Circle cx="16" cy="16" r="16" fill="#003399"/>
      <SvgText x={16} y={22} fontFamily="system-ui" fontSize={10} fontWeight="bold" fill="white" textAnchor="middle">SCB</SvgText>
    </Svg>
  ),
  sea_bank: (
    <Svg width="32" height="32" viewBox="0 0 32 32" fill="none">
      <Circle cx="16" cy="16" r="16" fill="#007BFF"/>
      <SvgText x={16} y={22} fontFamily="system-ui" fontSize={7} fontWeight="bold" fill="white" textAnchor="middle">Sea</SvgText>
    </Svg>
  ),
  cimo: (
    <Svg width="32" height="32" viewBox="0 0 32 32" fill="none">
      <Circle cx="16" cy="16" r="16" fill="#FF6600"/>
      <SvgText x={16} y={22} fontFamily="system-ui" fontSize={8} fontWeight="bold" fill="white" textAnchor="middle">CIMB</SvgText>
    </Svg>
  ),
  origo: (
    <Svg width="32" height="32" viewBox="0 0 32 32" fill="none">
      <Circle cx="16" cy="16" r="16" fill="#00B8D4"/>
      <SvgText x={16} y={22} fontFamily="system-ui" fontSize={9} fontWeight="bold" fill="white" textAnchor="middle">ORG</SvgText>
    </Svg>
  ),
} as const;

// VNLOGOS icons for fallback when native module doesn't provide icons
// This will be used as fallback icons for detected apps
const VNLOGOS_FALLBACK: Record<string, React.ReactNode> = {
  momo: VNLOGOS.momo,
  zalopay: VNLOGOS.zalopay,
  vnpay: VNLOGOS.vnpay,
  tpbank: VNLOGOS.tpbank,
  vietcombank: VNLOGOS.vietcombank,
  techcombank: VNLOGOS.techcombank,
  bidv: VNLOGOS.bidv,
  mbbank: VNLOGOS.mbbank,
  viettelpay: VNLOGOS.viettelpay,
  shb: VNLOGOS.shb,
  acb: VNLOGOS.acb,
  vpbank: VNLOGOS.vpbank,
  sacombank: VNLOGOS.sacombank,
  hdbank: VNLOGOS.hdbank,
  agribank: VNLOGOS.agribank,
  scb: VNLOGOS.scb,
  sea_bank: VNLOGOS.sea_bank,
  cimb: VNLOGOS.cimo,
  origo: VNLOGOS.origo,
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
    currentCurrency,
    setCurrentCurrency,
  } = useSettingsStore();
  const [isLoggingOut, setIsLoggingOut] = useState(false);

  const [isLogoutModalVisible, setIsLogoutModalVisible] = useState(false);
  const [showLoginModal, setShowLoginModal] = useState(false);

  const [isAddWalletModalVisible, setIsAddWalletModalVisible] = useState(false);
  const [newWalletName, setNewWalletName] = useState('');
  const [newWalletBalance, setNewWalletBalance] = useState('');
  const [newWalletType, setNewWalletType] = useState<'bank' | 'wallet' | 'cash' | 'payment_account'>('bank');

  // Add Source Modal 2-Tab state
  const [addSourceTab, setAddSourceTab] = useState<'installed' | 'manual'>('installed');
  const [syncApp, setSyncApp] = useState<string | null>(null);
  const [selectedColor, setSelectedColor] = useState<string>('#F15C22');
  const [selectedIcon, setSelectedIcon] = useState<string>('💵');
  const [isDefaultSource, setIsDefaultSource] = useState(false);
  const [installedBankApps, setInstalledBankApps] = useState<BankingAppInfo[]>([]);
  const [isLoadingBankApps, setIsLoadingBankApps] = useState(false);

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
        return;
      }
      await setPushNotificationEnabled(true);
      return;
    }
    await setPushNotificationEnabled(false);
  };

  const handleToggleBiometric = async (value: boolean) => {
    if (value) {
      const res = await LocalAuthentication.authenticateAsync({
        promptMessage: t('profile.biometricPrompt'),
        fallbackLabel: t('common.cancel'),
      });
      if (!res.success) return;
      await setFaceIdEnabled(true);
      return;
    }
    await setFaceIdEnabled(false);
  };

  const handleSelectCurrency = async (code: string) => {
    await setCurrentCurrency(code);
    setIsCurrencyModalVisible(false);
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
    } catch {
      // silently fail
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
      return;
    }
    const balanceNum = parseFloat(newWalletBalance.replace(/[^0-9]/g, '')) || 0;
    const newSource: WalletItem = {
      id: Date.now().toString(),
      name: newWalletName.trim(),
      type: newWalletType,
      balance: balanceNum,
      color: selectedColor,
      icon: selectedIcon,
      isDefault: isDefaultSource,
      linkedAppPackage: syncApp || undefined,
    };
    await addWallet(newSource);
    setNewWalletName('');
    setNewWalletBalance('');
    setNewWalletType('bank');
    setAddSourceTab('installed');
    setSyncApp(null);
    setSelectedColor('#F15C22');
    setSelectedIcon('💵');
    setIsDefaultSource(false);
    setIsAddWalletModalVisible(false);
  };

  const handleSelectInstalledApp = (app: BankingAppInfo) => {
    setNewWalletName(app.name);
    setNewWalletType('bank');
    setSyncApp(app.packageName);
    setSelectedColor('#F15C22');
    setSelectedIcon(app.key);
    setAddSourceTab('manual');
  };

  const probeInstalledBankingApps = React.useCallback(async (): Promise<BankingAppInfo[]> => {
    const knownApps: { scheme: string; name: string; key: string }[] = [
      { scheme: 'momo', name: 'MoMo', key: 'momo' },
      { scheme: 'zalopay', name: 'ZaloPay', key: 'zalopay' },
      { scheme: 'vnpay', name: 'VNPay', key: 'vnpay' },
      { scheme: 'tpbank', name: 'TPBank', key: 'tpbank' },
      { scheme: 'vietcombank', name: 'Vietcombank', key: 'vietcombank' },
      { scheme: 'techcombank', name: 'Techcombank', key: 'techcombank' },
      { scheme: 'bidv', name: 'BIDV', key: 'bidv' },
      { scheme: 'mbbank', name: 'MBBank', key: 'mbbank' },
      { scheme: 'viettelpay', name: 'ViettelPay', key: 'viettelpay' },
      { scheme: 'shb', name: 'SHB', key: 'shb' },
      { scheme: 'acb', name: 'ACB', key: 'acb' },
      { scheme: 'vpbank', name: 'VPBank', key: 'vpbank' },
      { scheme: 'sacombank', name: 'Sacombank', key: 'sacombank' },
      { scheme: 'hdbank', name: 'HDBank', key: 'hdbank' },
      { scheme: 'agribank', name: 'Agribank', key: 'agribank' },
      { scheme: 'scb', name: 'SCB', key: 'scb' },
      { scheme: 'seabank', name: 'SeaBank', key: 'sea_bank' },
      { scheme: 'cimb', name: 'CIMB', key: 'cimb' },
      { scheme: 'origo', name: 'Origo', key: 'origo' },
    ];

    const installed: BankingAppInfo[] = [];

    for (const app of knownApps) {
      try {
        const url = `${app.scheme}://`;
        const canOpen = await Linking.canOpenURL(url);
        if (canOpen) {
          installed.push({
            packageName: app.scheme,
            name: app.name,
            key: app.key,
          });
        }
      } catch {
        // Ignore errors for individual apps
      }
    }

    return installed;
  }, []);

  const loadInstalledBankApps = React.useCallback(async () => {
    setIsLoadingBankApps(true);
    try {
      let apps: BankingAppInfo[] = [];

      // Try native module first (for production builds)
      if (isBankingAppsDetectorAvailable()) {
        apps = await getInstalledBankingApps();
      }

      // Fallback: Probe canOpenURL for Expo Go / development
      if (apps.length === 0) {
        apps = await probeInstalledBankingApps();
      }

      setInstalledBankApps(apps);
    } catch (error) {
      console.error('[Profile] Failed to load installed banking apps:', error);
    } finally {
      setIsLoadingBankApps(false);
    }
  }, [probeInstalledBankingApps]);

  // Load installed banking apps when Add Source modal opens
  React.useEffect(() => {
    if (isAddWalletModalVisible) {
      const timer = setTimeout(() => {
        setAddSourceTab('installed');
        if (addSourceTab === 'installed') {
          loadInstalledBankApps();
        }
      }, 0);
      return () => clearTimeout(timer);
    }
  }, [isAddWalletModalVisible, addSourceTab, loadInstalledBankApps]);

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
                <View>
                  {wallets.map((wallet, index) => (
                    <TouchableOpacity
                      key={wallet.id}
                      activeOpacity={0.7}
                      className={`flex-row items-center p-3 ${index < wallets.length - 1 ? 'border-b border-gray-100' : ''}`}
                    >
                      <View className="h-12 w-12 rounded-xl bg-orange-100 items-center justify-center mr-3.5">
                        {WALLET_TYPE_ICON[wallet.type]}
                      </View>
                      <View className="flex-1 min-w-0">
                        <Text className="text-sm font-bold text-text-main" numberOfLines={1}>
                          {wallet.name}
                        </Text>
                        <Text className="text-xs text-text-muted font-sans mt-0.5">
                          {t(wallet.type === 'bank' ? 'profile.typeBank' : wallet.type === 'wallet' ? 'profile.typeWallet' : wallet.type === 'cash' ? 'profile.typeCash' : 'profile.typePaymentAccount')}
                        </Text>
                      </View>
                      {wallet.isDefault && (
                        <View className="mr-3">
                          <Text className="text-xs font-bold text-brand bg-brand/10 px-2 py-0.5 rounded-full">
                            {t('profile.mainBadge')}
                          </Text>
                        </View>
                      )}
                      <Text className="text-sm font-extrabold text-brand" numberOfLines={1}>
                        {formatBalance(wallet.balance)}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
              )}
            </View>
          </View>
        )}

        {/* Common Section - Financial Tools */}
        {isAuthenticated && (
          <View className="mb-6">
            <View className="flex-row items-center gap-x-2.5 mb-3 px-1">
              <View className="h-6 w-6 items-center justify-center rounded-md bg-blue-100">
                <Plus size={14} color="#3B82F6" />
              </View>
              <Text className="text-sm font-bold text-text-main">
                {t('profile.commonSection')}
              </Text>
            </View>

            <View className="bg-white rounded-3xl p-4 border border-gray-100 shadow-sm">
              <SettingRow
                icon={<Clock size={20} color="#0EA5E9" />}
                iconBgColor="bg-sky-50"
                title={t('profile.recurringTransactionsTitle')}
                subtitle={t('profile.recurringTransactionsSub')}
                onPress={() => router.push('/recurring-transactions' as any)}
              />
              <View className="h-px bg-gray-100 my-1" />

              <SettingRow
                icon={<CreditCard size={20} color="#9C27B0" />}
                iconBgColor="bg-purple-50"
                title={t('profile.categoriesTitle')}
                subtitle={t('profile.categoriesSub')}
                onPress={() => router.push('/categories' as any)}
              />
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
            className="h-14 w-full flex-row items-center justify-center gap-x-2.5 rounded-2xl bg-red-50 border border-red-200/70 shadow-sm mb-16"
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

      {/* Add Source Modal - 2 Tabs */}
      <Modal
        visible={isAddWalletModalVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setIsAddWalletModalVisible(false)}
      >
        <TouchableOpacity onPress={() => setIsAddWalletModalVisible(false)} className="flex-1">
          <View className="flex-1 bg-black/50 justify-end">
          <View className="bg-white rounded-t-3xl px-6 pt-4 pb-10 shadow-2xl" style={{ maxHeight: Dimensions.get('window').height * 0.75 }}>
            <View className="mb-5 items-center">
              <View className="h-1 w-12 rounded-full bg-gray-200" />
            </View>
            <Text className="text-lg font-extrabold text-text-main text-center mb-5">
              {t('profile.modalAddSourceTitle')}
            </Text>

            {/* Tab Bar */}
            <View className="flex-row mb-4">
              {(['installed', 'manual'] as const).map((tab) => (
                <TouchableOpacity
                  key={tab}
                  activeOpacity={0.7}
                  onPress={() => setAddSourceTab(tab)}
                  className={`flex-1 py-2.5 items-center border-b-2 ${
                    addSourceTab === tab ? 'border-brand text-brand' : 'border-transparent text-text-muted'
                  }`}
                >
                  <Text className="text-sm font-bold">{t(tab === 'installed' ? 'profile.addSourceModalTab1' : 'profile.addSourceModalTab2')}</Text>
                </TouchableOpacity>
              ))}
            </View>

            {/* Tab 1: Installed Apps */}
            {addSourceTab === 'installed' && (
              <View>
                <Text className="text-xs font-bold text-text-muted mb-2 px-1">{t('profile.installedAppsLabel')}</Text>
                {isLoadingBankApps ? (
                  <View className="items-center justify-center py-8">
                    <ActivityIndicator color="#F15C22" size="large" />
                    <Text className="text-xs text-text-muted mt-2">{t('profile.loadingInstalledApps')}</Text>
                  </View>
                ) : installedBankApps.length > 0 ? (
                  <View className="flex-row flex-wrap gap-2.5 mb-4">
                    {installedBankApps.map((app) => (
                      <TouchableOpacity
                        key={app.packageName}
                        activeOpacity={0.7}
                        onPress={() => handleSelectInstalledApp(app)}
                        className="flex-1 basis-1/3 items-center"
                      >
                        <View className="h-16 w-16 rounded-xl bg-gray-50 items-center justify-center mb-2">
                          {app.iconBase64 ? (
                            <Image source={{ uri: `data:image/png;base64,${app.iconBase64}` }} style={{ width: 48, height: 48 }} resizeMode="contain" />
                          ) : VNLOGOS_FALLBACK[app.key] || (
                            <View className="h-12 w-12 rounded-xl bg-gray-200 items-center justify-center">
                              <Text className="text-xl">🏦</Text>
                            </View>
                          )}
                        </View>
                        <Text className="text-xs font-bold text-text-main text-center">{app.name}</Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                ) : (
                  <View className="items-center justify-center py-8">
                    <Text className="text-sm text-text-muted text-center mb-2">
                      {t('profile.noInstalledBankingAppsFound')}
                    </Text>
                    <Text className="text-xs text-text-muted text-center px-4">
                      {t('profile.installedAppsNote')}
                    </Text>
                  </View>
                )}
              </View>
            )}

            {/* Tab 2: Manual */}
            {addSourceTab === 'manual' && (
              <View>
                <Text className="text-xs font-bold text-text-muted mb-2 px-1">{t('profile.sourceTypeLabel')}</Text>
                <View className="flex-row gap-2 mb-4">
                  {(['cash', 'payment_account'] as const).map((type) => (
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
                        {t(type === 'cash' ? 'profile.sourceTypeCash' : 'profile.sourceTypePaymentAccount')}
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
                  className="mb-4"
                />

                {/* Sync App Display */}
                <View className="mb-4">
                  <Text className="text-xs font-bold text-text-muted mb-2">{t('profile.syncAppLabel')}</Text>
                  <View className="flex-row items-center justify-between h-12 px-4 border border-gray-200 rounded-2xl bg-white">
                    <Text className={syncApp ? 'text-sm font-bold text-text-main' : 'text-sm text-text-muted'}>
                      {syncApp || t('profile.syncAppNone')}
                    </Text>
                    {syncApp && (
                      <TouchableOpacity
                        activeOpacity={0.7}
                        onPress={() => setSyncApp(null)}
                        className="text-xs text-brand"
                      >
                        {t('common.cancel')}
                      </TouchableOpacity>
                    )}
                  </View>
                </View>

                {/* Color Picker */}
                <View className="mb-4">
                  <Text className="text-xs font-bold text-text-muted mb-2">{t('profile.colorLabel')}</Text>
                  <View className="flex-row flex-wrap gap-2">
                    {PRESET_COLORS.map((color) => (
                      <TouchableOpacity
                        key={color}
                        activeOpacity={0.7}
                        onPress={() => setSelectedColor(color)}
                        className={`h-10 w-10 rounded-xl border-2 ${selectedColor === color ? 'border-brand' : 'border-transparent'}`}
                        style={{ backgroundColor: color }}
                      />
                    ))}
                  </View>
                </View>

                {/* Icon Picker */}
                <View className="mb-4">
                  <Text className="text-xs font-bold text-text-muted mb-2">{t('profile.iconLabel')}</Text>
                  <View className="flex-row flex-wrap gap-2">
                    {PRESET_ICONS.map((icon) => (
                      <TouchableOpacity
                        key={icon}
                        activeOpacity={0.7}
                        onPress={() => setSelectedIcon(icon)}
                        className={`h-10 w-10 rounded-xl border-2 items-center justify-center ${selectedIcon === icon ? 'border-brand bg-brand/10' : 'border-gray-200'}`}
                      >
                        <Text className="text-xl">{icon}</Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                </View>

                {/* Default Toggle */}
                <View className="flex-row items-center justify-between mb-6">
                  <Text className="text-sm font-bold text-text-main">{t('profile.setAsDefault')}</Text>
                  <AnimatedSwitch
                    value={isDefaultSource}
                    onValueChange={setIsDefaultSource}
                    trackColor={{ false: '#E5E7EB', true: '#F15C22' }}
                    thumbColor="#FFFFFF"
                  />
                </View>

                <Button title={t('profile.confirmAddSource')} onPress={handleCreateWallet} variant="primary" />
              </View>
            )}
          </View>
        </View>
        </TouchableOpacity>
      </Modal>

      {/* Currency Modal */}
      <Modal
        visible={isCurrencyModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setIsCurrencyModalVisible(false)}
      >
        <TouchableOpacity onPress={() => setIsCurrencyModalVisible(false)} className="flex-1">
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
        </TouchableOpacity>
      </Modal>

      {/* Language Modal */}
      <Modal
        visible={isLanguageModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setIsLanguageModalVisible(false)}
      >
        <TouchableOpacity onPress={() => setIsLanguageModalVisible(false)} className="flex-1">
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
        </TouchableOpacity>
      </Modal>

      {/* Google Link Modal - only render when not linked */}
      {!user?.isGoogleLinked && (
        <Modal
          visible={isGoogleLinkModalVisible}
          transparent
          animationType="fade"
          onRequestClose={() => setIsGoogleLinkModalVisible(false)}
        >
          <TouchableOpacity onPress={() => setIsGoogleLinkModalVisible(false)} className="flex-1">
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
          </TouchableOpacity>
        </Modal>
      )}
    </SafeAreaView>
  );
}