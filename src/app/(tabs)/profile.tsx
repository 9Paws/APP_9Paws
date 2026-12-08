import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Modal,
  Pressable,
  RefreshControl,
  ScrollView,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Image } from 'expo-image';
import { SafeAreaView } from 'react-native-safe-area-context';
import { SvgXml } from 'react-native-svg';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import * as LocalAuthentication from 'expo-local-authentication';
import {
  Banknote,
  BellRing,
  Check,
  ChevronRight,
  Clock,
  CloudUpload,
  CreditCard,
  Download,
  FileUp,
  Fingerprint,
  Globe,
  GripVertical,
  Heart,
  HelpCircle,
  Landmark,
  Layers,
  LogOut,
  MessageSquare,
  Plus,
  RefreshCw,
  Trash2,
  Wallet,
} from 'lucide-react-native';

import { useAuthStore } from '@/stores/auth.store';
import { useToastStore } from '@/stores/toast.store';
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
import { GradientIconBadge } from '@/components/ui/CategoryIcon';
import { DraggableSortableList } from '@/components/ui/DraggableSortableList';
import { Dropdown, type DropdownOption } from '@/components/ui/Dropdown';
import {
  AutoBackupModal,
  CloudBackupModal,
  ExportJsonModal,
  ImportJsonModal,
} from '@/components/profile/BackupModals';
import { VN_LOGO_SVGS } from '@/constants/vnlogos';
import {
  findBankingAppByKey,
  getAllBankingAppsSorted,
  getInstalledBankingApps,
  type BankingAppInfo,
} from '@/plugins/expo-banking-apps-detector/src/BankingAppsDetector';

const CURRENCY_FORMATTERS = new Map<string, Intl.NumberFormat>();
function getCurrencyFormatter(locale: string): Intl.NumberFormat {
  let fmt = CURRENCY_FORMATTERS.get(locale);
  if (!fmt) {
    fmt = new Intl.NumberFormat(locale);
    CURRENCY_FORMATTERS.set(locale, fmt);
  }
  return fmt;
}

const MIU_MIU_IMAGE = require('@/assets/images/miu-miu.webp');

const CURRENCIES = [
  { code: 'VND', name: 'profile.currencyVnd', symbol: '₫', flag: '🇻🇳', locale: 'vi-VN' },
  { code: 'USD', name: 'profile.currencyUsd', symbol: '$', flag: '🇺🇸', locale: 'en-US' },
  { code: 'EUR', name: 'profile.currencyEur', symbol: '€', flag: '🇪🇺', locale: 'de-DE' },
  { code: 'JPY', name: 'profile.currencyJpy', symbol: '¥', flag: '🇯🇵', locale: 'ja-JP' },
  { code: 'KRW', name: 'profile.currencyKrw', symbol: '₩', flag: '🇰🇷', locale: 'ko-KR' },
  { code: 'CNY', name: 'profile.currencyCny', symbol: '¥', flag: '🇨🇳', locale: 'zh-CN' },
] as const;

interface PaymentSourceIconProps {
  type: WalletItem['type'];
  iconKey?: string;
  iconBase64?: string;
  brandColor?: string;
  size?: number;
}

const PaymentSourceIcon = React.memo(function PaymentSourceIcon({
  type,
  iconKey,
  iconBase64,
  brandColor,
  size = 44,
}: PaymentSourceIconProps) {
  const radius = Math.round(size * 0.28);

  if (type === 'cash' || iconKey === 'cash') {
    return (
      <View
        style={{ width: size, height: size, borderRadius: radius, backgroundColor: '#ECFDF5' }}
        className="items-center justify-center border border-emerald-200/70"
      >
        <Banknote size={Math.round(size * 0.5)} color="#059669" strokeWidth={2} />
      </View>
    );
  }

  if (iconBase64) {
    return (
      <View
        style={{
          width: size,
          height: size,
          borderRadius: radius,
          borderWidth: 1,
          borderColor: 'rgba(17, 24, 39, 0.08)',
          overflow: 'hidden',
          backgroundColor: '#FFFFFF',
        }}
      >
        <Image
          source={{ uri: `data:image/png;base64,${iconBase64}` }}
          style={{ width: '100%', height: '100%' }}
          contentFit="cover"
          cachePolicy="memory-disk"
        />
      </View>
    );
  }

  const catalogMatch = findBankingAppByKey(iconKey);
  const resolvedKey = catalogMatch?.key ?? iconKey ?? '';
  const vnLogoSvg = resolvedKey ? VN_LOGO_SVGS[resolvedKey] : undefined;

  if (vnLogoSvg) {
    const isSquareTile = catalogMatch?.category === 'wallet';
    const innerSize = isSquareTile ? size : Math.round(size * 0.82);

    return (
      <View
        style={{
          width: size,
          height: size,
          borderRadius: radius,
          backgroundColor: '#FFFFFF',
          borderWidth: isSquareTile ? 0 : 1,
          borderColor: '#E5E7EB',
          overflow: 'hidden',
        }}
        className="items-center justify-center"
      >
        <SvgXml xml={vnLogoSvg} width={innerSize} height={innerSize} />
      </View>
    );
  }

  const resolvedColor = brandColor || catalogMatch?.brandColor;
  const shortLabel = catalogMatch?.shortLabel;

  if (resolvedColor && shortLabel) {
    const fontSize = shortLabel.length >= 4 ? 10 : shortLabel.length === 3 ? 11 : 13;
    return (
      <View
        style={{ width: size, height: size, borderRadius: radius, backgroundColor: resolvedColor }}
        className="items-center justify-center"
      >
        <Text
          style={{ fontSize, color: '#FFFFFF', fontFamily: 'BeVietnamPro_700Bold' }}
          numberOfLines={1}
        >
          {shortLabel}
        </Text>
      </View>
    );
  }

  return (
    <View
      style={{ width: size, height: size, borderRadius: radius, backgroundColor: '#FFF0EA' }}
      className="items-center justify-center border border-orange-200/70"
    >
      {type === 'wallet' ? (
        <Wallet size={Math.round(size * 0.48)} color="#F15C22" strokeWidth={2} />
      ) : (
        <Landmark size={Math.round(size * 0.48)} color="#F15C22" strokeWidth={2} />
      )}
    </View>
  );
});

function maskAccountNumber(accountNumber?: string): string {
  if (!accountNumber) return '';
  const trimmed = accountNumber.trim();
  if (trimmed.length <= 4) return trimmed;
  return `•••• ${trimmed.slice(-4)}`;
}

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
  const { t, i18n: i18nInstance } = useTranslation();
  const isVietnamese = i18nInstance.language.startsWith('vi');
  const user = useAuthStore((s) => s.user);
  const logout = useAuthStore((s) => s.logout);
  const updateUser = useAuthStore((s) => s.updateUser);
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const showToast = useToastStore((state) => state.showToast);

  const [isProfileLoading, setIsProfileLoading] = useState(isAuthenticated);
  const [isRefreshing, setIsRefreshing] = useState(false);

  const isSettingsLoaded = useSettingsStore((s) => s.isLoaded);
  const loadSettings = useSettingsStore((s) => s.loadSettings);
  const wallets = useSettingsStore((s) => s.wallets);
  const addWallet = useSettingsStore((s) => s.addWallet);
  const updateWallet = useSettingsStore((s) => s.updateWallet);
  const deleteWallet = useSettingsStore((s) => s.deleteWallet);
  const reorderWallets = useSettingsStore((s) => s.reorderWallets);
  const faceIdEnabled = useSettingsStore((s) => s.faceIdEnabled);
  const isBiometricSupported = useSettingsStore((s) => s.isBiometricSupported);
  const setFaceIdEnabled = useSettingsStore((s) => s.setFaceIdEnabled);
  const pushNotificationEnabled = useSettingsStore((s) => s.pushNotificationEnabled);
  const setPushNotificationEnabled = useSettingsStore((s) => s.setPushNotificationEnabled);
  const currentCurrency = useSettingsStore((s) => s.currentCurrency);
  const setCurrentCurrency = useSettingsStore((s) => s.setCurrentCurrency);
  const hydrateFromServerSettings = useSettingsStore((s) => s.hydrateFromServerSettings);
  const autoBackupEnabled = useSettingsStore((s) => s.autoBackupEnabled);
  const autoBackupFrequency = useSettingsStore((s) => s.autoBackupFrequency);
  const [isLoggingOut, setIsLoggingOut] = useState(false);

  const [isLogoutModalVisible, setIsLogoutModalVisible] = useState(false);
  const [showLoginModal, setShowLoginModal] = useState(false);

  const [isAddWalletModalVisible, setIsAddWalletModalVisible] = useState(false);
  const [newWalletNickname, setNewWalletNickname] = useState('');
  const [newWalletBalance, setNewWalletBalance] = useState('');
  const [newWalletAccountNumber, setNewWalletAccountNumber] = useState('');
  const [selectedMoneySource, setSelectedMoneySource] = useState<'cash' | 'bank' | 'wallet' | null>(null);
  const [selectedBankApp, setSelectedBankApp] = useState<BankingAppInfo | null>(null);
  const [isDefaultSource, setIsDefaultSource] = useState(true);
  const [installedBankApps, setInstalledBankApps] = useState<BankingAppInfo[]>([]);
  const [isDetectingApps, setIsDetectingApps] = useState(false);

  const scrollViewRef = React.useRef<React.ComponentRef<typeof ScrollView>>(null);
  const { reset, openAddWallet } = useLocalSearchParams<{
    reset?: string;
    openAddWallet?: string;
  }>();
  const lastOpenAddWalletRef = React.useRef<string | undefined>(undefined);

  useEffect(() => {
    if (reset) {
      scrollViewRef.current?.scrollTo({ y: 0, animated: false });
    }
  }, [reset]);
  const [editingWallet, setEditingWallet] = useState<WalletItem | null>(null);
  const [walletPendingDelete, setWalletPendingDelete] = useState<WalletItem | null>(null);
  const [editWalletName, setEditWalletName] = useState('');
  const [editWalletAccountNumber, setEditWalletAccountNumber] = useState('');
  const [editWalletBalance, setEditWalletBalance] = useState('');
  const [editWalletIsDefault, setEditWalletIsDefault] = useState(false);

  const [isCurrencyModalVisible, setIsCurrencyModalVisible] = useState(false);
  const [isLanguageModalVisible, setIsLanguageModalVisible] = useState(false);
  const [isGoogleLinkModalVisible, setIsGoogleLinkModalVisible] = useState(false);
  const [isUpdatingGoogleLink, setIsUpdatingGoogleLink] = useState(false);
  const [isAutoBackupModalVisible, setIsAutoBackupModalVisible] = useState(false);
  const [isCloudBackupModalVisible, setIsCloudBackupModalVisible] = useState(false);
  const [isExportJsonModalVisible, setIsExportJsonModalVisible] = useState(false);
  const [isImportJsonModalVisible, setIsImportJsonModalVisible] = useState(false);

  const handleLoginPress = () => {
    setShowLoginModal(false);
    router.push('/(auth)/login?redirect=/(tabs)/profile' as any);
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

  const openModal = (setter: (v: boolean) => void) => {
    setIsCurrencyModalVisible(false);
    setIsLanguageModalVisible(false);
    setIsGoogleLinkModalVisible(false);
    setter(true);
  };

  const handleSelectCurrency = async (code: string) => {
    await setCurrentCurrency(code);
    setIsCurrencyModalVisible(false);
  };

  const handleSelectLanguage = async (lang: SupportedLanguage) => {
    await changeLanguage(lang);
    setIsLanguageModalVisible(false);
    if (isAuthenticated) {
      userService.updateSettings({ language: lang }).catch(() => {});
    }
  };

  const handleConfirmLinkGoogle = async () => {
    setIsUpdatingGoogleLink(true);
    try {
      const { idToken } = await googleAuthService.signIn();
      const res = await userService.linkGoogle({ idToken });
      updateUser({ isGoogleLinked: res.data.isGoogleLinked });
      setIsGoogleLinkModalVisible(false);
      showToast({ type: 'success', message: t('profile.googleLinkSuccess') });
    } catch {
      showToast({ type: 'error', message: t('profile.googleLinkFailed') });
    } finally {
      setIsUpdatingGoogleLink(false);
    }
  };

  const handleCreateWallet = async () => {
    if (!selectedMoneySource) {
      return;
    }
    const balanceNum = parseFloat(newWalletBalance.replace(/[^0-9]/g, '')) || 0;
    const isCash = selectedMoneySource === 'cash';
    const baseName = isCash
      ? t('profile.moneySourceCash')
      : selectedBankApp?.name || t('profile.moneySourceBank');
    const trimmedNickname = newWalletNickname.trim();
    const trimmedAccount = newWalletAccountNumber.trim();

    let displayName = trimmedNickname || baseName;
    if (!trimmedNickname) {
      const sameNameCount = wallets.filter(
        (w) => w.name.toLowerCase() === baseName.toLowerCase() || w.bankName === baseName,
      ).length;
      if (sameNameCount > 0) {
        displayName =
          !isCash && trimmedAccount.length >= 4
            ? `${baseName} • ${trimmedAccount.slice(-4)}`
            : `${baseName} (${sameNameCount + 1})`;
      }
    }

    const type: WalletItem['type'] = isCash
      ? 'cash'
      : selectedBankApp?.category === 'wallet'
        ? 'wallet'
        : 'bank';

    const newSource: WalletItem = {
      id: Date.now().toString(),
      name: displayName,
      bankName: baseName,
      nickname: trimmedNickname || undefined,
      type,
      balance: balanceNum,
      color: isCash ? '#059669' : selectedBankApp?.brandColor || '#F15C22',
      icon: isCash ? 'cash' : selectedBankApp?.key,
      iconBase64: selectedBankApp?.iconBase64,
      isDefault: isDefaultSource,
      linkedAppPackage: selectedBankApp?.packageName || undefined,
      accountNumber: !isCash ? trimmedAccount || undefined : undefined,
    };

    await addWallet(newSource);

    setNewWalletNickname('');
    setNewWalletBalance('');
    setNewWalletAccountNumber('');
    setSelectedMoneySource(null);
    setSelectedBankApp(null);
    setIsDefaultSource(true);
    setIsAddWalletModalVisible(false);
  };

  const openAddWalletModal = React.useCallback(() => {
    setIsDefaultSource(true);
    setSelectedMoneySource(null);
    setSelectedBankApp(null);
    setNewWalletNickname('');
    setNewWalletBalance('');
    setNewWalletAccountNumber('');
    setIsDetectingApps(installedBankApps.length === 0);
    setIsAddWalletModalVisible(true);
  }, [installedBankApps.length]);

  useEffect(() => {
    if (!openAddWallet || openAddWallet === lastOpenAddWalletRef.current) return;
    lastOpenAddWalletRef.current = openAddWallet;
    scrollViewRef.current?.scrollTo({ y: 0, animated: false });
    const timer = setTimeout(() => {
      openAddWalletModal();
    }, 120);
    return () => clearTimeout(timer);
  }, [openAddWallet, openAddWalletModal]);

  const openEditWalletModal = React.useCallback((wallet: WalletItem) => {
    setEditingWallet(wallet);
    setEditWalletName(wallet.name);
    setEditWalletAccountNumber(wallet.accountNumber || '');
    setEditWalletBalance(wallet.balance ? String(wallet.balance) : '');
    setEditWalletIsDefault(Boolean(wallet.isDefault));
  }, []);

  const handleUpdateWallet = async () => {
    if (!editingWallet) return;
    const trimmedName = editWalletName.trim();
    if (!trimmedName) {
      showToast({ type: 'error', message: t('profile.enterSourceNameNotice') });
      return;
    }
    const balanceNum = parseFloat(editWalletBalance.replace(/[^0-9]/g, '')) || 0;
    await updateWallet(editingWallet.id, {
      name: trimmedName,
      nickname: trimmedName,
      balance: balanceNum,
      accountNumber:
        editingWallet.type !== 'cash' ? editWalletAccountNumber.trim() || undefined : undefined,
      isDefault: editWalletIsDefault,
    });
    setEditingWallet(null);
  };

  const handleDeleteWalletConfirm = () => {
    if (!editingWallet) return;
    setWalletPendingDelete(editingWallet);
    setEditingWallet(null);
  };

  const handleConfirmDeleteWallet = async () => {
    if (!walletPendingDelete) return;
    await deleteWallet(walletPendingDelete.id);
    setWalletPendingDelete(null);
  };

  const handleWalletDragStateChange = React.useCallback((isDragging: boolean) => {
    scrollViewRef.current?.setNativeProps({ scrollEnabled: !isDragging });
  }, []);

  const handleReorderWallets = React.useCallback(
    async (fromIndex: number, toIndex: number) => {
      await reorderWallets(fromIndex, toIndex);
    },
    [reorderWallets],
  );

  useFocusEffect(
    React.useCallback(() => {
      let cancelled = false;
      getInstalledBankingApps()
        .then((apps) => {
          if (!cancelled) {
            setInstalledBankApps(apps);
          }
        })
        .catch(() => {})
        .finally(() => {
          if (!cancelled) {
            setIsDetectingApps(false);
          }
        });
      return () => {
        cancelled = true;
      };
    }, []),
  );

  React.useEffect(() => {
    if (!isAddWalletModalVisible) return;
    let cancelled = false;
    getInstalledBankingApps()
      .then((apps) => {
        if (!cancelled) {
          setInstalledBankApps(apps);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setInstalledBankApps([]);
        }
      })
      .finally(() => {
        if (!cancelled) {
          setIsDetectingApps(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [isAddWalletModalVisible]);

  const liveIconMap = React.useMemo(() => {
    const map = new Map<string, string>();
    for (const app of installedBankApps) {
      if (!app.iconBase64) continue;
      map.set(app.key, app.iconBase64);
      if (app.packageName) {
        map.set(app.packageName, app.iconBase64);
      }
    }
    return map;
  }, [installedBankApps]);

  const allBankApps = React.useMemo(
    () => getAllBankingAppsSorted(installedBankApps),
    [installedBankApps],
  );

  const moneySourceOptions = React.useMemo<DropdownOption[]>(() => {
    const options: DropdownOption[] = [
      {
        value: 'cash',
        label: t('profile.moneySourceCash'),
        subtitle: t('profile.typeCash'),
        icon: <PaymentSourceIcon type="cash" size={36} />,
      },
    ];

    for (const app of allBankApps) {
      const localizedDescription =
        (isVietnamese ? app.fullNameVi : app.fullNameEn) ||
        (app.category === 'wallet' ? t('profile.typeWallet') : t('profile.typeBank'));

      options.push({
        value: app.key,
        label: app.name,
        subtitle: localizedDescription,
        badge: app.isInstalled ? t('profile.installedBadge') : undefined,
        icon: (
          <PaymentSourceIcon
            type={app.category}
            iconKey={app.key}
            iconBase64={app.iconBase64}
            brandColor={app.brandColor}
            size={36}
          />
        ),
      });
    }

    return options;
  }, [allBankApps, t, isVietnamese]);

  const totalWalletBalance = React.useMemo(
    () => wallets.reduce((sum, item) => sum + (item.balance || 0), 0),
    [wallets],
  );

  const formatBalance = React.useCallback(
    (amount: number) => {
      const curr = CURRENCIES.find((c) => c.code === currentCurrency) || CURRENCIES[0];
      return `${getCurrencyFormatter(curr.locale).format(amount)} ${curr.symbol}`;
    },
    [currentCurrency],
  );

  const getWalletTypeLabel = React.useCallback(
    (type: WalletItem['type']) =>
      t(
        type === 'bank'
          ? 'profile.typeBank'
          : type === 'wallet'
            ? 'profile.typeWallet'
            : type === 'cash'
              ? 'profile.typeCash'
              : 'profile.typePaymentAccount',
      ),
    [t],
  );

  const renderWalletRow = React.useCallback(
    (wallet: WalletItem) => {
      const typeLabel = getWalletTypeLabel(wallet.type);
      const maskedAccount = maskAccountNumber(wallet.accountNumber);
      const bankLabel =
        wallet.bankName && wallet.bankName !== wallet.name ? wallet.bankName : '';
      const subtitleParts = [bankLabel, typeLabel, maskedAccount].filter(Boolean);
      const liveIcon =
        liveIconMap.get(wallet.icon ?? '') ??
        liveIconMap.get(wallet.linkedAppPackage ?? '') ??
        wallet.iconBase64;

      return (
        <>
          <PaymentSourceIcon
            type={wallet.type}
            iconKey={wallet.icon || wallet.linkedAppPackage}
            iconBase64={liveIcon}
            brandColor={wallet.color}
            size={44}
          />
          <View className="flex-1 min-w-0 ml-3.5">
            <View className="flex-row items-center gap-x-2">
              <Text className="text-sm font-bold text-text-main flex-shrink" numberOfLines={1}>
                {wallet.name}
              </Text>
              {wallet.isDefault ? (
                <View className="rounded-full bg-orange-50 border border-orange-200/80 px-2 py-0.5">
                  <Text className="text-[10px] font-bold text-brand">
                    {t('profile.mainBadge')}
                  </Text>
                </View>
              ) : null}
            </View>
            <Text className="text-xs text-text-muted font-sans mt-0.5" numberOfLines={1}>
              {subtitleParts.join(' • ')}
            </Text>
          </View>
          <View className="flex-row items-center shrink-0 ml-3 gap-x-1.5">
            <Text
              className={`text-[15px] font-extrabold ${
                wallet.isDefault ? 'text-brand' : 'text-text-main'
              }`}
              style={{ fontVariant: ['tabular-nums'] }}
              numberOfLines={1}
            >
              {formatBalance(wallet.balance)}
            </Text>
            {wallets.length > 1 ? <GripVertical size={16} color="#CBD5E1" /> : null}
          </View>
        </>
      );
    },
    [getWalletTypeLabel, formatBalance, t, wallets.length, liveIconMap],
  );

  const onRefresh = React.useCallback(async () => {
    setIsRefreshing(true);
    try {
      const [res, apps] = await Promise.all([
        isAuthenticated ? userService.getProfile() : Promise.resolve(null),
        getInstalledBankingApps().catch(() => null),
        loadSettings(),
      ]);
      if (apps) {
        setInstalledBankApps(apps);
      }
      if (res?.data) {
        const localAvatar = await getItem(STORAGE_KEYS.AVATAR);
        updateUser({
          fullName: res.data.fullName,
          phoneNumber: res.data.phoneNumber,
          avatarUrl: res.data.avatarUrl || localAvatar || user?.avatarUrl,
          isGoogleLinked: res.data.isGoogleLinked,
          companionDays: res.data.companionDays,
        });
        if (res.data.settings) {
          await hydrateFromServerSettings(res.data.settings);
          const serverLang = res.data.settings.language;
          if ((serverLang === 'vi' || serverLang === 'en') && serverLang !== i18nInstance.language) {
            await changeLanguage(serverLang);
          }
        }
      }
    } catch {
      // ignore
    } finally {
      setIsRefreshing(false);
    }
  }, [isAuthenticated, updateUser, user, loadSettings, hydrateFromServerSettings, i18nInstance.language]);

  const fullName = user?.fullName || (isAuthenticated ? t('profile.defaultUserName') : '');
  const email = user?.email || '';
  const firstName = fullName.split(' ').pop() || (isAuthenticated ? t('profile.defaultFirstName') : '');

  useEffect(() => {
    if (!isSettingsLoaded) {
      loadSettings();
    }

    if (!isAuthenticated) {
      return;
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
        if (res.data.settings) {
          await hydrateFromServerSettings(res.data.settings);
          const serverLang = res.data.settings.language;
          if ((serverLang === 'vi' || serverLang === 'en') && serverLang !== i18nInstance.language) {
            await changeLanguage(serverLang);
          }
        }
      }
    }).catch(() => {})
      .finally(() => {
        setIsProfileLoading(false);
      });
  }, [isAuthenticated, updateUser, user, isSettingsLoaded, loadSettings, hydrateFromServerSettings, i18nInstance.language]);

  const handleLogout = () => {
    setIsLogoutModalVisible(true);
  };

  const handleConfirmLogout = async () => {
    if (!isAuthenticated) {
      setIsLogoutModalVisible(false);
      router.push('/(auth)/login?redirect=/(tabs)/profile' as any);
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

  const handleLogoutAllDevices = async () => {
    if (!isAuthenticated) return;
    setIsLoggingOut(true);
    try {
      await authService.logoutAll();
      showToast({ type: 'success', message: t('profile.logoutAllSuccess') });
    } catch {
      // Proceed to clear local session even if server request fails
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
        ref={scrollViewRef}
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
              <Image source={{ uri: user!.avatarUrl! }} style={{ width: 48, height: 48, borderRadius: 24 }} contentFit="cover" cachePolicy="memory-disk" />
            ) : user?.avatarUrl && user.avatarUrl !== '🐱' ? (
              <Text className="text-2xl">{user.avatarUrl}</Text>
            ) : (
              <Image source={MIU_MIU_IMAGE} style={{ width: 40, height: 40 }} contentFit="contain" cachePolicy="memory-disk" />
            )}
          </View>
        </View>

        {/* Profile Card - Only for authenticated */}
        {isAuthenticated && (
          <View className="bg-white rounded-3xl p-5 border border-gray-100 shadow-sm flex-row items-center mb-6">
            <View className="h-20 w-20 rounded-full overflow-hidden bg-amber-100 items-center justify-center border-2 border-amber-200 mr-4">
              {isImageUri(user?.avatarUrl) ? (
                <Image source={{ uri: user!.avatarUrl! }} style={{ width: 80, height: 80, borderRadius: 40 }} contentFit="cover" cachePolicy="memory-disk" />
              ) : user?.avatarUrl && user.avatarUrl !== '🐱' ? (
                <Text className="text-4xl">{user.avatarUrl}</Text>
              ) : (
                <Image source={MIU_MIU_IMAGE} style={{ width: 60, height: 60 }} contentFit="contain" cachePolicy="memory-disk" />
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
              <Image source={MIU_MIU_IMAGE} style={{ width: 80, height: 80 }} contentFit="contain" cachePolicy="memory-disk" />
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

        {/* Wallets / Sources of funds (local-first, available in guest mode) */}
        <View className="mb-6">
            <View className="flex-row items-center justify-between mb-3 px-1">
              <View className="flex-row items-center gap-x-2">
                <View className="h-7 w-7 items-center justify-center rounded-lg bg-brand-light">
                  <Wallet size={15} color="#F15C22" />
                </View>
                <Text className="text-sm font-bold text-text-main">
                  {t('profile.walletsSection')}
                </Text>
                {wallets.length > 0 && (
                  <View className="rounded-full bg-gray-100 px-2 py-0.5">
                    <Text className="text-[11px] font-bold text-text-muted">
                      {wallets.length}
                    </Text>
                  </View>
                )}
              </View>
              <Pressable
                onPress={openAddWalletModal}
                hitSlop={8}
                className="flex-row items-center gap-x-1 rounded-full bg-brand-light px-3 py-1.5 active:opacity-80"
              >
                <Plus size={14} color="#F15C22" strokeWidth={2.5} />
                <Text className="text-xs font-bold text-brand">{t('profile.addWallet')}</Text>
              </Pressable>
            </View>

            <View className="bg-white rounded-3xl border border-gray-100 shadow-sm overflow-hidden">
              {wallets.length === 0 ? (
                <Pressable
                  onPress={openAddWalletModal}
                  className="items-center px-5 py-6 active:opacity-80"
                >
                  <View className="h-12 w-12 rounded-2xl bg-brand-light items-center justify-center mb-3">
                    <Wallet size={22} color="#F15C22" />
                  </View>
                  <Text className="text-sm font-bold text-text-main">{t('profile.emptyWalletsTitle')}</Text>
                  <Text className="text-xs text-text-muted mt-1 text-center font-sans px-4">
                    {t('profile.emptyWalletsSub')}
                  </Text>
                </Pressable>
              ) : (
                <View>
                  <View className="flex-row items-center justify-between bg-[#FFF9F5] px-4 py-3 border-b border-orange-100/70">
                    <Text className="text-xs font-semibold text-text-muted">
                      {t('profile.totalBalance')}
                    </Text>
                    <Text
                      className="text-base font-extrabold text-brand"
                      style={{ fontVariant: ['tabular-nums'] }}
                      numberOfLines={1}
                    >
                      {formatBalance(totalWalletBalance)}
                    </Text>
                  </View>

                  <DraggableSortableList
                    items={wallets}
                    rowHeight={72}
                    renderContent={renderWalletRow}
                    onPressItem={openEditWalletModal}
                    onDragStateChange={handleWalletDragStateChange}
                    onReorder={handleReorderWallets}
                  />

                  {wallets.length > 1 && (
                    <View className="bg-gray-50/70 px-4 py-2 border-t border-gray-100">
                      <Text className="text-[11px] text-text-muted text-center font-sans">
                        {t('profile.dragReorderHint')}
                      </Text>
                    </View>
                  )}
                </View>
              )}
            </View>
          </View>

        {/* Common Section - Financial Tools */}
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
                icon={
                  <GradientIconBadge colors={['#38BDF8', '#0284C7']} size={42}>
                    <Clock size={20} color="#FFFFFF" strokeWidth={2.2} />
                  </GradientIconBadge>
                }
                iconBgColor="bg-transparent"
                title={t('profile.recurringTransactionsTitle')}
                subtitle={t('profile.recurringTransactionsSub')}
                onPress={() => router.push('/recurring-transactions' as any)}
              />
              <View className="h-px bg-gray-100 my-1" />

              <SettingRow
                icon={
                  <GradientIconBadge colors={['#C084FC', '#7C3AED']} size={42}>
                    <Layers size={20} color="#FFFFFF" strokeWidth={2.2} />
                  </GradientIconBadge>
                }
                iconBgColor="bg-transparent"
                title={t('profile.categoriesTitle')}
                subtitle={t('profile.categoriesSub')}
                onPress={() => router.push('/categories' as any)}
              />
            </View>
          </View>

        {/* Settings & Security */}
        <View className="mb-6">
            <View className="flex-row items-center gap-x-2.5 mb-3 px-1">
              <Fingerprint size={16} color="#F15C22" />
              <Text className="text-sm font-bold text-text-main">
                {t('profile.securitySection')}
              </Text>
            </View>

            <View className="bg-white rounded-3xl p-4 border border-gray-100 shadow-sm">
              <SettingRow
                icon={
                  <GradientIconBadge colors={['#FF8547', '#E14710']} size={42}>
                    <BellRing size={20} color="#FFFFFF" strokeWidth={2.2} />
                  </GradientIconBadge>
                }
                iconBgColor="bg-transparent"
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
                  icon={
                    <GradientIconBadge
                      colors={isBiometricSupported ? ['#A78BFA', '#6D28D9'] : ['#9CA3AF', '#6B7280']}
                      size={42}
                    >
                      <Fingerprint size={20} color="#FFFFFF" strokeWidth={2.2} />
                    </GradientIconBadge>
                  }
                  iconBgColor="bg-transparent"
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
                icon={
                  <GradientIconBadge colors={['#34D399', '#059669']} size={42}>
                    <CreditCard size={20} color="#FFFFFF" strokeWidth={2.2} />
                  </GradientIconBadge>
                }
                iconBgColor="bg-transparent"
                title={t('profile.currency')}
                subtitle={`${t((CURRENCIES.find((c) => c.code === currentCurrency) || CURRENCIES[0]).name)} (${currentCurrency})`}
                onPress={() => openModal(setIsCurrencyModalVisible)}
              />
              <View className="h-px bg-gray-100 my-1" />

              <SettingRow
                icon={
                  <GradientIconBadge colors={['#818CF8', '#4F46E5']} size={42}>
                    <Globe size={20} color="#FFFFFF" strokeWidth={2.2} />
                  </GradientIconBadge>
                }
                iconBgColor="bg-transparent"
                title={t('profile.language')}
                subtitle={i18n.language === 'vi' ? t('profile.languageVi') : t('profile.languageEn')}
                onPress={() => openModal(setIsLanguageModalVisible)}
              />

              {isAuthenticated && !user?.isGoogleLinked && (
                <>
                  <View className="h-px bg-gray-100 my-1" />
                  <SettingRow
                    icon={
                      <GradientIconBadge colors={['#FB923C', '#EA580C']} size={42}>
                        <Globe size={20} color="#FFFFFF" strokeWidth={2.2} />
                      </GradientIconBadge>
                    }
                    iconBgColor="bg-transparent"
                    title={t('profile.googleAccount')}
                    subtitle={t('profile.googleAccountUnlinked')}
                    onPress={() => openModal(setIsGoogleLinkModalVisible)}
                  />
                </>
              )}
            </View>
          </View>

        {/* Local Database & Server Backup Section (Always visible) */}
        <View className="mb-6">
          <View className="flex-row items-center gap-x-2.5 mb-3 px-1">
            <CloudUpload size={16} color="#FF6B35" />
            <Text className="text-sm font-bold text-text-main">
              {t('backup.sectionTitle')}
            </Text>
          </View>

          <View className="bg-white rounded-3xl p-4 border border-gray-100 shadow-sm">
            <SettingRow
              icon={
                <GradientIconBadge colors={['#34D399', '#059669']} size={42}>
                  <RefreshCw size={20} color="#FFFFFF" strokeWidth={2.2} />
                </GradientIconBadge>
              }
              iconBgColor="bg-transparent"
              title={t('backup.autoBackupRowTitle')}
              subtitle={
                autoBackupEnabled
                  ? t('backup.autoBackupRowSubOn', {
                      freq:
                        autoBackupFrequency === 'realtime'
                          ? t('backup.freqRealtime')
                          : autoBackupFrequency === 'weekly'
                            ? t('backup.freqWeekly')
                            : t('backup.freqDaily'),
                    })
                  : t('backup.autoBackupRowSubOff')
              }
              onPress={() => setIsAutoBackupModalVisible(true)}
            />
            <View className="h-px bg-gray-100 my-1" />

            <SettingRow
              icon={
                <GradientIconBadge colors={['#FF8A4C', '#FF6B35']} size={42}>
                  <CloudUpload size={20} color="#FFFFFF" strokeWidth={2.2} />
                </GradientIconBadge>
              }
              iconBgColor="bg-transparent"
              title={t('backup.cloudRowTitle')}
              subtitle={t('backup.cloudRowSub')}
              onPress={() => {
                if (!isAuthenticated) {
                  setShowLoginModal(true);
                  return;
                }
                setIsCloudBackupModalVisible(true);
              }}
            />
            <View className="h-px bg-gray-100 my-1" />

            <SettingRow
              icon={
                <GradientIconBadge colors={['#38BDF8', '#0284C7']} size={42}>
                  <Download size={20} color="#FFFFFF" strokeWidth={2.2} />
                </GradientIconBadge>
              }
              iconBgColor="bg-transparent"
              title={t('backup.exportJsonRowTitle')}
              subtitle={t('backup.exportJsonRowSub')}
              onPress={() => setIsExportJsonModalVisible(true)}
            />
            <View className="h-px bg-gray-100 my-1" />

            <SettingRow
              icon={
                <GradientIconBadge colors={['#A78BFA', '#7C3AED']} size={42}>
                  <FileUp size={20} color="#FFFFFF" strokeWidth={2.2} />
                </GradientIconBadge>
              }
              iconBgColor="bg-transparent"
              title={t('backup.importJsonRowTitle')}
              subtitle={t('backup.importJsonRowSub')}
              onPress={() => setIsImportJsonModalVisible(true)}
            />
          </View>
        </View>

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
              icon={
                <GradientIconBadge colors={['#FBBF24', '#D97706']} size={42}>
                  <MessageSquare size={20} color="#FFFFFF" strokeWidth={2.2} />
                </GradientIconBadge>
              }
              iconBgColor="bg-transparent"
              title={t('profile.feedback')}
              subtitle={t('profile.feedbackSub')}
              onPress={() => router.push('/feedback' as any)}
            />
            <View className="h-px bg-gray-100 my-1" />

            <SettingRow
              icon={
                <GradientIconBadge colors={['#F472B6', '#DB2777']} size={42}>
                  <Heart size={20} color="#FFFFFF" strokeWidth={2.2} />
                </GradientIconBadge>
              }
              iconBgColor="bg-transparent"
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

            {isAuthenticated && (
              <TouchableOpacity
                activeOpacity={0.75}
                onPress={handleLogoutAllDevices}
                disabled={isLoggingOut}
                className="w-full h-11 rounded-2xl border border-red-200 bg-red-50/70 items-center justify-center mt-3"
              >
                <Text className="text-xs font-bold text-red-600">
                  {t('profile.logoutAllDevices')}
                </Text>
              </TouchableOpacity>
            )}
          </View>
        </View>
      </Modal>

      {/* Login Modal for Guest */}
      <LoginRequiredModal
        visible={showLoginModal}
        onClose={() => setShowLoginModal(false)}
        redirect="/(tabs)/profile"
        title={t('backup.loginTitle')}
        message={t('backup.loginMessage')}
      />

      {/* Add Source Modal - Cash fixed first + dynamically detected banks/e-wallets */}
      <Modal
        visible={isAddWalletModalVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setIsAddWalletModalVisible(false)}
      >
        <KeyboardAvoidingView
          behavior="padding"
          className="flex-1 justify-end bg-black/50"
        >
          <Pressable
            className="flex-1"
            onPress={() => setIsAddWalletModalVisible(false)}
          />
          <View className="bg-white rounded-t-3xl px-6 pt-4 pb-8 shadow-2xl max-h-[85%]">
            <View className="mb-4 items-center">
              <View className="h-1 w-12 rounded-full bg-gray-200" />
            </View>
            <Text className="text-lg font-extrabold text-text-main text-center mb-4">
              {t('profile.modalAddSourceTitle')}
            </Text>

            <ScrollView
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}
              bounces={false}
              nestedScrollEnabled
            >
              <Dropdown
                label={t('profile.moneySourceLabel')}
                placeholder={t('profile.selectMoneySource')}
                value={selectedBankApp?.key || selectedMoneySource}
                options={moneySourceOptions}
                searchable
                searchPlaceholder={t('profile.searchBankPlaceholder')}
                onChange={(value) => {
                  if (value === 'cash') {
                    setSelectedMoneySource('cash');
                    setSelectedBankApp(null);
                    return;
                  }
                  const app = allBankApps.find((a) => a.key === value);
                  if (app) {
                    setSelectedMoneySource(app.category);
                    setSelectedBankApp(app);
                  }
                }}
                required
                className="mb-2"
              />

              <View className="flex-row items-center gap-x-2 mb-4">
                {isDetectingApps && <ActivityIndicator size="small" color="#F15C22" />}
                <Text className="text-xs text-text-muted font-sans flex-1">
                  {isDetectingApps
                    ? t('profile.loadingInstalledApps')
                    : t('profile.allSourcesHint')}
                </Text>
              </View>

              {selectedMoneySource && (
                <>
                  <Input
                    label={t('profile.nicknameLabel')}
                    placeholder={t('profile.nicknamePlaceholder')}
                    value={newWalletNickname}
                    onChangeText={setNewWalletNickname}
                    className="mb-1"
                  />
                  <Text className="text-xs text-text-muted mb-4 font-sans">
                    {t('profile.nicknameHelper')}
                  </Text>
                </>
              )}

              {(selectedMoneySource === 'bank' || selectedMoneySource === 'wallet') && (
                <>
                  <Input
                    label={t('profile.accountNumberLabel')}
                    placeholder={t('profile.accountNumberPlaceholder')}
                    value={newWalletAccountNumber}
                    onChangeText={setNewWalletAccountNumber}
                    keyboardType="numeric"
                    className="mb-1"
                  />
                  <Text className="text-xs text-text-muted mb-4 font-sans">
                    {t('profile.accountNumberHelper')}
                  </Text>
                </>
              )}

              <Input
                label={t('profile.initialBalanceLabel')}
                placeholder={t('profile.initialBalancePlaceholder')}
                keyboardType="numeric"
                value={newWalletBalance}
                onChangeText={setNewWalletBalance}
                className="mb-4"
              />

              <View className="flex-row items-center justify-between mb-6">
                <Text className="text-sm font-bold text-text-main">{t('profile.setAsDefault')}</Text>
                <AnimatedSwitch
                  value={isDefaultSource}
                  onValueChange={setIsDefaultSource}
                  trackColor={{ false: '#E5E7EB', true: '#F15C22' }}
                  thumbColor="#FFFFFF"
                />
              </View>

              <Button
                title={t('profile.confirmAddSource')}
                onPress={handleCreateWallet}
                disabled={!selectedMoneySource}
                variant="primary"
              />
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* Edit / Delete Source Modal */}
      <Modal
        visible={Boolean(editingWallet)}
        transparent
        animationType="slide"
        onRequestClose={() => setEditingWallet(null)}
      >
        <KeyboardAvoidingView
          behavior="padding"
          className="flex-1 justify-end bg-black/50"
        >
          <Pressable
            className="flex-1"
            onPress={() => setEditingWallet(null)}
          />
          <View className="bg-white rounded-t-3xl px-6 pt-4 pb-8 shadow-2xl max-h-[85%]">
            <View className="mb-4 items-center">
              <View className="h-1 w-12 rounded-full bg-gray-200" />
            </View>
            <Text className="text-lg font-extrabold text-text-main text-center mb-4">
              {t('profile.editSourceTitle')}
            </Text>

            <ScrollView
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}
              bounces={false}
            >
              {editingWallet && (
                <View className="flex-row items-center gap-x-3 bg-[#FFF9F5] rounded-2xl p-3 border border-orange-100 mb-4">
                  <PaymentSourceIcon
                    type={editingWallet.type}
                    iconKey={editingWallet.icon || editingWallet.linkedAppPackage}
                    iconBase64={
                      liveIconMap.get(editingWallet.icon ?? '') ??
                      liveIconMap.get(editingWallet.linkedAppPackage ?? '') ??
                      editingWallet.iconBase64
                    }
                    brandColor={editingWallet.color}
                    size={40}
                  />
                  <Text className="text-sm font-bold text-text-main flex-1" numberOfLines={1}>
                    {editingWallet.name}
                  </Text>
                </View>
              )}

              <Input
                label={t('profile.sourceNameLabel')}
                placeholder={t('profile.sourceNamePlaceholder')}
                value={editWalletName}
                onChangeText={setEditWalletName}
                className="mb-4"
              />

              {editingWallet && editingWallet.type !== 'cash' && (
                <Input
                  label={t('profile.accountNumberLabel')}
                  placeholder={t('profile.accountNumberPlaceholder')}
                  value={editWalletAccountNumber}
                  onChangeText={setEditWalletAccountNumber}
                  keyboardType="numeric"
                  className="mb-4"
                />
              )}

              <Input
                label={t('profile.initialBalanceLabel')}
                placeholder={t('profile.initialBalancePlaceholder')}
                keyboardType="numeric"
                value={editWalletBalance}
                onChangeText={setEditWalletBalance}
                className="mb-4"
              />

              <View className="flex-row items-center justify-between mb-6">
                <Text className="text-sm font-bold text-text-main">{t('profile.setAsDefault')}</Text>
                <AnimatedSwitch
                  value={editWalletIsDefault}
                  onValueChange={setEditWalletIsDefault}
                  trackColor={{ false: '#E5E7EB', true: '#F15C22' }}
                  thumbColor="#FFFFFF"
                />
              </View>

              <Button
                title={t('profile.saveProfileChanges')}
                onPress={handleUpdateWallet}
                variant="primary"
                className="mb-3"
              />

              <TouchableOpacity
                activeOpacity={0.75}
                onPress={handleDeleteWalletConfirm}
                className="h-12 flex-row items-center justify-center gap-x-2 rounded-2xl bg-red-50 border border-red-200/70"
              >
                <Trash2 size={16} color="#EF4444" />
                <Text className="text-sm font-bold text-red-500">{t('profile.deleteSource')}</Text>
              </TouchableOpacity>
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* Custom Polished Delete Source Confirmation Modal */}
      <Modal
        visible={Boolean(walletPendingDelete)}
        transparent
        animationType="fade"
        onRequestClose={() => setWalletPendingDelete(null)}
      >
        <View className="flex-1 items-center justify-center bg-black/55 px-6">
          <View className="w-full max-w-sm bg-white rounded-3xl p-6 shadow-2xl items-center">
            <View className="h-16 w-16 rounded-full bg-red-50 border-2 border-red-100 items-center justify-center mb-4">
              <Trash2 size={28} color="#EF4444" strokeWidth={2.2} />
            </View>

            <Text className="text-lg font-extrabold text-text-main text-center mb-1.5">
              {t('profile.deleteSourceConfirmTitle')}
            </Text>

            <Text className="text-xs text-text-muted text-center font-sans leading-5 mb-4 px-2">
              {t('profile.deleteSourceConfirmMessage')}
            </Text>

            {walletPendingDelete && (
              <View className="w-full flex-row items-center gap-x-3 bg-[#FFF9F5] border border-orange-100 rounded-2xl p-3 mb-6">
                <PaymentSourceIcon
                  type={walletPendingDelete.type}
                  iconKey={walletPendingDelete.icon || walletPendingDelete.linkedAppPackage}
                  iconBase64={
                    liveIconMap.get(walletPendingDelete.icon ?? '') ??
                    liveIconMap.get(walletPendingDelete.linkedAppPackage ?? '') ??
                    walletPendingDelete.iconBase64
                  }
                  brandColor={walletPendingDelete.color}
                  size={40}
                />
                <View className="flex-1 min-w-0">
                  <Text className="text-sm font-bold text-text-main" numberOfLines={1}>
                    {walletPendingDelete.name}
                  </Text>
                  <Text
                    className="text-xs font-extrabold text-brand mt-0.5"
                    style={{ fontVariant: ['tabular-nums'] }}
                  >
                    {formatBalance(walletPendingDelete.balance)}
                  </Text>
                </View>
              </View>
            )}

            <View className="w-full flex-row gap-3">
              <TouchableOpacity
                activeOpacity={0.75}
                onPress={() => setWalletPendingDelete(null)}
                className="flex-1 h-12 rounded-2xl bg-gray-100 items-center justify-center"
              >
                <Text className="text-sm font-bold text-text-main">{t('common.cancel')}</Text>
              </TouchableOpacity>

              <TouchableOpacity
                activeOpacity={0.8}
                onPress={handleConfirmDeleteWallet}
                className="flex-1 h-12 rounded-2xl bg-red-500 items-center justify-center shadow-sm"
              >
                <Text className="text-sm font-bold text-white">
                  {t('profile.deleteSource')}
                </Text>
              </TouchableOpacity>
            </View>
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

      {/* Google Link Modal */}
      <Modal
        visible={isGoogleLinkModalVisible && !user?.isGoogleLinked}
        transparent
        animationType="fade"
        onRequestClose={() => setIsGoogleLinkModalVisible(false)}
      >
        <TouchableOpacity
          activeOpacity={1}
          onPress={() => setIsGoogleLinkModalVisible(false)}
          className="flex-1 bg-black/50 items-center justify-center px-6"
        >
          <TouchableOpacity
            activeOpacity={1}
            onPress={(e) => e.stopPropagation()}
            className="w-full max-w-sm bg-white rounded-3xl p-6 shadow-2xl items-center"
          >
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
          </TouchableOpacity>
        </TouchableOpacity>
      </Modal>

      <AutoBackupModal
        visible={isAutoBackupModalVisible}
        onClose={() => setIsAutoBackupModalVisible(false)}
      />
      <CloudBackupModal
        visible={isCloudBackupModalVisible}
        onClose={() => setIsCloudBackupModalVisible(false)}
      />
      <ExportJsonModal
        visible={isExportJsonModalVisible}
        onClose={() => setIsExportJsonModalVisible(false)}
      />
      <ImportJsonModal
        visible={isImportJsonModalVisible}
        onClose={() => setIsImportJsonModalVisible(false)}
      />
    </SafeAreaView>
  );
}