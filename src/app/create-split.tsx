import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import * as Clipboard from 'expo-clipboard';
import * as Location from 'expo-location';
import {
  ArrowLeft,
  ArrowRight,
  Calendar,
  Check,
  CheckCircle2,
  ChevronRight,
  CreditCard,
  Delete,
  Landmark,
  LocateFixed,
  Lock,
  MapPin,
  Plus,
  QrCode,
  Receipt,
  RotateCcw,
  ScanLine,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  User,
  UserPlus,
  Users,
} from 'lucide-react-native';
import { Image } from 'expo-image';
import Animated, {
  SlideInDown,
  SlideOutDown,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';

import { useAuthStore } from '@/stores/auth.store';
import { splitService } from '@/services/split.service';
import { providerService } from '@/services/provider.service';
import { walletService } from '@/services/wallet.service';
import type { CreateSplitBillRequest } from '@/types/split';
import type { ProviderResponse } from '@/types/provider';
import type { WalletResponse } from '@/types/wallet';
import { STORAGE_KEYS } from '@/lib/constants';
import { getItem } from '@/lib/secure-storage';
import { extractApiError, formatApiError } from '@/lib/api-error';
import {
  useFinanceStore,
  type SplitDish,
  type SplitMember,
  type SplitMode,
} from '@/stores/finance.store';
import { useSettingsStore } from '@/stores/settings.store';
import { useToastStore } from '@/stores/toast.store';
import { useUiStore } from '@/stores/ui.store';
import { useResponsive } from '@/hooks/useResponsive';
import {
  formatNumberDots,
  formatShortTime,
  formatVnd,
  getCurrencyMeta,
  getFriendlyDateLabel,
  toDateKey,
} from '@/lib/format';
import {
  getDefaultTransferNoteTemplate,
  resolveBillTransferNote,
} from '@/lib/vietqr';
import {
  buildPublicBillUrl,
  isUuid,
  isValidRealShareToken,
} from '@/lib/split-url';
import {
  findBankingAppByKey,
  getAllBankingAppsSorted,
  hasVietQrBin,
} from '@/plugins/expo-banking-apps-detector/src/BankingAppsDetector';
import { DateTimePickerModal } from '@/components/add/DateTimePickerModal';
import { NumericKeypad } from '@/components/add/NumericKeypad';
import { CategoryIcon } from '@/components/ui/CategoryIcon';
import { Dropdown, type DropdownOption } from '@/components/ui/Dropdown';
import { MiuMiuTip } from '@/components/ui/MiuMiuTip';
import { PaymentSourceIcon } from '@/components/wallet/PaymentSourceIcon';
import { PrimaryWalletIcon } from '@/components/wallet/PrimaryWalletIcon';

const MAX_BILL_DIGITS = 12;

const MIU_MIU_AVATAR = require('@/assets/images/miu-miu.webp');

const QUICK_CHIP_COLORS = [
  { bg: '#FFF3E8', border: '#FED7AA', text: '#C2410C' },
  { bg: '#F3F4F6', border: '#E5E7EB', text: '#374151' },
  { bg: '#E0F2FE', border: '#BAE6FD', text: '#0369A1' },
  { bg: '#FCE7F3', border: '#FBCFE8', text: '#BE185D' },
] as const;

const MEMBER_CHIP_COLORS = [
  { bg: '#FFF0EA', dot: '#FF6B35', text: '#C2410C' },
  { bg: '#ECFDF5', dot: '#10B981', text: '#047857' },
  { bg: '#EFF6FF', dot: '#3B82F6', text: '#1D4ED8' },
  { bg: '#FDF4FF', dot: '#A855F7', text: '#7E22CE' },
  { bg: '#FEF3C7', dot: '#F59E0B', text: '#B45309' },
] as const;

const MEMBER_AVATAR_COLORS = [
  '#FF6B35',
  '#0284C7',
  '#10B981',
  '#8B5CF6',
  '#EC4899',
  '#F59E0B',
  '#14B8A6',
  '#6366F1',
  '#EF4444',
  '#06B6D4',
] as const;

function getMemberAvatarColor(isHost: boolean, index: number): string {
  if (isHost) return MEMBER_AVATAR_COLORS[0];
  return MEMBER_AVATAR_COLORS[(index % (MEMBER_AVATAR_COLORS.length - 1)) + 1];
}

export default function CreateSplitScreen() {
  const router = useRouter();
  const { t, i18n } = useTranslation();
  const insets = useSafeAreaInsets();
  const { isTablet, maxContentWidth, horizontalPadding } = useResponsive();
  const user = useAuthStore((s) => s.user);
  const categories = useFinanceStore((s) => s.categories);
  const addTransaction = useFinanceStore((s) => s.addTransaction);
  const wallets = useSettingsStore((s) => s.wallets);
  const currentCurrency = useSettingsStore((s) => s.currentCurrency);
  const currencySymbol = getCurrencyMeta(currentCurrency).symbol;
  const showToast = useToastStore((s) => s.showToast);
  const pendingReceivingQr = useUiStore((s) => s.pendingReceivingQr);
  const setPendingReceivingQr = useUiStore((s) => s.setPendingReceivingQr);
  const [isKeyboardOpen, setIsKeyboardOpen] = useState(false);
  const [isSavingBill, setIsSavingBill] = useState(false);

  const quickTitles = t('split.quickTitles', { returnObjects: true }) as string[];
  const stepLabels = t('split.steps', { returnObjects: true }) as string[];
  const stepTitles = t('split.stepTitles', { returnObjects: true }) as string[];
  const stepSubtitles = t('split.stepSubtitles', { returnObjects: true }) as string[];

  const seqRef = useRef(0);
  const scrollViewRef = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const addFriendInputRef = useRef<React.ComponentRef<typeof TextInput>>(null);
  const step2CardYRef = useRef(0);
  const addFriendCardYRef = useRef(0);
  const scrollTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const nextId = (prefix: string) => {
    seqRef.current += 1;
    return `${prefix}-${seqRef.current}`;
  };

  const defaultHostName = useMemo(() => {
    const raw = user?.fullName?.trim();
    if (!raw) return t('split.defaultHost');
    const parts = raw.split(/\s+/);
    return parts[parts.length - 1] || raw;
  }, [user?.fullName, t]);

  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);

  // Step 1 fields
  const [totalDigits, setTotalDigits] = useState('');
  const [showAmountKeypad, setShowAmountKeypad] = useState(false);
  const [title, setTitle] = useState('');
  const [dateKey, setDateKey] = useState(() => toDateKey(new Date()));
  const [time, setTime] = useState(() => formatShortTime(new Date()));
  const expenseCategories = useMemo(
    () => categories.filter((c) => c.type === 'expense'),
    [categories],
  );
  const [selectedCategoryId, setSelectedCategoryId] = useState(
    () => expenseCategories.find((c) => c.id === 'exp-food')?.id ?? expenseCategories[0]?.id ?? 'exp-food',
  );
  const [location, setLocation] = useState('');
  const [locationAddress, setLocationAddress] = useState('');
  const [latitude, setLatitude] = useState<number | null>(null);
  const [longitude, setLongitude] = useState<number | null>(null);
  const [isLocating, setIsLocating] = useState(false);
  const hasAutoLocatedRef = useRef(false);
  const locationTextRef = useRef('');
  const [payerType, setPayerType] = useState<'me' | 'other'>('me');
  const [otherPayerName, setOtherPayerName] = useState('');
  const [hostName, setHostName] = useState(defaultHostName);
  const [showDateModal, setShowDateModal] = useState(false);

  useEffect(() => {
    locationTextRef.current = location;
  }, [location]);

  const handleDetectLocation = useCallback(
    async (silent = false) => {
      if (Platform.OS === 'web' || isLocating) return;
      setIsLocating(true);
      try {
        const perm = await Location.requestForegroundPermissionsAsync();
        if (perm.status !== 'granted') {
          if (!silent) {
            showToast({
              type: 'info',
              message: 'Vui lòng cấp quyền định vị để tự động lấy địa điểm.',
            });
          }
          return;
        }

        let coords: { latitude: number; longitude: number } | null = null;
        try {
          const current = await Location.getCurrentPositionAsync({
            accuracy: Location.Accuracy.Balanced,
          });
          coords = current.coords;
        } catch {
          const lastKnown = await Location.getLastKnownPositionAsync();
          if (lastKnown) {
            coords = lastKnown.coords;
          }
        }

        if (!coords) {
          if (!silent) {
            showToast({
              type: 'error',
              message: 'Không thể lấy tọa độ GPS hiện tại. Hãy thử lại ngoài trời hoặc bật GPS.',
            });
          }
          return;
        }

        setLatitude(coords.latitude);
        setLongitude(coords.longitude);

        let placeName = '';
        let fullAddress = '';
        try {
          const [place] = await Location.reverseGeocodeAsync({
            latitude: coords.latitude,
            longitude: coords.longitude,
          });
          if (place) {
            const streetPart = [place.streetNumber, place.street]
              .filter(Boolean)
              .join(' ')
              .trim();
            const rawParts = [
              place.name && place.name !== streetPart ? place.name : '',
              streetPart,
              place.district,
              place.subregion,
              place.city,
              place.region,
            ]
              .map((p) => (p ?? '').trim())
              .filter(Boolean);

            const uniqueParts: string[] = [];
            for (const part of rawParts) {
              if (!uniqueParts.some((u) => u.toLowerCase() === part.toLowerCase())) {
                uniqueParts.push(part);
              }
            }
            fullAddress = uniqueParts.join(', ');
            placeName =
              place.name?.trim() ||
              [streetPart, place.district].filter(Boolean).join(', ') ||
              fullAddress;
          }
        } catch {
          // Reverse geocoding can fail offline; coordinates are still captured
        }

        const resolvedLabel =
          placeName ||
          fullAddress ||
          `${coords.latitude.toFixed(5)}, ${coords.longitude.toFixed(5)}`;

        if (!silent || !locationTextRef.current.trim()) {
          setLocation(resolvedLabel);
        }
        if (fullAddress) {
          setLocationAddress(fullAddress);
        }

        if (!silent) {
          showToast({ type: 'success', message: 'Đã cập nhật vị trí hiện tại!' });
        }
      } finally {
        setIsLocating(false);
      }
    },
    [isLocating, showToast],
  );

  useEffect(() => {
    if (hasAutoLocatedRef.current) return;
    hasAutoLocatedRef.current = true;
    void handleDetectLocation(true);
  }, [handleDetectLocation]);

  // Step 2 fields
  const [members, setMembers] = useState<SplitMember[]>([
    {
      id: 'host-1',
      name: defaultHostName,
      isHost: true,
      amount: 0,
      paid: true,
      paidAt: null,
      paidMethod: null,
    },
  ]);
  const [newMemberName, setNewMemberName] = useState('');
  const [showAddMemberCard, setShowAddMemberCard] = useState(true);

  // Step 3 fields
  const [splitMode, setSplitMode] = useState<SplitMode>('equal');
  const [dishes, setDishes] = useState<SplitDish[]>([]);
  const [showAddDishForm, setShowAddDishForm] = useState(true);
  const [dishName, setDishName] = useState('');
  const [dishPriceDigits, setDishPriceDigits] = useState('');
  const [dishMemberIds, setDishMemberIds] = useState<string[]>(['host-1']);
  const [customAmounts, setCustomAmounts] = useState<Record<string, string>>({});

  // Step 4 VietQR & Payment source fields
  const receivingWallets = useMemo(
    () =>
      wallets.filter((w) => {
        if (w.type === 'bank') return true;
        if (w.type !== 'wallet') return false;
        const app =
          findBankingAppByKey(w.icon || w.linkedAppPackage) ??
          findBankingAppByKey(w.bankName) ??
          findBankingAppByKey(w.name);
        return hasVietQrBin(app);
      }),
    [wallets],
  );
  const defaultWallet = wallets.find((w) => w.isDefault) ?? wallets[0];
  const defaultReceivingWallet =
    receivingWallets.find((w) => w.isDefault) ?? receivingWallets[0];
  const [paidWalletId, setPaidWalletId] = useState<string>(defaultWallet?.id ?? '');
  const [selectedWalletId, setSelectedWalletId] = useState<string>(
    defaultReceivingWallet?.id ?? 'manual',
  );
  const [isEditingBankInfo, setIsEditingBankInfo] = useState(!defaultReceivingWallet);
  const [manualBankKey, setManualBankKey] = useState<string | null>(null);
  const [bankName, setBankName] = useState(
    defaultReceivingWallet?.bankName || defaultReceivingWallet?.name || '',
  );
  const [bankBin, setBankBin] = useState(() => {
    if (!defaultReceivingWallet) return '';
    return (
      findBankingAppByKey(
        defaultReceivingWallet.icon || defaultReceivingWallet.linkedAppPackage,
      )?.vietQrBin ||
      findBankingAppByKey(defaultReceivingWallet.bankName)?.vietQrBin ||
      findBankingAppByKey(defaultReceivingWallet.name)?.vietQrBin ||
      ''
    );
  });
  const providersCacheRef = useRef<ProviderResponse[] | null>(null);
  const [accountNumber, setAccountNumber] = useState(
    defaultReceivingWallet?.accountNumber ?? '',
  );
  const [accountHolder, setAccountHolder] = useState(
    defaultReceivingWallet
      ? (defaultReceivingWallet.accountHolder || user?.fullName || defaultHostName).toUpperCase()
      : '',
  );
  const [transferNote, setTransferNote] = useState(() =>
    getDefaultTransferNoteTemplate(i18n.language),
  );
  const [isBankInfoFromQr, setIsBankInfoFromQr] = useState(false);
  const [isAccountHolderFromQr, setIsAccountHolderFromQr] = useState(false);

  const progressPct = useSharedValue(0);

  useEffect(() => {
    progressPct.set(withTiming(((step - 1) / 3) * 100, { duration: 260 }));
  }, [step, progressPct]);

  const progressFillStyle = useAnimatedStyle(() => ({
    width: `${progressPct.value}%`,
  }));

  const scrollToAddFriendCard = useCallback(() => {
    if (scrollTimerRef.current) {
      clearTimeout(scrollTimerRef.current);
    }
    scrollTimerRef.current = setTimeout(() => {
      const targetY = Math.max(0, step2CardYRef.current + addFriendCardYRef.current - 16);
      scrollViewRef.current?.scrollTo({ y: targetY, animated: true });
    }, 80);
  }, []);

  useEffect(() => {
    return () => {
      setPendingReceivingQr(null);
      if (scrollTimerRef.current) {
        clearTimeout(scrollTimerRef.current);
      }
    };
  }, [setPendingReceivingQr]);

  useEffect(() => {
    if (step === 2 && isKeyboardOpen && showAddMemberCard) {
      scrollToAddFriendCard();
    }
  }, [step, isKeyboardOpen, showAddMemberCard, scrollToAddFriendCard]);

  const dismissInputs = () => {
    Keyboard.dismiss();
    setShowAmountKeypad(false);
  };

  useEffect(() => {
    const showEvent = Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
    const hideEvent = Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';
    const showSub = Keyboard.addListener(showEvent, () => setIsKeyboardOpen(true));
    const hideSub = Keyboard.addListener(hideEvent, () => setIsKeyboardOpen(false));
    return () => {
      showSub.remove();
      hideSub.remove();
    };
  }, []);

  const totalAmount = Number.parseInt(totalDigits, 10) || 0;

  const handleAmountDigit = (digit: string) => {
    setTotalDigits((prev) => {
      if (prev.length >= MAX_BILL_DIGITS) return prev;
      if (prev === '' || prev === '0') return digit;
      return `${prev}${digit}`;
    });
  };

  const handleAmountTripleZero = () => {
    setTotalDigits((prev) => {
      if (!prev || prev === '0') return '';
      const next = `${prev}000`;
      return next.length > MAX_BILL_DIGITS ? prev : next;
    });
  };

  const applyPayerTypeChange = (nextType: 'me' | 'other') => {
    dismissInputs();
    setIsBankInfoFromQr(false);
    setIsAccountHolderFromQr(false);
    setPayerType(nextType);
    if (nextType === 'other') {
      setSelectedWalletId('manual');
      setIsEditingBankInfo(true);
      setManualBankKey(null);
      setBankName('');
      setBankBin('');
      setAccountNumber('');
      setAccountHolder('');
      setMembers((prev) => {
        if (prev.some((m) => m.id === 'owner-1')) return prev;
        return [
          ...prev,
          {
            id: 'owner-1',
            name: defaultHostName,
            isHost: false,
            amount: 0,
            paid: false,
            paidAt: null,
            paidMethod: null,
          },
        ];
      });
      setDishMemberIds((prev) => (prev.includes('owner-1') ? prev : [...prev, 'owner-1']));
      return;
    }

    const nextPaidWallet = wallets.find((w) => w.isDefault) ?? wallets[0];
    setPaidWalletId(nextPaidWallet?.id ?? '');
    const nextDefaultWallet =
      receivingWallets.find((w) => w.isDefault) ?? receivingWallets[0];
    setSelectedWalletId(nextDefaultWallet?.id ?? 'manual');
    setIsEditingBankInfo(!nextDefaultWallet);
    setManualBankKey(null);
    setBankName(nextDefaultWallet?.bankName || nextDefaultWallet?.name || '');
    const app = findBankingAppByKey(
      nextDefaultWallet?.icon || nextDefaultWallet?.linkedAppPackage,
    );
    setBankBin(app?.vietQrBin || '');
    setAccountNumber(nextDefaultWallet?.accountNumber ?? '');
    setAccountHolder(
      nextDefaultWallet
        ? (nextDefaultWallet.accountHolder || user?.fullName || defaultHostName).toUpperCase()
        : '',
    );
    setMembers((prev) => prev.filter((m) => m.id !== 'owner-1'));
    setDishMemberIds((prev) => prev.filter((id) => id !== 'owner-1'));
  };


  const computedMembers: SplitMember[] = useMemo(() => {
    const count = Math.max(1, members.length);
    if (splitMode === 'equal') {
      const baseShare = Math.floor(totalAmount / count);
      const remainder = totalAmount - baseShare * count;
      return members.map((m) => ({
        ...m,
        amount: m.isHost ? baseShare + remainder : baseShare,
      }));
    }

    if (splitMode === 'itemized') {
      const totals = new Map<string, number>();
      for (const dish of dishes) {
        const shareCount = Math.max(1, dish.memberIds.length);
        const perPerson = Math.round(dish.price / shareCount);
        for (const mid of dish.memberIds) {
          totals.set(mid, (totals.get(mid) ?? 0) + perPerson);
        }
      }
      return members.map((m) => ({
        ...m,
        amount: totals.get(m.id) ?? 0,
      }));
    }

    return members.map((m) => ({
      ...m,
      amount: Number.parseInt(customAmounts[m.id] ?? '0', 10) || 0,
    }));
  }, [members, splitMode, totalAmount, dishes, customAmounts]);

  const allocatedSum = useMemo(
    () => computedMembers.reduce((sum, m) => sum + m.amount, 0),
    [computedMembers],
  );

  const nonHostMembers = computedMembers.filter((m) => !m.isHost);

  const handleGoStep2 = () => {
    dismissInputs();
    if (totalAmount <= 0) {
      showToast({ type: 'error', message: t('split.enterAmountError') });
      return;
    }
    if (!title.trim()) {
      showToast({ type: 'error', message: t('split.enterTitleError') });
      return;
    }
    if (payerType === 'other' && !otherPayerName.trim()) {
      showToast({ type: 'error', message: t('split.otherPayerNameError') });
      return;
    }
    const resolvedHostName =
      payerType === 'me'
        ? hostName.trim() || defaultHostName
        : otherPayerName.trim();
    setMembers((prev) =>
      prev.map((m) => (m.isHost ? { ...m, name: resolvedHostName } : m)),
    );
    setStep(2);
  };

  const handleAddMember = () => {
    const names = newMemberName
      .split(/[\r\n,;]+/)
      .map((s) => s.trim())
      .filter(Boolean);
    if (names.length === 0) return;

    const createdList: SplitMember[] = names.map((name) => ({
      id: nextId('mem'),
      name,
      isHost: false,
      amount: 0,
      paid: false,
      paidAt: null,
      paidMethod: null,
    }));
    setMembers((prev) => [...prev, ...createdList]);
    setDishMemberIds((prev) => [...prev, ...createdList.map((m) => m.id)]);
    setNewMemberName('');
    requestAnimationFrame(() => {
      addFriendInputRef.current?.focus();
      scrollToAddFriendCard();
    });
  };

  const handleRemoveMember = (id: string) => {
    setMembers((prev) => prev.filter((m) => m.id !== id));
    setDishMemberIds((prev) => prev.filter((mid) => mid !== id));
  };

  const handleAddDish = () => {
    const price = Number.parseInt(dishPriceDigits, 10) || 0;
    if (!dishName.trim() || price <= 0 || dishMemberIds.length === 0) {
      showToast({
        type: 'error',
        message: t('split.enterDishError'),
      });
      return;
    }
    setDishes((prev) => [
      ...prev,
      {
        id: nextId('dish'),
        name: dishName.trim(),
        price,
        memberIds: dishMemberIds,
      },
    ]);
    setDishName('');
    setDishPriceDigits('');
  };

  const handleRemoveDish = (dishId: string) => {
    setDishes((prev) => prev.filter((d) => d.id !== dishId));
  };

  const defaultTransferTemplate = getDefaultTransferNoteTemplate(i18n.language);
  const isDefaultTransferNote = transferNote.trim() === defaultTransferTemplate;
  const isVietnamese = i18n.language.startsWith('vi');

  const sampleMemberName = nonHostMembers[0]?.name || defaultHostName;
  const transferSyntax = resolveBillTransferNote({
    template:
      transferNote.trim() || getDefaultTransferNoteTemplate(i18n.language),
    memberName: sampleMemberName,
    billTitle: title,
    dateKey,
    language: i18n.language,
  });

  const categoryDropdownOptions = useMemo<DropdownOption[]>(
    () =>
      expenseCategories.map((cat) => ({
        value: cat.id,
        label: cat.name,
        icon: <CategoryIcon icon={cat.icon} color={cat.color} size={32} />,
      })),
    [expenseCategories],
  );

  const allBankCatalog = useMemo(
    () => getAllBankingAppsSorted([]).filter((app) => hasVietQrBin(app)),
    [],
  );

  useEffect(() => {
    if (!pendingReceivingQr) return;
    const qrData = pendingReceivingQr;
    const frameId = requestAnimationFrame(() => {
      const matchedApp = allBankCatalog.find(
        (app) =>
          (qrData.bankKey && app.key === qrData.bankKey) ||
          (qrData.bankBin && app.vietQrBin === qrData.bankBin),
      );
      const fallbackKey = qrData.bankBin ? `qr-${qrData.bankBin}` : null;

      setSelectedWalletId('manual');
      setManualBankKey(matchedApp?.key ?? fallbackKey);
      setBankName(
        matchedApp?.name || qrData.bankName || qrData.bankBin || '',
      );
      setBankBin(matchedApp?.vietQrBin || qrData.bankBin || '');
      setAccountNumber(qrData.accountNumber || '');
      const qrHolder = (qrData.accountHolder || '').trim().toUpperCase();
      setAccountHolder(qrHolder);
      setIsBankInfoFromQr(true);
      setIsAccountHolderFromQr(Boolean(qrHolder));
      setPendingReceivingQr(null);
    });
    return () => cancelAnimationFrame(frameId);
  }, [
    pendingReceivingQr,
    allBankCatalog,
    setPendingReceivingQr,
  ]);

  const bankCatalogOptions = useMemo<DropdownOption[]>(() => {
    const opts: DropdownOption[] = allBankCatalog.map((app) => ({
      value: app.key,
      label: app.name,
      subtitle: i18n.language.startsWith('vi') ? app.fullNameVi : app.fullNameEn,
      icon: (
        <PaymentSourceIcon
          type={app.category}
          iconKey={app.key}
          brandColor={app.brandColor}
          size={32}
        />
      ),
    }));

    if (
      manualBankKey?.startsWith('qr-') &&
      !opts.some((opt) => opt.value === manualBankKey)
    ) {
      opts.unshift({
        value: manualBankKey,
        label: bankName || bankBin || t('split.bankLabel'),
        subtitle: bankBin ? `BIN: ${bankBin}` : undefined,
      });
    }

    return opts;
  }, [allBankCatalog, i18n.language, manualBankKey, bankName, bankBin, t]);

  const paidWalletOptions = useMemo<DropdownOption[]>(() => {
    return wallets.map((w) => ({
      value: w.id,
      label: w.name,
      subtitle: [w.bankName !== w.name ? w.bankName : '', w.accountNumber]
        .filter(Boolean)
        .join(' • '),
      icon: (
        <PrimaryWalletIcon
          isPrimary={Boolean(w.isDefault)}
          size={34}
          animate={false}
        >
          <PaymentSourceIcon
            type={w.type}
            iconKey={w.icon || w.linkedAppPackage}
            iconBase64={w.iconBase64}
            brandColor={w.color}
            size={34}
          />
        </PrimaryWalletIcon>
      ),
    }));
  }, [wallets]);

  const receivingWalletOptions = useMemo<DropdownOption[]>(() => {
    const opts: DropdownOption[] = receivingWallets.map((w) => ({
      value: w.id,
      label: w.name,
      subtitle: [w.bankName !== w.name ? w.bankName : '', w.accountNumber]
        .filter(Boolean)
        .join(' • '),
      icon: (
        <PrimaryWalletIcon
          isPrimary={Boolean(w.isDefault)}
          size={34}
          animate={false}
        >
          <PaymentSourceIcon
            type={w.type}
            iconKey={w.icon || w.linkedAppPackage}
            iconBase64={w.iconBase64}
            brandColor={w.color}
            size={34}
          />
        </PrimaryWalletIcon>
      ),
    }));
    opts.push({
      value: 'manual',
      label: t('split.manualSourceOption'),
      icon: (
        <View className="h-[34px] w-[34px] rounded-xl bg-[#FFF0EA] items-center justify-center">
          <QrCode size={18} color="#FF6B35" />
        </View>
      ),
    });
    return opts;
  }, [receivingWallets, t]);

  const paidWalletObj = useMemo(
    () => wallets.find((w) => w.id === paidWalletId) ?? defaultWallet,
    [wallets, paidWalletId, defaultWallet],
  );

  const selectedWalletObj = useMemo(
    () => receivingWallets.find((w) => w.id === selectedWalletId),
    [receivingWallets, selectedWalletId],
  );

  const showBeError = (dialogTitle: string, err: unknown) => {
    const text = formatApiError(extractApiError(err));
    if (__DEV__) {
      console.warn('[CreateSplit]', dialogTitle, text);
    }
    Alert.alert(dialogTitle, text, [
      {
        text: 'Sao chép lỗi',
        onPress: () => {
          void Clipboard.setStringAsync(text);
        },
      },
      { text: 'Đóng', style: 'cancel' },
    ]);
  };

  const handleFinishAndSave = async () => {
    if (isSavingBill) return;
    setIsSavingBill(true);

    try {
      const finalTotal =
        splitMode === 'itemized' && allocatedSum > 0 ? allocatedSum : totalAmount;
      const isOwnerHost = payerType === 'me';
      const hostDisplayName = isOwnerHost
        ? hostName.trim() || defaultHostName
        : otherPayerName.trim() || defaultHostName;
      const resolvedWalletName =
        isOwnerHost && selectedWalletObj
          ? selectedWalletObj.name
          : bankName.trim() || t('addTx.unassignedWallet');
      const resolvedTemplate =
        transferNote.trim() || getDefaultTransferNoteTemplate(i18n.language);

      const resolvedAccountNo = accountNumber.trim() || selectedWalletObj?.accountNumber?.trim() || '';
      const resolvedAccountName =
        accountHolder.trim().toUpperCase() ||
        selectedWalletObj?.accountHolder?.trim().toUpperCase() ||
        hostDisplayName.toUpperCase();
      const resolvedBankName = bankName.trim() || selectedWalletObj?.bankName || resolvedWalletName;

      // Pre-checks: require real auth + account number + >= 2 participants
      const accessToken = await getItem(STORAGE_KEYS.ACCESS_TOKEN);
      if (!useAuthStore.getState().isAuthenticated || !accessToken) {
        Alert.alert(
          'Cần đăng nhập',
          'Bạn cần đăng nhập để tạo hoá đơn và nhận link thanh toán từ máy chủ.',
        );
        return;
      }

      if (!resolvedAccountNo) {
        Alert.alert(
          'Thiếu số tài khoản nhận tiền',
          'Vui lòng nhập số tài khoản hoặc chọn nguồn tiền nhận có số tài khoản trước khi lưu hoá đơn.',
        );
        return;
      }

      if (computedMembers.length < 2) {
        Alert.alert('Thiếu thành viên', t('split.minMembersError'));
        return;
      }

      // Step A: Resolve BE wallet UUID & Step B: Resolve VietQR BIN / provider
      const matchedCatalogApp = findBankingAppByKey(
        manualBankKey ||
          selectedWalletObj?.icon ||
          selectedWalletObj?.linkedAppPackage ||
          selectedWalletObj?.bankName ||
          resolvedBankName,
      );
      const validBin =
        bankBin && /^\d{6}$/.test(bankBin)
          ? bankBin
          : matchedCatalogApp?.vietQrBin && /^\d{6}$/.test(matchedCatalogApp.vietQrBin)
            ? matchedCatalogApp.vietQrBin
            : undefined;

      // Resolve BE vietqrProviderId ONLY when BE provider actually has a matching 6-digit binCode
      let resolvedVietqrProviderId: string | undefined;
      if (validBin || resolvedBankName) {
        try {
          let providers = providersCacheRef.current;
          if (!providers) {
            const providersRes = await providerService.list();
            providers = providersRes.data ?? [];
            providersCacheRef.current = providers;
          }
          const byBin = validBin
            ? providers.find(
                (p) => p.binCode?.trim() === validBin && /^\d{6}$/.test(p.binCode.trim()),
              )
            : undefined;
          const normalizedBankName = resolvedBankName.trim().toLowerCase();
          const byName =
            !byBin && normalizedBankName
              ? providers.find(
                  (p) =>
                    p.binCode &&
                    /^\d{6}$/.test(p.binCode.trim()) &&
                    (p.shortName?.trim().toLowerCase() === normalizedBankName ||
                      p.code?.trim().toLowerCase() === normalizedBankName ||
                      p.fullName?.trim().toLowerCase() === normalizedBankName ||
                      p.fullName?.trim().toLowerCase().includes(normalizedBankName)),
                )
              : undefined;
          resolvedVietqrProviderId = (byBin ?? byName)?.id;
        } catch (err) {
          if (__DEV__) {
            console.warn('[CreateSplit] Failed to resolve VietQR provider:', err);
          }
        }
      }

      // Resolve BE receivingWalletId.
      // IMPORTANT: BE SplitBillServiceImpl.resolveBankBin checks receivingWallet.provider.binCode BEFORE request.vietqrBankBin.
      // When resolvedVietqrProviderId is undefined (e.g. MoMo 971025 / ZaloPay 971101), we must pick a BE wallet
      // whose provider.binCode is blank/null so BE uses request.vietqrBankBin!
      let beWallets: WalletResponse[] = [];
      try {
        const beWalletsRes = await walletService.list();
        beWallets = (beWalletsRes.data?.wallets ?? []).filter((w) => !w.isArchived);
      } catch (err) {
        showBeError('Không lấy được ví trên máy chủ', err);
        return;
      }

      let backendWallet: WalletResponse | undefined =
        selectedWalletObj && isUuid(selectedWalletObj.id)
          ? beWallets.find((w) => w.id === selectedWalletObj.id)
          : undefined;
      let resolvedBackendWalletId: string | undefined = backendWallet?.id;

      const needsNullBinWallet = !resolvedVietqrProviderId && Boolean(validBin);
      const hasWalletBinConflict =
        needsNullBinWallet &&
        Boolean(backendWallet?.provider?.binCode && /^\d{6}$/.test(backendWallet.provider.binCode.trim()));

      if (!resolvedBackendWalletId || hasWalletBinConflict) {
        const beReceivingWallets = beWallets.filter(
          (w) => w.type === 'BANK' || w.type === 'E_WALLET',
        );
        const nullBinWallets = beWallets.filter(
          (w) => !w.provider?.binCode || !w.provider.binCode.trim(),
        );

        const matched = needsNullBinWallet
          ? (selectedWalletObj
              ? nullBinWallets.find(
                  (w) => w.name.trim().toLowerCase() === selectedWalletObj.name.trim().toLowerCase(),
                )
              : undefined) ??
            nullBinWallets.find((w) => w.type === 'E_WALLET') ??
            nullBinWallets.find((w) => w.type === 'CASH') ??
            nullBinWallets[0]
          : (selectedWalletObj
              ? beReceivingWallets.find(
                  (w) => w.name.trim().toLowerCase() === selectedWalletObj.name.trim().toLowerCase(),
                ) ??
                beWallets.find(
                  (w) => w.name.trim().toLowerCase() === selectedWalletObj.name.trim().toLowerCase(),
                )
              : undefined) ??
            beReceivingWallets.find((w) => w.isDefault) ??
            beReceivingWallets[0] ??
            beWallets.find((w) => w.isDefault) ??
            beWallets[0];

        if (matched) {
          backendWallet = matched;
          resolvedBackendWalletId = matched.id;
        } else {
          try {
            const createdBeWallet = (
              await walletService.create({
                name: resolvedWalletName.slice(0, 100),
                type: 'CASH',
                balance: selectedWalletObj?.balance ?? 0,
                isDefault: beWallets.length === 0,
              })
            ).data;
            backendWallet = createdBeWallet;
            resolvedBackendWalletId = createdBeWallet?.id;
          } catch (err) {
            showBeError('Không tạo được ví trên máy chủ', err);
            return;
          }
        }
      }

      if (!resolvedBackendWalletId) {
        Alert.alert(
          'Không lấy được ví trên máy chủ',
          'Không xác định được UUID ví nhận tiền từ máy chủ. Vui lòng thử lại.',
        );
        return;
      }

      // Step B: Build CreateSplitBillRequest matching live BE OpenAPI spec
      const participants = computedMembers.map((member) => ({
        name: member.name.slice(0, 100),
        isHost: member.isHost,
        amountOwed: member.amount,
      }));
      const participantIndexById = new Map(
        computedMembers.map((member, index) => [member.id, index]),
      );
      const effectiveValidBin =
        validBin ??
        (backendWallet?.provider?.binCode && /^\d{6}$/.test(backendWallet.provider.binCode)
          ? backendWallet.provider.binCode
          : undefined);

      const trimmedLocation = location.trim();
      const trimmedAddress = locationAddress.trim();
      const itemizedPayload =
        splitMode === 'itemized'
          ? dishes
              .map((dish) => ({
                name: dish.name.slice(0, 150),
                quantity: 1,
                unitPrice: dish.price,
                sharedParticipantIndexes: dish.memberIds
                  .map((memberId) => participantIndexById.get(memberId))
                  .filter((index): index is number => index !== undefined),
              }))
              .filter((item) => item.sharedParticipantIndexes.length > 0)
          : undefined;

      const request: CreateSplitBillRequest = {
        receivingWalletId: resolvedBackendWalletId,
        title: title.trim().slice(0, 200),
        totalAmount: finalTotal,
        splitMethod: splitMode === 'equal' ? 'EQUAL' : splitMode === 'itemized' ? 'BY_ITEM' : 'CUSTOM',
        eventDate: new Date(`${dateKey}T${time}:00`).toISOString(),
        ...(trimmedLocation ? { locationName: trimmedLocation.slice(0, 200) } : {}),
        ...(trimmedAddress ? { locationAddress: trimmedAddress.slice(0, 300) } : {}),
        ...(latitude !== null && longitude !== null ? { latitude, longitude } : {}),
        ...(resolvedVietqrProviderId ? { vietqrProviderId: resolvedVietqrProviderId } : {}),
        ...(effectiveValidBin ? { vietqrBankBin: effectiveValidBin.slice(0, 20) } : {}),
        vietqrAccountNo: resolvedAccountNo.slice(0, 50),
        vietqrAccountName: resolvedAccountName.slice(0, 100),
        vietqrTransferMessage: resolvedTemplate.slice(0, 100),
        autoBalanceHost: splitMode === 'equal',
        recordHostExpense: false,
        participants,
        ...(itemizedPayload && itemizedPayload.length > 0 ? { items: itemizedPayload } : {}),
      };

      // Step C: Call BE POST /api/v1/split-bills
      let remoteBill: Awaited<ReturnType<typeof splitService.create>>['data'] | undefined;
      try {
        remoteBill = (await splitService.create(request)).data;
      } catch (err) {
        showBeError('Máy chủ từ chối tạo hoá đơn', err);
        return;
      }

      const publicUrl = buildPublicBillUrl(remoteBill?.shareToken, remoteBill?.id);
      if (!remoteBill?.id || !isValidRealShareToken(remoteBill?.shareToken, remoteBill.id) || !publicUrl) {
        Alert.alert(
          'Máy chủ không trả về đường dẫn hoá đơn hợp lệ',
          JSON.stringify(remoteBill ?? null).slice(0, 1500),
        );
        return;
      }

      // Step D: Save locally using ONLY real BE IDs & shareToken
      const storeAddSplitBill = useFinanceStore.getState().addSplitBill;
      if (typeof storeAddSplitBill !== 'function') {
        Alert.alert('Vui lòng tải lại ứng dụng', 'Trạng thái lưu trữ chưa sẵn sàng.');
        return;
      }

      const mappedMembers = remoteBill.participants.map((p) => ({
        id: p.id,
        name: p.name,
        isHost: Boolean(p.isHost),
        amount: Math.round(p.amountOwed ?? 0),
        paid: Boolean(p.isHost) || (p.paymentStatus !== undefined && p.paymentStatus !== 'UNPAID'),
        paidAt: p.paidAt ?? (p.isHost ? new Date().toISOString() : null),
        paidMethod:
          p.paymentStatus === 'PAID_CASH'
            ? ('cash' as const)
            : p.isHost || p.paymentStatus === 'PAID_TRANSFER' || p.paymentStatus === 'PAID_BY_HOST'
              ? ('transfer' as const)
              : null,
        avatarUrl: p.avatarUrl ?? null,
        isAutoBalanced: p.isAutoBalanced,
        customNote: p.customNote ?? null,
      }));

      const hostMember = mappedMembers.find((m) => m.isHost);
      const created = await storeAddSplitBill({
        id: remoteBill.id,
        createdAt: remoteBill.createdAt,
        title: remoteBill.title || title.trim(),
        totalAmount: remoteBill.totalAmount ?? finalTotal,
        date: dateKey,
        time,
        location: remoteBill.locationName || trimmedLocation || t('split.noLocation'),
        locationAddress: remoteBill.locationAddress ?? (trimmedAddress || null),
        latitude: remoteBill.latitude ?? latitude,
        longitude: remoteBill.longitude ?? longitude,
        hostId: hostMember?.id ?? mappedMembers[0]?.id ?? 'host-1',
        isOwnerHost,
        mode: splitMode,
        members: mappedMembers,
        dishes: splitMode === 'itemized' ? dishes : [],
        bankName: remoteBill.vietqrBankName || resolvedBankName,
        bankBin: remoteBill.vietqrBankBin || effectiveValidBin,
        accountNumber: remoteBill.vietqrAccountNo || resolvedAccountNo,
        accountHolder: remoteBill.vietqrAccountName || resolvedAccountName,
        transferNote: remoteBill.vietqrTransferMessage || resolvedTemplate,
        categoryId: selectedCategoryId,
        walletName: isOwnerHost && selectedWalletId !== 'manual' ? resolvedWalletName : undefined,
        receivingWalletId: remoteBill.receivingWallet?.id ?? resolvedBackendWalletId,
        shareToken: remoteBill.shareToken,
        status: remoteBill.status,
      });

      if (isOwnerHost && paidWalletObj && finalTotal > 0) {
        await addTransaction({
          type: 'expense',
          amount: finalTotal,
          categoryId: selectedCategoryId,
          walletName: paidWalletObj.name,
          note: title.trim(),
          date: dateKey,
          time,
        });
      }

      const summaryLines = [
        `Bill: ${created.title} (${formatVnd(created.totalAmount)})`,
        ...created.members
          .filter((participant) => !participant.isHost)
          .map((participant) => `• ${participant.name}: ${formatVnd(participant.amount)}`),
        `${created.bankName} - ${created.accountNumber} (${created.accountHolder})`,
        publicUrl,
      ].join('\n');

      await Clipboard.setStringAsync(summaryLines);
      setShowAmountKeypad(false);
      showToast({ type: 'success', message: t('split.savedToast') });
      router.replace({
        pathname: '/split-detail',
        params: { id: remoteBill.id, showQr: '1' },
      });
    } finally {
      setIsSavingBill(false);
    }
  };

  return (
    <View style={[styles.screen, { paddingTop: insets.top }]}>
      <KeyboardAvoidingView
        behavior="padding"
        enabled={!(step === 1 && showAmountKeypad)}
        style={styles.flexOne}
      >
        {/* Wizard Header */}
        <Pressable accessible={false} onPress={dismissInputs}>
          <View style={styles.wizardTopHeader}>
            <View style={styles.flexOne}>
              <Text style={styles.wizardMainTitle}>{t('split.step1Title')}</Text>
              <Text style={styles.wizardMainSub}>{t('split.subtitle')}</Text>
            </View>
            <Pressable
              onPress={() => router.back()}
              hitSlop={8}
              style={styles.cancelHeaderBtn}
            >
              <Text style={styles.cancelHeaderText}>{t('dateTime.cancel')}</Text>
            </Pressable>
          </View>
        </Pressable>

        <ScrollView
          ref={scrollViewRef}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={[
            styles.scrollContent,
            {
              flexGrow: 1,
              paddingHorizontal: horizontalPadding,
              paddingBottom:
                isKeyboardOpen || (step === 1 && showAmountKeypad)
                  ? 36
                  : Math.max(insets.bottom, 24),
            },
            isTablet && { maxWidth: maxContentWidth, alignSelf: 'center', width: '100%' },
          ]}
          keyboardShouldPersistTaps="handled"
        >
          <Pressable
            accessible={false}
            style={{ flexGrow: 1 }}
            onPress={dismissInputs}
          >
          {/* Bill Summary Mini-Card on Steps 2-4 */}
          {step >= 2 ? (
            <View style={styles.billSummaryBanner}>
              <View style={styles.flexOne}>
                <Text style={styles.billBannerTitle} numberOfLines={1}>
                  {title || t('split.step1Title')}
                </Text>
                <Text style={styles.billBannerSub} numberOfLines={1}>
                  {getFriendlyDateLabel(dateKey, time, i18n.language)}
                </Text>
              </View>
              <View style={styles.billBannerRight}>
                <Text style={styles.billBannerAmount}>
                  {formatVnd(totalAmount, currentCurrency, i18n.language)}
                </Text>
                <Text style={styles.billBannerMembers}>
                  {t('split.peopleCount', { count: members.length })}
                </Text>
              </View>
            </View>
          ) : null}

          {/* Stepper Card */}
          <View style={styles.stepperCard}>
            <View style={styles.stepperTopRow}>
              <View style={styles.flexOne}>
                <Text style={styles.stepperTitle}>
                  {(Array.isArray(stepTitles) ? stepTitles[step - 1] : '') ||
                    t('split.wizardTitle')}
                </Text>
                <Text style={styles.stepperSubtitle} numberOfLines={1}>
                  {Array.isArray(stepSubtitles) ? stepSubtitles[step - 1] : ''}
                </Text>
              </View>
              <View style={styles.stepPillBadge}>
                <Text style={styles.stepPillBadgeText}>{t('split.stepOf', { step })}</Text>
              </View>
            </View>

            <View style={styles.stepperTrackContainer}>
              <View style={styles.stepperRailBg}>
                <Animated.View style={[styles.stepperRailFill, progressFillStyle]} />
              </View>
              <View style={styles.progressStepsRow}>
                {(Array.isArray(stepLabels) ? stepLabels : []).map((label, idx) => {
                  const stepNum = (idx + 1) as 1 | 2 | 3 | 4;
                  const completed = step > stepNum;
                  const active = step === stepNum;
                  const canJumpBack = completed;
                  const iconColor = active ? '#FFFFFF' : '#9CA3AF';
                  const stepIcon =
                    stepNum === 1 ? (
                      <Receipt size={13} color={iconColor} strokeWidth={2.3} />
                    ) : stepNum === 2 ? (
                      <Users size={13} color={iconColor} strokeWidth={2.3} />
                    ) : stepNum === 3 ? (
                      <SlidersHorizontal size={13} color={iconColor} strokeWidth={2.3} />
                    ) : (
                      <QrCode size={13} color={iconColor} strokeWidth={2.3} />
                    );
                  return (
                    <Pressable
                      key={label}
                      disabled={!canJumpBack}
                      onPress={() => {
                        if (!canJumpBack) return;
                        dismissInputs();
                        setStep(stepNum);
                      }}
                      style={styles.progressStepCol}
                    >
                      <View
                        style={[
                          styles.progressNodeSlot,
                          active && styles.progressNodeHalo,
                        ]}
                      >
                        <View
                          style={[
                            styles.progressStepCircle,
                            completed
                              ? styles.progressCircleDone
                              : active
                                ? styles.progressCircleActive
                                : styles.progressCircleIdle,
                          ]}
                        >
                          {completed ? (
                            <Check size={14} color="#FFFFFF" strokeWidth={3} />
                          ) : (
                            stepIcon
                          )}
                        </View>
                      </View>
                      <Text
                        style={[
                          styles.progressLabel,
                          completed
                            ? styles.progressLabelDone
                            : active
                              ? styles.progressLabelActive
                              : styles.progressLabelIdle,
                        ]}
                        numberOfLines={1}
                      >
                        {label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>
          </View>

          {/* STEP 1: Thông tin */}
          {step === 1 ? (
            <>
              <View style={styles.card}>
                <View style={styles.labelRow}>
                  <Text style={styles.fieldLabel}>{t('split.totalAmountLabel')}</Text>
                  <View style={styles.requiredPill}>
                    <Text style={styles.requiredBadge}>{t('split.required')}</Text>
                  </View>
                </View>
                <Pressable
                  onPress={(e) => {
                    e.stopPropagation();
                    Keyboard.dismiss();
                    setShowAmountKeypad(true);
                  }}
                  style={[
                    styles.bigAmountWrap,
                    showAmountKeypad && styles.bigAmountWrapActive,
                  ]}
                  accessibilityRole="button"
                  accessibilityLabel={t('split.totalAmountLabel')}
                >
                  <Text
                    style={[
                      styles.bigAmountInput,
                      !totalDigits && styles.bigAmountPlaceholder,
                    ]}
                    numberOfLines={1}
                    adjustsFontSizeToFit
                  >
                    {totalDigits ? formatNumberDots(totalDigits, i18n.language) : '0'}
                  </Text>
                  <Text style={styles.bigAmountCurrency}>{currencySymbol}</Text>
                  {totalDigits.length > 0 ? (
                    <Pressable
                      onPress={(e) => {
                        e.stopPropagation();
                        setTotalDigits('');
                      }}
                      hitSlop={8}
                      style={styles.clearIconBtn}
                    >
                      <Delete size={16} color="#6B7280" />
                    </Pressable>
                  ) : null}
                </Pressable>

                <Text style={styles.fieldLabel}>{t('split.eventNameLabel')}</Text>
                <View style={styles.inputWithClear}>
                  <TextInput
                    style={styles.inputFlex}
                    placeholder={t('split.eventNamePlaceholder')}
                    placeholderTextColor="#9CA3AF"
                    value={title}
                    onFocus={() => setShowAmountKeypad(false)}
                    onChangeText={setTitle}
                  />
                  {title.length > 0 ? (
                    <Pressable
                      onPress={() => setTitle('')}
                      hitSlop={8}
                      style={styles.clearIconBtn}
                    >
                      <Delete size={15} color="#6B7280" />
                    </Pressable>
                  ) : null}
                </View>

                <Text style={styles.subFieldLabel}>{t('split.quickSuggestions')}</Text>
                <View style={styles.quickChipsRow}>
                  {(Array.isArray(quickTitles) ? quickTitles : []).map((chip, idx) => {
                    const palette = QUICK_CHIP_COLORS[idx % QUICK_CHIP_COLORS.length];
                    return (
                      <Pressable
                        key={chip}
                        onPress={() => {
                          dismissInputs();
                          setTitle(chip);
                        }}
                        style={[
                          styles.quickChip,
                          {
                            backgroundColor: palette.bg,
                            borderColor: palette.border,
                          },
                        ]}
                      >
                        <Text style={[styles.quickChipText, { color: palette.text }]}>
                          {chip}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>

                <Dropdown
                  label={t('split.categoryLabel')}
                  placeholder={t('split.categoryPlaceholder')}
                  value={selectedCategoryId}
                  options={categoryDropdownOptions}
                  onOpenChange={(open) => {
                    if (open) dismissInputs();
                  }}
                  onChange={(val) => {
                    dismissInputs();
                    setSelectedCategoryId(val);
                  }}
                  className="mt-1"
                />

                <Pressable
                  onPress={() => {
                    dismissInputs();
                    setShowDateModal(true);
                  }}
                  style={styles.infoSelectorCard}
                >
                  <View style={styles.infoIconBox}>
                    <Calendar size={16} color="#FF6B35" />
                  </View>
                  <View style={styles.flexOne}>
                    <Text style={styles.infoSelectorLabel}>{t('split.timeLabel')}</Text>
                    <Text style={styles.selectorText} numberOfLines={1}>
                      {getFriendlyDateLabel(dateKey, time, i18n.language)}
                    </Text>
                  </View>
                  <ChevronRight size={16} color="#9CA3AF" />
                </Pressable>

                <View style={styles.infoSelectorCard}>
                  <View style={[styles.infoIconBox, { backgroundColor: '#EFF6FF' }]}>
                    <MapPin size={16} color="#0284C7" />
                  </View>
                  <View style={styles.flexOne}>
                    <Text style={styles.infoSelectorLabel}>{t('split.locationLabel')}</Text>
                    <TextInput
                      style={styles.inlineLocationInput}
                      placeholder={
                        isLocating
                          ? 'Đang lấy vị trí GPS...'
                          : t('split.locationPlaceholder')
                      }
                      placeholderTextColor="#9CA3AF"
                      value={location}
                      onFocus={() => setShowAmountKeypad(false)}
                      onChangeText={setLocation}
                    />
                    {locationAddress ? (
                      <Text style={styles.gpsAddressHint} numberOfLines={1}>
                        📍 {locationAddress}
                      </Text>
                    ) : null}
                  </View>
                  <Pressable
                    onPress={() => void handleDetectLocation(false)}
                    disabled={isLocating}
                    hitSlop={8}
                    style={styles.gpsActionBtn}
                    accessibilityRole="button"
                    accessibilityLabel="Lấy vị trí hiện tại"
                  >
                    {isLocating ? (
                      <ActivityIndicator size="small" color="#0284C7" />
                    ) : (
                      <LocateFixed size={16} color="#0284C7" />
                    )}
                  </Pressable>
                </View>

                <Text style={styles.fieldLabel}>{t('split.hostLabel')}</Text>
                <View style={styles.payerToggleRow}>
                  <Pressable
                    onPress={() => applyPayerTypeChange('me')}
                    style={[
                      styles.payerOptionPill,
                      payerType === 'me' && styles.payerOptionPillActive,
                    ]}
                  >
                    <Text
                      style={[
                        styles.payerOptionText,
                        payerType === 'me' && styles.payerOptionTextActive,
                      ]}
                      numberOfLines={1}
                    >
                      {t('split.payerMeOption')}
                    </Text>
                  </Pressable>
                  <Pressable
                    onPress={() => applyPayerTypeChange('other')}
                    style={[
                      styles.payerOptionPill,
                      payerType === 'other' && styles.payerOptionPillActive,
                    ]}
                  >
                    <Text
                      style={[
                        styles.payerOptionText,
                        payerType === 'other' && styles.payerOptionTextActive,
                      ]}
                      numberOfLines={1}
                    >
                      {t('split.payerOtherOption')}
                    </Text>
                  </Pressable>
                </View>

                {payerType === 'me' ? (
                  <View style={styles.hostCard}>
                    <View style={styles.hostAvatarWrap}>
                      <Image
                        source={MIU_MIU_AVATAR}
                        style={{ width: 34, height: 34 }}
                        contentFit="contain"
                        cachePolicy="memory-disk"
                      />
                    </View>
                    <View style={styles.flexOne}>
                      <View style={styles.memberNameRow}>
                        <TextInput
                          style={styles.hostNameInput}
                          placeholder={t('split.hostPlaceholder')}
                          placeholderTextColor="#9CA3AF"
                          value={hostName}
                          onFocus={() => setShowAmountKeypad(false)}
                          onChangeText={setHostName}
                        />
                      </View>
                      <Text style={styles.hostSubText}>{t('split.payerMeSub')}</Text>
                    </View>
                    <CheckCircle2 size={20} color="#10B981" />
                  </View>
                ) : (
                  <View style={styles.otherPayerCard}>
                    <View style={styles.otherPayerHeader}>
                      <View style={styles.otherPayerIconWrap}>
                        <User size={18} color="#FF6B35" />
                      </View>
                      <View style={styles.flexOne}>
                        <Text style={styles.otherPayerLabel}>
                          {t('split.otherPayerNameLabel')}
                        </Text>
                        <Text style={styles.otherPayerHint}>
                          {t('split.otherPayerNextHint')}
                        </Text>
                      </View>
                    </View>
                    <TextInput
                      style={styles.otherPayerInput}
                      placeholder={t('split.otherPayerNamePlaceholder')}
                      placeholderTextColor="#9CA3AF"
                      value={otherPayerName}
                      onFocus={() => setShowAmountKeypad(false)}
                      onChangeText={setOtherPayerName}
                    />
                  </View>
                )}
              </View>

              <View style={styles.tipSpacer}>
                <MiuMiuTip content={t('split.tipStep1')} />
              </View>

              <View style={styles.wizardBottomBar}>
                <Pressable
                  onPress={() => router.back()}
                  style={styles.circleBackBtn}
                  accessibilityRole="button"
                >
                  <ArrowLeft size={18} color="#374151" />
                </Pressable>
                <Pressable onPress={handleGoStep2} style={styles.pillPrimaryBtn}>
                  <Text style={styles.primaryBtnText}>
                    {t('split.nextAddFriends').replace(' →', '')}
                  </Text>
                  <ArrowRight size={17} color="#FFFFFF" strokeWidth={2.5} />
                </Pressable>
              </View>
            </>
          ) : null}

          {/* STEP 2: Thành viên */}
          {step === 2 ? (
            <>
              <View
                style={styles.card}
                onLayout={(e) => {
                  step2CardYRef.current = e.nativeEvent.layout.y;
                }}
              >
                <View style={styles.sectionHeaderRow}>
                  <View style={styles.sectionTitleWithDot}>
                    <Text style={styles.cardHeading}>
                      {t('split.memberListTitle', { count: members.length })}
                    </Text>
                    <View style={styles.orangeDot} />
                  </View>
                  <Pressable
                    onPress={() => setShowAddMemberCard((v) => !v)}
                    hitSlop={8}
                    style={styles.inlineLinkBtn}
                  >
                    <UserPlus size={14} color="#FF6B35" />
                    <Text style={styles.inlineLinkText}>{t('common.add')}</Text>
                  </Pressable>
                </View>

                <View style={styles.memberList}>
                  {computedMembers.map((m, idx) => (
                    <View
                      key={m.id}
                      style={[
                        styles.memberCardRow,
                        m.isHost && styles.memberCardHostBorder,
                      ]}
                    >
                      <View style={styles.memberLeft}>
                        <View
                          style={[
                            styles.memberAvatar,
                            { backgroundColor: getMemberAvatarColor(m.isHost, idx) },
                          ]}
                        >
                          <Text style={styles.memberAvatarText}>
                            {m.name.charAt(0).toUpperCase()}
                          </Text>
                        </View>
                        <View style={styles.flexOne}>
                          <View style={styles.memberNameRow}>
                            <Text style={styles.memberName} numberOfLines={1}>
                              {m.name}
                            </Text>
                          </View>
                          <Text style={styles.memberRole}>
                            {m.isHost ? t('split.paidHost') : t('split.memberRole')}
                          </Text>
                        </View>
                      </View>

                      {!m.isHost ? (
                        <Pressable
                          onPress={() => handleRemoveMember(m.id)}
                          hitSlop={8}
                          style={styles.removeBtn}
                        >
                          <Trash2 size={16} color="#EF4444" />
                        </Pressable>
                      ) : null}
                    </View>
                  ))}
                </View>

                {showAddMemberCard ? (
                  <View
                    style={styles.addFriendCard}
                    onLayout={(e) => {
                      addFriendCardYRef.current = e.nativeEvent.layout.y;
                    }}
                  >
                    <View style={styles.addFriendHeader}>
                      <UserPlus size={15} color="#FF6B35" />
                      <Text style={styles.addFriendTitle}>{t('split.newFriendTitle')}</Text>
                    </View>
                    <TextInput
                      ref={addFriendInputRef}
                      style={styles.addFriendInput}
                      placeholder={t('split.addFriendPlaceholder')}
                      placeholderTextColor="#9CA3AF"
                      value={newMemberName}
                      onChangeText={setNewMemberName}
                      multiline
                      textAlignVertical="top"
                      blurOnSubmit={false}
                      returnKeyType="default"
                      onFocus={scrollToAddFriendCard}
                      onContentSizeChange={() => {
                        if (isKeyboardOpen) {
                          scrollToAddFriendCard();
                        }
                      }}
                    />
                    <View style={styles.addFriendActions}>
                      <Pressable
                        onPress={() => {
                          Keyboard.dismiss();
                          setNewMemberName('');
                          setShowAddMemberCard(false);
                        }}
                        style={styles.addFriendCancelBtn}
                      >
                        <Text style={styles.addFriendCancelText}>{t('dateTime.cancel')}</Text>
                      </Pressable>
                      <Pressable
                        onPress={(e) => {
                          e.stopPropagation();
                          handleAddMember();
                        }}
                        style={styles.addFriendConfirmBtn}
                      >
                        <Plus size={15} color="#FFFFFF" strokeWidth={2.6} />
                        <Text style={styles.addFriendConfirmText}>
                          {t('split.addToBillBtn', {
                            defaultValue: isVietnamese ? 'Thêm' : 'Add',
                          })}
                        </Text>
                      </Pressable>
                    </View>
                  </View>
                ) : null}
              </View>

              <View style={styles.tipSpacer}>
                <MiuMiuTip
                  content={t('split.tipStep2', {
                    count: members.length,
                  })}
                />
              </View>

              <View style={styles.wizardBottomBar}>
                <Pressable
                  onPress={() => {
                    dismissInputs();
                    setStep(1);
                  }}
                  style={styles.circleBackBtn}
                  accessibilityRole="button"
                >
                  <ArrowLeft size={18} color="#374151" />
                </Pressable>
                <Pressable
                  onPress={() => {
                    dismissInputs();
                    if (members.length < 2) {
                      showToast({
                        type: 'error',
                        message: t('split.minMembersError'),
                      });
                      return;
                    }
                    setStep(3);
                  }}
                  style={styles.pillPrimaryBtn}
                >
                  <Text style={styles.primaryBtnText}>
                    {t('split.nextChooseMode').replace(' →', '')}
                  </Text>
                  <ArrowRight size={17} color="#FFFFFF" strokeWidth={2.5} />
                </Pressable>
              </View>
            </>
          ) : null}

          {/* STEP 3: Cách chia */}
          {step === 3 ? (
            <>
              <View style={styles.card}>
                <Text style={styles.cardHeading}>{t('split.modeTitle')}</Text>
                <Text style={styles.cardSub}>{t('split.modeSub')}</Text>

                <View style={styles.modeTabs}>
                  {(
                    [
                      { key: 'equal', label: t('split.modeEqual') },
                      { key: 'itemized', label: t('split.modeItemized') },
                      { key: 'custom', label: t('split.modeCustom') },
                    ] as const
                  ).map((m) => (
                    <Pressable
                      key={m.key}
                      onPress={() => {
                        dismissInputs();
                        setSplitMode(m.key);
                      }}
                      style={[
                        styles.modeTab,
                        splitMode === m.key && styles.modeTabActive,
                      ]}
                    >
                      <Text
                        style={[
                          styles.modeTabText,
                          splitMode === m.key && styles.modeTabTextActive,
                        ]}
                      >
                        {m.label}
                      </Text>
                    </Pressable>
                  ))}
                </View>

                {splitMode === 'equal' ? (
                  <View style={styles.formulaBox}>
                    <View style={styles.formulaLeft}>
                      <View style={styles.formulaIconBox}>
                        <Sparkles size={18} color="#FFFFFF" />
                      </View>
                      <View style={styles.flexOne}>
                        <Text style={styles.formulaLabel}>{t('split.equalFormulaLabel')}</Text>
                        <Text style={styles.formulaMath}>
                          {formatVnd(totalAmount, currentCurrency, i18n.language)} ÷{' '}
                          {t('split.peopleCount', { count: members.length })}
                        </Text>
                      </View>
                    </View>
                    <View style={styles.formulaRight}>
                      <Text style={styles.formulaResult}>
                        {formatVnd(
                          Math.floor(totalAmount / Math.max(1, members.length)),
                          currentCurrency,
                          i18n.language,
                        )}
                      </Text>
                      <Text style={styles.formulaPerPerson}>{t('split.perPerson')}</Text>
                    </View>
                  </View>
                ) : null}

                {splitMode === 'itemized' ? (
                  <View style={styles.itemizedBox}>
                    <View style={styles.sectionHeaderRow}>
                      <View style={styles.sectionTitleWithDot}>
                        <Text style={styles.subSectionTitle}>
                          {t('split.dishesTitle', { count: dishes.length })}
                        </Text>
                        <View style={styles.orangeDot} />
                      </View>
                      <Pressable
                        onPress={() => setShowAddDishForm((v) => !v)}
                        style={styles.addDishPillBtn}
                      >
                        <Plus size={13} color="#FFFFFF" strokeWidth={2.8} />
                        <Text style={styles.addDishPillText}>
                          {t('split.addDishShort')}
                        </Text>
                      </Pressable>
                    </View>

                    {showAddDishForm ? (
                      <View style={styles.addDishCard}>
                        <TextInput
                          style={styles.input}
                          placeholder={t('split.dishNamePlaceholder')}
                          placeholderTextColor="#9CA3AF"
                          value={dishName}
                          onChangeText={setDishName}
                        />
                        <TextInput
                          style={styles.input}
                          placeholder={t('split.dishPricePlaceholder')}
                          placeholderTextColor="#9CA3AF"
                          keyboardType="numeric"
                          value={
                            dishPriceDigits
                              ? formatNumberDots(dishPriceDigits, i18n.language)
                              : ''
                          }
                          onChangeText={(val) =>
                            setDishPriceDigits(val.replace(/[^0-9]/g, ''))
                          }
                        />
                        <View style={styles.labelRow}>
                          <Text style={styles.subFieldLabel}>{t('split.whoShared')}</Text>
                          <Pressable
                            onPress={() => setDishMemberIds(members.map((m) => m.id))}
                            hitSlop={6}
                          >
                            <Text style={styles.selectAllLink}>
                              {t('split.selectAllMembers', { count: members.length })}
                            </Text>
                          </Pressable>
                        </View>
                        <View style={styles.quickChipsRow}>
                          {members.map((m) => {
                            const selected = dishMemberIds.includes(m.id);
                            return (
                              <Pressable
                                key={m.id}
                                onPress={() =>
                                  setDishMemberIds((prev) =>
                                    prev.includes(m.id)
                                      ? prev.filter((id) => id !== m.id)
                                      : [...prev, m.id],
                                  )
                                }
                                style={[
                                  styles.quickChip,
                                  selected && styles.quickChipActive,
                                ]}
                              >
                                <Text
                                  style={[
                                    styles.quickChipText,
                                    selected && styles.quickChipTextActive,
                                  ]}
                                >
                                  {m.name}
                                </Text>
                              </Pressable>
                            );
                          })}
                        </View>

                        <Pressable onPress={handleAddDish} style={styles.addDishBtn}>
                          <Plus size={15} color="#FF6B35" />
                          <Text style={styles.addDishText}>{t('split.addDishBtn')}</Text>
                        </Pressable>
                      </View>
                    ) : null}

                    {dishes.map((d) => (
                      <View key={d.id} style={styles.dishCard}>
                        <View style={styles.dishCardTop}>
                          <View style={styles.flexOne}>
                            <Text style={styles.dishName}>{d.name}</Text>
                            <Text style={styles.dishMembersMeta}>
                              {t('split.dishMembersCount', { count: d.memberIds.length })}
                            </Text>
                          </View>
                          <Text style={styles.dishPrice}>
                            {formatVnd(d.price, currentCurrency, i18n.language)}
                          </Text>
                          <Pressable
                            onPress={() => handleRemoveDish(d.id)}
                            hitSlop={8}
                            style={styles.dishRemoveBtn}
                          >
                            <Trash2 size={14} color="#EF4444" />
                          </Pressable>
                        </View>
                        <View style={styles.dishMemberTags}>
                          {d.memberIds.map((mid, idx) => {
                            const mem = members.find((m) => m.id === mid);
                            if (!mem) return null;
                            const c = MEMBER_CHIP_COLORS[idx % MEMBER_CHIP_COLORS.length];
                            return (
                              <View
                                key={mid}
                                style={[styles.dishMemberChip, { backgroundColor: c.bg }]}
                              >
                                <View
                                  style={[styles.dishMemberDot, { backgroundColor: c.dot }]}
                                />
                                <Text style={[styles.dishMemberChipText, { color: c.text }]}>
                                  {mem.name}
                                </Text>
                              </View>
                            );
                          })}
                        </View>
                      </View>
                    ))}
                  </View>
                ) : null}

                {splitMode === 'custom' ? (
                  <View style={styles.sectionHeaderRow}>
                    <View style={styles.sectionTitleWithDot}>
                      <Text style={styles.subSectionTitle}>
                        {t('split.memberListTitle', { count: members.length })}
                      </Text>
                      <View style={styles.orangeDot} />
                    </View>
                  </View>
                ) : (
                  <Text style={styles.subFieldLabel}>{t('split.whoSplitsThis')}</Text>
                )}

                {/* Preview per member */}
                <View style={styles.memberPreviewList}>
                  {computedMembers.map((m, idx) => (
                    <View
                      key={m.id}
                      style={[
                        styles.memberPreviewRow,
                        m.isHost && styles.memberPreviewHostRow,
                      ]}
                    >
                      <View style={styles.memberPreviewLeft}>
                        <View
                          style={[
                            styles.miniAvatar,
                            { backgroundColor: getMemberAvatarColor(m.isHost, idx) },
                          ]}
                        >
                          <Text style={styles.miniAvatarText}>
                            {m.name.charAt(0).toUpperCase()}
                          </Text>
                        </View>
                        <View style={styles.flexOne}>
                          <Text style={styles.memberName} numberOfLines={1}>
                            {m.name}
                          </Text>
                          {m.isHost ? (
                            <Text style={styles.memberRole}>{t('split.paidHost')}</Text>
                          ) : null}
                        </View>
                      </View>
                      {splitMode === 'custom' ? (
                        <View style={styles.customAmountBox}>
                          <TextInput
                            style={styles.customAmountInput}
                            keyboardType="numeric"
                            placeholder="0"
                            value={
                              customAmounts[m.id]
                                ? formatNumberDots(customAmounts[m.id], i18n.language)
                                : ''
                            }
                            onChangeText={(val) =>
                              setCustomAmounts((prev) => ({
                                ...prev,
                                [m.id]: val.replace(/[^0-9]/g, ''),
                              }))
                            }
                          />
                          <Text style={styles.customAmountCurrency}>{currencySymbol}</Text>
                        </View>
                      ) : (
                        <Text style={styles.memberShareAmount}>
                          {formatVnd(m.amount, currentCurrency, i18n.language)}
                        </Text>
                      )}
                    </View>
                  ))}
                </View>

                {splitMode === 'custom' ? (
                  <View
                    style={[
                      styles.customStatusPill,
                      allocatedSum === totalAmount
                        ? styles.customStatusMatch
                        : styles.customStatusDiff,
                    ]}
                  >
                    <Text
                      style={[
                        styles.customDiffText,
                        allocatedSum === totalAmount
                          ? styles.customDiffMatchText
                          : styles.customDiffWarnText,
                      ]}
                    >
                      {allocatedSum === totalAmount
                        ? t('split.customMatched', {
                            total: formatVnd(totalAmount, currentCurrency, i18n.language),
                          })
                        : allocatedSum < totalAmount
                          ? t('split.customRemaining', {
                              amount: formatVnd(
                                totalAmount - allocatedSum,
                                currentCurrency,
                                i18n.language,
                              ),
                            })
                          : t('split.customExceeded', {
                              amount: formatVnd(
                                allocatedSum - totalAmount,
                                currentCurrency,
                                i18n.language,
                              ),
                            })}
                    </Text>
                  </View>
                ) : null}
              </View>

              <View style={styles.tipSpacer}>
                <MiuMiuTip
                  content={
                    splitMode === 'equal'
                      ? t('split.tipStep3Equal')
                      : splitMode === 'itemized'
                        ? t('split.tipStep3Itemized')
                        : t('split.tipStep3Custom', {
                            total: formatVnd(totalAmount, currentCurrency, i18n.language),
                          })
                  }
                />
              </View>

              <View style={styles.wizardBottomBar}>
                <Pressable
                  onPress={() => {
                    dismissInputs();
                    setStep(2);
                  }}
                  style={styles.circleBackBtn}
                  accessibilityRole="button"
                >
                  <ArrowLeft size={18} color="#374151" />
                </Pressable>
                <Pressable
                  onPress={() => {
                    dismissInputs();
                    setStep(4);
                  }}
                  style={styles.pillPrimaryBtn}
                >
                  <Text style={styles.primaryBtnText}>
                    {t('split.nextFinalize').replace(' →', '')}
                  </Text>
                  <ArrowRight size={17} color="#FFFFFF" strokeWidth={2.5} />
                </Pressable>
              </View>
            </>
          ) : null}

          {/* STEP 4: Chốt bill & VietQR */}
          {step === 4 ? (
            <>
              <View style={styles.card}>
                <View style={styles.sectionTitleWithDot}>
                  <Text style={styles.subSectionTitle}>
                    {t('split.memberListTitle', { count: computedMembers.length })}
                  </Text>
                  <View style={styles.orangeDot} />
                </View>

                <View style={styles.memberPreviewList}>
                  {computedMembers.map((m, idx) => (
                    <View
                      key={m.id}
                      style={[
                        styles.memberPreviewRow,
                        m.isHost && styles.memberPreviewHostRow,
                      ]}
                    >
                      <View style={styles.memberPreviewLeft}>
                        <View
                          style={[
                            styles.miniAvatar,
                            { backgroundColor: getMemberAvatarColor(m.isHost, idx) },
                          ]}
                        >
                          <Text style={styles.miniAvatarText}>
                            {m.name.charAt(0).toUpperCase()}
                          </Text>
                        </View>
                        <View style={styles.flexOne}>
                          <Text style={styles.memberName} numberOfLines={1}>
                            {m.name}
                          </Text>
                          {m.isHost ? (
                            <Text style={styles.memberRole}>{t('split.paidHost')}</Text>
                          ) : null}
                        </View>
                      </View>
                      <Text style={styles.memberShareAmount}>
                        {formatVnd(m.amount, currentCurrency, i18n.language)}
                      </Text>
                    </View>
                  ))}
                </View>

                <View style={styles.vietQrBox}>
                  <View style={styles.vietQrHeader}>
                    <View style={styles.receivingHeaderIcon}>
                      <Landmark size={16} color="#FF6B35" />
                    </View>
                    <Text style={styles.vietQrTitle}>
                      {t('split.receivingSectionTitle')}
                    </Text>
                  </View>

                  {payerType === 'me' && wallets.length > 0 ? (
                    <View style={{ marginBottom: 12 }}>
                      <Dropdown
                        label="Nguồn tiền đã dùng để trả trước"
                        placeholder="Chọn nguồn tiền đã trả"
                        value={paidWalletId}
                        options={paidWalletOptions}
                        onChange={(val) => setPaidWalletId(val)}
                      />
                    </View>
                  ) : null}

                  {payerType === 'me' && receivingWallets.length > 0 ? (
                    <View style={styles.sourceModeTabs}>
                      <Pressable
                        onPress={() => {
                          if (selectedWalletId !== 'manual') return;
                          setIsBankInfoFromQr(false);
                          setIsAccountHolderFromQr(false);
                          const nextWallet =
                            receivingWallets.find((w) => w.isDefault) ?? receivingWallets[0];
                          if (!nextWallet) return;
                          setSelectedWalletId(nextWallet.id);
                          const app =
                            findBankingAppByKey(
                              nextWallet.icon || nextWallet.linkedAppPackage,
                            ) ??
                            findBankingAppByKey(nextWallet.bankName) ??
                            findBankingAppByKey(nextWallet.name);
                          setBankName(nextWallet.bankName || nextWallet.name);
                          setBankBin(app?.vietQrBin || '');
                          setAccountNumber(nextWallet.accountNumber ?? '');
                          setAccountHolder(
                            (
                              nextWallet.accountHolder ||
                              user?.fullName ||
                              defaultHostName
                            ).toUpperCase(),
                          );
                          setIsEditingBankInfo(!nextWallet.accountNumber);
                        }}
                        style={[
                          styles.sourceModeTab,
                          selectedWalletId !== 'manual' && styles.sourceModeTabActive,
                        ]}
                      >
                        <Text
                          style={[
                            styles.sourceModeTabText,
                            selectedWalletId !== 'manual' &&
                              styles.sourceModeTabTextActive,
                          ]}
                        >
                          {t('split.sourceTabMine')}
                        </Text>
                      </Pressable>
                      <Pressable
                        onPress={() => {
                          setIsBankInfoFromQr(false);
                          setIsAccountHolderFromQr(false);
                          setSelectedWalletId('manual');
                          setIsEditingBankInfo(true);
                          setManualBankKey(null);
                          setBankName('');
                          setBankBin('');
                          setAccountNumber('');
                          setAccountHolder('');
                        }}
                        style={[
                          styles.sourceModeTab,
                          selectedWalletId === 'manual' && styles.sourceModeTabActive,
                        ]}
                      >
                        <Text
                          style={[
                            styles.sourceModeTabText,
                            selectedWalletId === 'manual' &&
                              styles.sourceModeTabTextActive,
                          ]}
                        >
                          {t('split.sourceTabOther')}
                        </Text>
                      </Pressable>
                    </View>
                  ) : null}

                  {payerType === 'me' && selectedWalletId !== 'manual' ? (
                    <>
                      <Dropdown
                        label="Nguồn tiền nhận tiền trả lại"
                        placeholder={t('split.receivingSourcePlaceholder')}
                        value={selectedWalletId}
                        options={receivingWalletOptions}
                        onChange={(val) => {
                          setSelectedWalletId(val);
                          if (val === 'manual') {
                            setIsEditingBankInfo(true);
                            setManualBankKey(null);
                            setBankName('');
                            setBankBin('');
                            setAccountNumber('');
                            setAccountHolder('');
                            return;
                          }
                          const chosen = receivingWallets.find((w) => w.id === val);
                          if (chosen) {
                            const app =
                              findBankingAppByKey(
                                chosen.icon || chosen.linkedAppPackage,
                              ) ??
                              findBankingAppByKey(chosen.bankName) ??
                              findBankingAppByKey(chosen.name);
                            setBankName(chosen.bankName || chosen.name);
                            setBankBin(app?.vietQrBin || '');
                            setAccountNumber(chosen.accountNumber ?? '');
                            setAccountHolder(
                              (
                                chosen.accountHolder ||
                                user?.fullName ||
                                defaultHostName
                              ).toUpperCase(),
                            );
                            setIsEditingBankInfo(
                              chosen.type !== 'cash' && !chosen.accountNumber,
                            );
                          }
                        }}
                      />

                      {selectedWalletObj && !isEditingBankInfo ? (
                        <View style={styles.selectedSourceSummaryCard}>
                          <PaymentSourceIcon
                            type={selectedWalletObj.type}
                            iconKey={
                              selectedWalletObj.icon ||
                              selectedWalletObj.linkedAppPackage
                            }
                            iconBase64={selectedWalletObj.iconBase64}
                            brandColor={selectedWalletObj.color}
                            size={36}
                          />
                          <View style={styles.flexOne}>
                            <Text style={styles.selectedSourceTitle} numberOfLines={1}>
                              {bankName || selectedWalletObj.name}
                              {accountNumber ? ` • ${accountNumber}` : ''}
                            </Text>
                            <Text style={styles.selectedSourceSub} numberOfLines={1}>
                              {accountHolder || defaultHostName.toUpperCase()}
                            </Text>
                          </View>
                          <Pressable
                            onPress={() => setIsEditingBankInfo(true)}
                            hitSlop={6}
                            style={styles.editSourcePillBtn}
                          >
                            <Text style={styles.editSourcePillText}>
                              {t('split.editBankInfo')}
                            </Text>
                          </Pressable>
                        </View>
                      ) : (
                        <View style={styles.manualBankFields}>
                          <Text style={styles.subFieldLabel}>
                            {t('split.accountNumberLabel')}
                          </Text>
                          <TextInput
                            style={styles.input}
                            placeholder={t('split.accountNumberPlaceholder')}
                            placeholderTextColor="#9CA3AF"
                            keyboardType="numeric"
                            value={accountNumber}
                            onChangeText={setAccountNumber}
                          />
                          <Text style={styles.subFieldLabel}>
                            {t('split.accountHolderLabel')}
                          </Text>
                          <TextInput
                            style={styles.input}
                            placeholder={t('profile.accountHolderPlaceholder')}
                            placeholderTextColor="#9CA3AF"
                            autoCapitalize="characters"
                            value={accountHolder}
                            onChangeText={(val) => setAccountHolder(val.toUpperCase())}
                          />
                          <Pressable
                            onPress={() => setIsEditingBankInfo(false)}
                            style={styles.doneEditingBtn}
                          >
                            <Text style={styles.doneEditingBtnText}>
                              {t('split.doneEditingBankInfo')}
                            </Text>
                          </Pressable>
                        </View>
                      )}
                      <Text style={styles.autoRecordedHint}>
                        ✓ {t('split.autoRecordedTxHint')}
                      </Text>
                    </>
                  ) : (
                    <View style={styles.anotherAccountCard}>
                      <View style={styles.anotherAccountHeaderRow}>
                        <Text style={[styles.anotherAccountTitle, styles.flexOne]}>
                          {t('split.otherAccountTitle')}
                        </Text>
                        <Pressable
                          onPress={() => {
                            dismissInputs();
                            setPendingReceivingQr(null);
                            router.push({
                              pathname: '/qr-scanner',
                              params: { mode: 'receiving-account' },
                            });
                          }}
                          hitSlop={6}
                          style={styles.qrScanTriggerBtn}
                          accessibilityRole="button"
                          accessibilityLabel={t('split.scanQrToFillA11y')}
                        >
                          <ScanLine size={18} color="#FF6B35" strokeWidth={2.3} />
                        </Pressable>
                      </View>

                      <Dropdown
                        label={t('split.bankLabel')}
                        placeholder={t('split.bankPlaceholder')}
                        value={manualBankKey}
                        options={bankCatalogOptions}
                        disabled={isBankInfoFromQr}
                        searchable
                        searchPlaceholder={t('profile.searchBankPlaceholder')}
                        onChange={(key) => {
                          setManualBankKey(key);
                          const app = allBankCatalog.find((a) => a.key === key);
                          if (app) {
                            setBankName(app.name);
                            setBankBin(app.vietQrBin || '');
                          }
                        }}
                      />

                      <Text style={styles.subFieldLabel}>
                        {t('split.accountNumberLabel')}
                      </Text>
                      <View
                        style={[
                          styles.anotherInputRow,
                          isBankInfoFromQr && styles.anotherInputRowLocked,
                        ]}
                      >
                        <CreditCard size={16} color="#9CA3AF" />
                        <TextInput
                          style={styles.anotherInputFlex}
                          placeholder={t('split.accountNumberPlaceholder')}
                          placeholderTextColor="#9CA3AF"
                          keyboardType="number-pad"
                          editable={!isBankInfoFromQr}
                          value={accountNumber}
                          onChangeText={setAccountNumber}
                        />
                        {isBankInfoFromQr ? (
                          <Lock size={14} color="#9CA3AF" />
                        ) : accountNumber.length > 0 ? (
                          <Pressable
                            onPress={() => setAccountNumber('')}
                            hitSlop={8}
                            style={styles.anotherClearBtn}
                          >
                            <Delete size={14} color="#6B7280" />
                          </Pressable>
                        ) : null}
                      </View>

                      <Text style={styles.subFieldLabel}>
                        {t('split.accountHolderLabel')}
                      </Text>
                      <View
                        style={[
                          styles.anotherInputRow,
                          isAccountHolderFromQr && styles.anotherInputRowLocked,
                        ]}
                      >
                        <User size={16} color="#9CA3AF" />
                        <TextInput
                          style={styles.anotherInputFlex}
                          placeholder={t('split.accountHolderEmptyPlaceholder')}
                          placeholderTextColor="#9CA3AF"
                          autoCapitalize="characters"
                          editable={!isAccountHolderFromQr}
                          value={accountHolder}
                          onChangeText={(val) => setAccountHolder(val.toUpperCase())}
                        />
                        {isAccountHolderFromQr ? (
                          <Lock size={14} color="#9CA3AF" />
                        ) : accountHolder.length > 0 ? (
                          <Pressable
                            onPress={() => setAccountHolder('')}
                            hitSlop={8}
                            style={styles.anotherClearBtn}
                          >
                            <Delete size={14} color="#6B7280" />
                          </Pressable>
                        ) : null}
                      </View>
                    </View>
                  )}

                  <View style={styles.transferNoteDivider} />

                  <View style={styles.transferNoteEditorWrap}>
                    <View style={styles.labelRow}>
                      <Text style={styles.subFieldLabel}>{t('split.transferSyntax')}</Text>
                      <Pressable
                        disabled={isDefaultTransferNote}
                        onPress={() => {
                          dismissInputs();
                          setTransferNote(defaultTransferTemplate);
                        }}
                        hitSlop={6}
                        style={[
                          styles.resetNotePillBtn,
                          isDefaultTransferNote && styles.resetNotePillBtnDisabled,
                        ]}
                        accessibilityRole="button"
                        accessibilityState={{ disabled: isDefaultTransferNote }}
                      >
                        <RotateCcw
                          size={12}
                          color={isDefaultTransferNote ? '#9CA3AF' : '#FF6B35'}
                          strokeWidth={2.3}
                        />
                        <Text
                          style={[
                            styles.resetNotePillText,
                            isDefaultTransferNote && styles.resetNotePillTextDisabled,
                          ]}
                        >
                          {t('split.resetNoteBtn')}
                        </Text>
                      </Pressable>
                    </View>

                    <TextInput
                      style={styles.transferNoteInput}
                      placeholder={t('split.transferNotePlaceholder')}
                      placeholderTextColor="#9CA3AF"
                      value={transferNote}
                      onChangeText={setTransferNote}
                    />

                    <View style={styles.tagChipsRow}>
                      {(isVietnamese
                        ? [
                            { tag: '{tên}', label: t('split.insertTagName') },
                            { tag: '{hóa đơn}', label: t('split.insertTagBill') },
                            { tag: '{ngày}', label: t('split.insertTagDate') },
                          ]
                        : [
                            { tag: '{name}', label: t('split.insertTagName') },
                            { tag: '{bill}', label: t('split.insertTagBill') },
                            { tag: '{date}', label: t('split.insertTagDate') },
                          ]
                      ).map((chip) => (
                        <Pressable
                          key={chip.tag}
                          onPress={() =>
                            setTransferNote((prev) =>
                              prev.trim() ? `${prev.trim()} ${chip.tag}` : chip.tag,
                            )
                          }
                          style={styles.tagChip}
                        >
                          <Text style={styles.tagChipText}>{chip.label}</Text>
                        </Pressable>
                      ))}
                    </View>

                    <View style={styles.transferNotePreviewBox}>
                      <Text style={styles.transferNotePreviewText}>
                        {t('split.transferNotePreview', {
                          note: transferSyntax,
                        })}
                      </Text>
                    </View>
                  </View>
                </View>
              </View>

              <View style={styles.tipSpacer}>
                <MiuMiuTip content={t('split.tipStep4')} />
              </View>

              <View style={styles.wizardBottomBar}>
                <Pressable
                  onPress={() => setStep(3)}
                  style={styles.circleBackBtn}
                  accessibilityRole="button"
                >
                  <ArrowLeft size={18} color="#374151" />
                </Pressable>
                <Pressable
                  onPress={handleFinishAndSave}
                  disabled={isSavingBill}
                  style={[styles.pillPrimaryBtn, isSavingBill && { opacity: 0.6 }]}
                >
                  {isSavingBill ? (
                    <ActivityIndicator size="small" color="#FFFFFF" />
                  ) : (
                    <Check size={18} color="#FFFFFF" strokeWidth={2.5} />
                  )}
                  <Text style={styles.primaryBtnText}>{t('split.saveAndShare')}</Text>
                </Pressable>
              </View>
            </>
          ) : null}
          </Pressable>
        </ScrollView>
      </KeyboardAvoidingView>

      {step === 1 && showAmountKeypad ? (
        <Animated.View
          entering={SlideInDown.duration(200)}
          exiting={SlideOutDown.duration(180)}
        >
          <NumericKeypad
            onDigit={handleAmountDigit}
            onTripleZero={handleAmountTripleZero}
            onClear={() => setTotalDigits('')}
            onBackspace={() => setTotalDigits((prev) => prev.slice(0, -1))}
            onSave={() => setShowAmountKeypad(false)}
            accentColor="#FF6B35"
            saveLabel={t('common.done')}
          />
        </Animated.View>
      ) : null}

      <DateTimePickerModal
        visible={showDateModal}
        dateKey={dateKey}
        time={time}
        accentColor="#FF6B35"
        onClose={() => setShowDateModal(false)}
        onConfirm={(d, t) => {
          setDateKey(d);
          setTime(t);
          setShowDateModal(false);
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: '#FDF8F2',
  },
  flexOne: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 16,
    paddingTop: 10,
    paddingBottom: 28,
  },
  listHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    marginBottom: 14,
  },
  headerCreateBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderRadius: 999,
    backgroundColor: '#FF6B35',
    paddingHorizontal: 14,
    paddingVertical: 10,
    minHeight: 40,
  },
  headerCreateText: {
    fontSize: 12,
    fontFamily: 'BeVietnamPro_800ExtraBold',
    color: '#FFFFFF',
  },
  summaryStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#F3EAE0',
    paddingVertical: 12,
    paddingHorizontal: 14,
    marginBottom: 14,
  },
  summaryStat: {
    flex: 1,
    alignItems: 'center',
  },
  summaryDivider: {
    width: 1,
    height: 28,
    backgroundColor: '#F1E6D8',
  },
  summaryLabel: {
    fontSize: 10,
    fontFamily: 'BeVietnamPro_600SemiBold',
    color: '#6B7280',
  },
  summaryValue: {
    fontSize: 15,
    fontFamily: 'BeVietnamPro_800ExtraBold',
    color: '#1F2937',
    marginTop: 2,
    fontVariant: ['tabular-nums'],
  },
  summaryPendingText: {
    color: '#FF6B35',
  },
  summarySettledText: {
    color: '#10B981',
  },
  screenTitle: {
    fontSize: 20,
    fontFamily: 'BeVietnamPro_800ExtraBold',
    color: '#1F2937',
  },
  screenSub: {
    fontSize: 12,
    fontFamily: 'BeVietnamPro_500Medium',
    color: '#6B7280',
    marginTop: 2,
  },
  emptyCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    padding: 26,
    borderWidth: 1,
    borderColor: '#F3EAE0',
    alignItems: 'center',
  },
  emptyIconBox: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: '#FFF0EA',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  emptyTitle: {
    fontSize: 16,
    fontFamily: 'BeVietnamPro_800ExtraBold',
    color: '#1F2937',
    textAlign: 'center',
  },
  emptyDesc: {
    fontSize: 13,
    fontFamily: 'BeVietnamPro_400Regular',
    color: '#6B7280',
    textAlign: 'center',
    marginTop: 6,
    lineHeight: 19,
  },
  emptyCta: {
    marginTop: 18,
    borderRadius: 999,
    backgroundColor: '#FF6B35',
    paddingHorizontal: 22,
    paddingVertical: 13,
  },
  emptyCtaText: {
    fontSize: 13,
    fontFamily: 'BeVietnamPro_800ExtraBold',
    color: '#FFFFFF',
  },
  billList: {
    gap: 12,
  },
  billCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 22,
    padding: 16,
    borderWidth: 1,
    borderColor: '#F3EAE0',
  },
  billTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 12,
  },
  billIconBox: {
    width: 42,
    height: 42,
    borderRadius: 14,
    backgroundColor: '#FFF0EA',
    alignItems: 'center',
    justifyContent: 'center',
  },
  billTitleCol: {
    flex: 1,
  },
  billTitle: {
    fontSize: 15,
    fontFamily: 'BeVietnamPro_700Bold',
    color: '#1F2937',
  },
  billMeta: {
    fontSize: 12,
    fontFamily: 'BeVietnamPro_500Medium',
    color: '#6B7280',
    marginTop: 2,
  },
  billBottom: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: '#F5ECE2',
  },
  billTotal: {
    fontSize: 16,
    fontFamily: 'BeVietnamPro_800ExtraBold',
    color: '#FF6B35',
    fontVariant: ['tabular-nums'],
  },
  billProgressBadge: {
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  billProgressBadgeSettled: {
    backgroundColor: '#ECFDF5',
  },
  billProgressBadgePending: {
    backgroundColor: '#FFF0EA',
  },
  billProgressText: {
    fontSize: 11,
    fontFamily: 'BeVietnamPro_700Bold',
  },
  billProgressTextSettled: {
    color: '#10B981',
  },
  billProgressTextPending: {
    color: '#FF6B35',
  },
  billProgressTrack: {
    height: 5,
    borderRadius: 999,
    backgroundColor: '#F3EAE0',
    marginTop: 10,
    overflow: 'hidden',
  },
  billProgressFill: {
    height: '100%',
    borderRadius: 999,
    backgroundColor: '#10B981',
  },
  wizardTopHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingTop: 10,
    paddingBottom: 6,
  },
  wizardMainTitle: {
    fontSize: 20,
    fontFamily: 'BeVietnamPro_800ExtraBold',
    color: '#1F2937',
  },
  wizardMainSub: {
    fontSize: 12,
    fontFamily: 'BeVietnamPro_500Medium',
    color: '#6B7280',
    marginTop: 2,
  },
  cancelHeaderBtn: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: '#FAF5EE',
  },
  cancelHeaderText: {
    fontSize: 12,
    fontFamily: 'BeVietnamPro_700Bold',
    color: '#6B7280',
  },
  stepperCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 22,
    padding: 16,
    borderWidth: 1,
    borderColor: '#F3EAE0',
    marginBottom: 12,
  },
  stepperTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    marginBottom: 10,
  },
  stepperTitle: {
    fontSize: 14,
    fontFamily: 'BeVietnamPro_800ExtraBold',
    color: '#1F2937',
  },
  stepperSubtitle: {
    fontSize: 11,
    fontFamily: 'BeVietnamPro_500Medium',
    color: '#6B7280',
    marginTop: 1,
  },
  stepPillBadge: {
    borderRadius: 999,
    backgroundColor: '#FFF0EA',
    borderWidth: 1,
    borderColor: '#FFE0D1',
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  stepPillBadgeText: {
    fontSize: 11,
    fontFamily: 'BeVietnamPro_700Bold',
    color: '#FF6B35',
  },
  stepperTrackContainer: {
    position: 'relative',
    marginTop: 4,
  },
  stepperRailBg: {
    position: 'absolute',
    top: 16.5,
    left: '12.5%',
    right: '12.5%',
    height: 3,
    borderRadius: 999,
    backgroundColor: '#EFE5D9',
    overflow: 'hidden',
  },
  stepperRailFill: {
    height: '100%',
    borderRadius: 999,
    backgroundColor: '#10B981',
  },
  progressStepsRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  progressStepCol: {
    flex: 1,
    alignItems: 'center',
  },
  progressNodeSlot: {
    width: 36,
    height: 36,
    borderRadius: 18,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 5,
  },
  progressNodeHalo: {
    backgroundColor: '#FFE6D9',
    borderRadius: 18,
  },
  progressStepCircle: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  progressCircleActive: {
    backgroundColor: '#FF6B35',
  },
  progressCircleDone: {
    backgroundColor: '#10B981',
    borderWidth: 2,
    borderColor: '#FFFFFF',
  },
  progressCircleIdle: {
    backgroundColor: '#FAF5EE',
    borderWidth: 1.5,
    borderColor: '#E5D9CA',
  },
  progressLabel: {
    fontSize: 10,
    fontFamily: 'BeVietnamPro_700Bold',
  },
  progressLabelDone: {
    color: '#10B981',
  },
  progressLabelActive: {
    color: '#FF6B35',
  },
  progressLabelIdle: {
    color: '#9CA3AF',
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    padding: 18,
    borderWidth: 1,
    borderColor: '#F3EAE0',
    gap: 10,
  },
  cardHeading: {
    fontSize: 16,
    fontFamily: 'BeVietnamPro_800ExtraBold',
    color: '#1F2937',
  },
  cardSub: {
    fontSize: 12,
    fontFamily: 'BeVietnamPro_500Medium',
    color: '#6B7280',
    marginTop: -6,
  },
  labelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  fieldLabel: {
    fontSize: 12,
    fontFamily: 'BeVietnamPro_700Bold',
    color: '#374151',
    marginTop: 4,
  },
  subFieldLabel: {
    fontSize: 11,
    fontFamily: 'BeVietnamPro_600SemiBold',
    color: '#6B7280',
  },
  requiredPill: {
    borderRadius: 999,
    backgroundColor: '#FFF0EA',
    paddingHorizontal: 9,
    paddingVertical: 3,
  },
  requiredBadge: {
    fontSize: 10,
    fontFamily: 'BeVietnamPro_700Bold',
    color: '#FF6B35',
  },
  bigAmountWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FAF5EE',
    borderWidth: 1.5,
    borderColor: '#EDE3D6',
    borderRadius: 18,
    paddingHorizontal: 14,
  },
  bigAmountWrapActive: {
    borderColor: '#FF6B35',
    backgroundColor: '#FFFDF9',
  },
  bigAmountInput: {
    flex: 1,
    paddingVertical: 12,
    fontSize: 26,
    fontFamily: 'BeVietnamPro_800ExtraBold',
    color: '#1F2937',
    fontVariant: ['tabular-nums'],
  },
  bigAmountPlaceholder: {
    color: '#9CA3AF',
  },
  payerToggleRow: {
    flexDirection: 'row',
    backgroundColor: '#FAF5EE',
    borderRadius: 14,
    padding: 4,
    borderWidth: 1,
    borderColor: '#EDE3D6',
    gap: 4,
  },
  payerOptionPill: {
    flex: 1,
    paddingVertical: 9,
    paddingHorizontal: 10,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  payerOptionPillActive: {
    backgroundColor: '#FF6B35',
  },
  payerOptionText: {
    fontSize: 12,
    fontFamily: 'BeVietnamPro_700Bold',
    color: '#4B5563',
  },
  payerOptionTextActive: {
    color: '#FFFFFF',
  },
  otherPayerCard: {
    backgroundColor: '#FFF8F4',
    borderWidth: 1,
    borderColor: '#FFD6C4',
    borderRadius: 18,
    padding: 12,
    gap: 10,
  },
  otherPayerHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  otherPayerIconWrap: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#FFF0EA',
    borderWidth: 1,
    borderColor: '#FFD6C4',
    alignItems: 'center',
    justifyContent: 'center',
  },
  otherPayerLabel: {
    fontSize: 13,
    fontFamily: 'BeVietnamPro_800ExtraBold',
    color: '#1F2937',
  },
  otherPayerHint: {
    fontSize: 11,
    fontFamily: 'BeVietnamPro_500Medium',
    color: '#6B7280',
    marginTop: 1,
  },
  otherPayerInput: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#EDE3D6',
    borderRadius: 14,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    fontFamily: 'BeVietnamPro_600SemiBold',
    color: '#1F2937',
  },
  bigAmountCurrency: {
    fontSize: 18,
    fontFamily: 'BeVietnamPro_800ExtraBold',
    color: '#FF6B35',
    marginLeft: 6,
  },
  clearIconBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 8,
  },
  inputWithClear: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FAF5EE',
    borderWidth: 1,
    borderColor: '#EDE3D6',
    borderRadius: 16,
    paddingHorizontal: 12,
    paddingVertical: 3,
  },
  infoSelectorCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#FAF5EE',
    borderWidth: 1,
    borderColor: '#EDE3D6',
    borderRadius: 16,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  infoIconBox: {
    width: 34,
    height: 34,
    borderRadius: 12,
    backgroundColor: '#FFF0EA',
    alignItems: 'center',
    justifyContent: 'center',
  },
  infoSelectorLabel: {
    fontSize: 10,
    fontFamily: 'BeVietnamPro_600SemiBold',
    color: '#6B7280',
  },
  inlineLocationInput: {
    paddingVertical: 0,
    fontSize: 13,
    fontFamily: 'BeVietnamPro_700Bold',
    color: '#1F2937',
  },
  gpsAddressHint: {
    marginTop: 2,
    fontSize: 11,
    fontFamily: 'BeVietnamPro_500Medium',
    color: '#6B7280',
  },
  gpsActionBtn: {
    width: 34,
    height: 34,
    borderRadius: 12,
    backgroundColor: '#EFF6FF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  hostCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#ECFDF5',
    borderWidth: 1,
    borderColor: '#A7F3D0',
    borderRadius: 18,
    padding: 12,
  },
  hostAvatarWrap: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#FFFFFF',
    borderWidth: 1.5,
    borderColor: '#FF6B35',
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  hostMicroTag: {
    position: 'absolute',
    bottom: -4,
    backgroundColor: '#FF6B35',
    borderRadius: 999,
    paddingHorizontal: 5,
    paddingVertical: 1,
  },
  hostMicroTagText: {
    fontSize: 8,
    fontFamily: 'BeVietnamPro_800ExtraBold',
    color: '#FFFFFF',
  },
  hostNameInput: {
    fontSize: 14,
    fontFamily: 'BeVietnamPro_800ExtraBold',
    color: '#1F2937',
    paddingVertical: 0,
    minWidth: 60,
  },
  hostMintBadge: {
    borderRadius: 999,
    backgroundColor: '#10B981',
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  hostMintBadgeText: {
    fontSize: 10,
    fontFamily: 'BeVietnamPro_700Bold',
    color: '#FFFFFF',
  },
  hostSubText: {
    fontSize: 11,
    fontFamily: 'BeVietnamPro_500Medium',
    color: '#047857',
    marginTop: 2,
  },
  tipSpacer: {
    marginTop: 12,
  },
  wizardBottomBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginTop: 14,
    marginBottom: 8,
  },
  circleBackBtn: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#EDE3D6',
    alignItems: 'center',
    justifyContent: 'center',
  },
  pillPrimaryBtn: {
    flex: 1,
    height: 48,
    borderRadius: 999,
    backgroundColor: '#FF6B35',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  sectionTitleWithDot: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  orangeDot: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
    backgroundColor: '#FF6B35',
  },
  inlineLinkBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  inlineLinkText: {
    fontSize: 12,
    fontFamily: 'BeVietnamPro_700Bold',
    color: '#FF6B35',
  },
  subSectionTitle: {
    fontSize: 13,
    fontFamily: 'BeVietnamPro_800ExtraBold',
    color: '#1F2937',
  },
  input: {
    backgroundColor: '#FAF5EE',
    borderWidth: 1,
    borderColor: '#EDE3D6',
    borderRadius: 14,
    paddingHorizontal: 12,
    paddingVertical: 11,
    fontSize: 14,
    fontFamily: 'BeVietnamPro_500Medium',
    color: '#1F2937',
  },
  inputIconRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#FAF5EE',
    borderWidth: 1,
    borderColor: '#EDE3D6',
    borderRadius: 14,
    paddingHorizontal: 12,
    paddingVertical: 4,
  },
  inputFlex: {
    flex: 1,
    paddingVertical: 8,
    fontSize: 14,
    fontFamily: 'BeVietnamPro_500Medium',
    color: '#1F2937',
  },
  selectorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#FAF5EE',
    borderWidth: 1,
    borderColor: '#EDE3D6',
    borderRadius: 14,
    paddingHorizontal: 12,
    paddingVertical: 12,
  },
  selectorText: {
    fontSize: 13,
    fontFamily: 'BeVietnamPro_700Bold',
    color: '#1F2937',
  },
  quickChipsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  quickChip: {
    borderRadius: 999,
    backgroundColor: '#FAF5EE',
    borderWidth: 1,
    borderColor: '#EDE3D6',
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  quickChipActive: {
    backgroundColor: '#FFF0EA',
    borderColor: '#FF6B35',
  },
  quickChipText: {
    fontSize: 12,
    fontFamily: 'BeVietnamPro_600SemiBold',
    color: '#374151',
  },
  quickChipTextActive: {
    color: '#FF6B35',
  },
  primaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderRadius: 16,
    backgroundColor: '#FF6B35',
    paddingVertical: 14,
    marginTop: 6,
  },
  primaryBtnText: {
    fontSize: 14,
    fontFamily: 'BeVietnamPro_800ExtraBold',
    color: '#FFFFFF',
  },
  billSummaryBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderRadius: 20,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#F3EAE0',
    paddingHorizontal: 16,
    paddingVertical: 12,
    marginBottom: 12,
    gap: 10,
  },
  billBannerTitle: {
    fontSize: 14,
    fontFamily: 'BeVietnamPro_800ExtraBold',
    color: '#1F2937',
  },
  billBannerSub: {
    fontSize: 11,
    fontFamily: 'BeVietnamPro_500Medium',
    color: '#6B7280',
    marginTop: 2,
  },
  billBannerRight: {
    alignItems: 'flex-end',
  },
  billBannerAmount: {
    fontSize: 15,
    fontFamily: 'BeVietnamPro_800ExtraBold',
    color: '#FF6B35',
    fontVariant: ['tabular-nums'],
  },
  billBannerMembers: {
    fontSize: 11,
    fontFamily: 'BeVietnamPro_700Bold',
    color: '#10B981',
    marginTop: 1,
  },
  memberCardRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#EDE3D6',
    padding: 12,
    gap: 8,
  },
  memberCardHostBorder: {
    borderColor: '#FFB396',
  },
  memberStep2Share: {
    fontSize: 14,
    fontFamily: 'BeVietnamPro_800ExtraBold',
    color: '#FF6B35',
    fontVariant: ['tabular-nums'],
  },
  addFriendCard: {
    backgroundColor: '#FFFDF9',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#FFD6C4',
    padding: 14,
    gap: 10,
    marginTop: 4,
  },
  addFriendHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  addFriendTitle: {
    fontSize: 13,
    fontFamily: 'BeVietnamPro_800ExtraBold',
    color: '#FF6B35',
  },
  addFriendInput: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#EDE3D6',
    borderRadius: 14,
    paddingHorizontal: 12,
    paddingVertical: 10,
    minHeight: 46,
    maxHeight: 132,
    fontSize: 13,
    fontFamily: 'BeVietnamPro_500Medium',
    color: '#1F2937',
  },
  addFriendActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 8,
  },
  addFriendCancelBtn: {
    borderRadius: 12,
    backgroundColor: '#F3EFEA',
    paddingHorizontal: 16,
    paddingVertical: 9,
  },
  addFriendCancelText: {
    fontSize: 12,
    fontFamily: 'BeVietnamPro_700Bold',
    color: '#4B5563',
  },
  addFriendConfirmBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    borderRadius: 12,
    backgroundColor: '#FF6B35',
    paddingHorizontal: 16,
    paddingVertical: 9,
  },
  addFriendConfirmText: {
    fontSize: 12,
    fontFamily: 'BeVietnamPro_800ExtraBold',
    color: '#FFFFFF',
  },
  addMemberRow: {
    flexDirection: 'row',
    gap: 8,
  },
  addMemberInput: {
    flex: 1,
    backgroundColor: '#FAF5EE',
    borderWidth: 1,
    borderColor: '#EDE3D6',
    borderRadius: 14,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 13,
    fontFamily: 'BeVietnamPro_500Medium',
    color: '#1F2937',
  },
  addMemberBtn: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: '#FF6B35',
    alignItems: 'center',
    justifyContent: 'center',
  },
  memberList: {
    gap: 8,
  },
  memberRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#FDF8F2',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#F1E6D8',
    padding: 10,
  },
  memberLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
  },
  memberNameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  hostBadge: {
    borderRadius: 999,
    backgroundColor: '#FFF0EA',
    borderWidth: 1,
    borderColor: '#FFD6C4',
    paddingHorizontal: 7,
    paddingVertical: 1.5,
  },
  hostBadgeText: {
    fontSize: 10,
    fontFamily: 'BeVietnamPro_700Bold',
    color: '#FF6B35',
  },
  memberAvatar: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  hostAvatar: {
    backgroundColor: '#FF6B35',
  },
  guestAvatar: {
    backgroundColor: '#0284C7',
  },
  memberAvatarText: {
    fontSize: 14,
    fontFamily: 'BeVietnamPro_800ExtraBold',
    color: '#FFFFFF',
  },
  memberName: {
    fontSize: 13,
    fontFamily: 'BeVietnamPro_700Bold',
    color: '#1F2937',
  },
  memberRole: {
    fontSize: 11,
    fontFamily: 'BeVietnamPro_500Medium',
    color: '#6B7280',
  },
  removeBtn: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modeTabs: {
    flexDirection: 'row',
    backgroundColor: '#FAF5EE',
    borderRadius: 16,
    padding: 4,
    borderWidth: 1,
    borderColor: '#EDE3D6',
  },
  modeTab: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 12,
    alignItems: 'center',
  },
  modeTabActive: {
    backgroundColor: '#FF6B35',
  },
  modeTabText: {
    fontSize: 12,
    fontFamily: 'BeVietnamPro_700Bold',
    color: '#4B5563',
  },
  modeTabTextActive: {
    color: '#FFFFFF',
  },
  formulaBox: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderRadius: 18,
    backgroundColor: '#ECFDF5',
    borderWidth: 1,
    borderColor: '#A7F3D0',
    padding: 14,
    gap: 10,
  },
  formulaLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
  },
  formulaIconBox: {
    width: 36,
    height: 36,
    borderRadius: 12,
    backgroundColor: '#10B981',
    alignItems: 'center',
    justifyContent: 'center',
  },
  formulaLabel: {
    fontSize: 10,
    fontFamily: 'BeVietnamPro_800ExtraBold',
    color: '#047857',
  },
  formulaMath: {
    fontSize: 12,
    fontFamily: 'BeVietnamPro_700Bold',
    color: '#1F2937',
    marginTop: 2,
  },
  formulaRight: {
    alignItems: 'flex-end',
  },
  formulaResult: {
    fontSize: 16,
    fontFamily: 'BeVietnamPro_800ExtraBold',
    color: '#10B981',
    fontVariant: ['tabular-nums'],
  },
  formulaPerPerson: {
    fontSize: 10,
    fontFamily: 'BeVietnamPro_500Medium',
    color: '#6B7280',
  },
  addDishPillBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderRadius: 999,
    backgroundColor: '#FF6B35',
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  addDishPillText: {
    fontSize: 11,
    fontFamily: 'BeVietnamPro_800ExtraBold',
    color: '#FFFFFF',
  },
  addDishCard: {
    backgroundColor: '#FFFDF9',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#EDE3D6',
    padding: 12,
    gap: 8,
  },
  selectAllLink: {
    fontSize: 11,
    fontFamily: 'BeVietnamPro_700Bold',
    color: '#FF6B35',
  },
  dishCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#EDE3D6',
    padding: 12,
    gap: 8,
  },
  dishCardTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  dishMemberTags: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  dishMemberChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  dishMemberDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  dishMemberChipText: {
    fontSize: 11,
    fontFamily: 'BeVietnamPro_700Bold',
  },
  autoBalanceBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    borderRadius: 999,
    backgroundColor: '#FFF0EA',
    borderWidth: 1,
    borderColor: '#FFD6C4',
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  autoBalanceText: {
    fontSize: 11,
    fontFamily: 'BeVietnamPro_700Bold',
    color: '#FF6B35',
  },
  autoBalanceSub: {
    fontSize: 10,
    fontFamily: 'BeVietnamPro_600SemiBold',
    color: '#10B981',
    marginTop: 1,
  },
  memberPreviewHostRow: {
    borderColor: '#FFB396',
    backgroundColor: '#FFFFFF',
  },
  customAmountBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#EDE3D6',
    borderRadius: 12,
    paddingHorizontal: 10,
    paddingVertical: 6,
    minWidth: 118,
  },
  customAmountCurrency: {
    fontSize: 13,
    fontFamily: 'BeVietnamPro_700Bold',
    color: '#FF6B35',
    marginLeft: 4,
  },
  itemizedBox: {
    gap: 8,
  },
  addDishBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    borderRadius: 12,
    backgroundColor: '#FFF0EA',
    borderWidth: 1,
    borderColor: '#FFD6C4',
    paddingVertical: 10,
  },
  addDishText: {
    fontSize: 12,
    fontFamily: 'BeVietnamPro_700Bold',
    color: '#FF6B35',
  },
  dishRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#F3ECE4',
  },
  dishName: {
    fontSize: 13,
    fontFamily: 'BeVietnamPro_600SemiBold',
    color: '#1F2937',
  },
  dishMembersMeta: {
    fontSize: 11,
    fontFamily: 'BeVietnamPro_500Medium',
    color: '#6B7280',
    marginTop: 1,
  },
  dishPrice: {
    fontSize: 13,
    fontFamily: 'BeVietnamPro_700Bold',
    color: '#FF6B35',
    fontVariant: ['tabular-nums'],
  },
  dishRemoveBtn: {
    width: 32,
    height: 32,
    borderRadius: 10,
    backgroundColor: '#FEF2F2',
    alignItems: 'center',
    justifyContent: 'center',
  },
  memberPreviewList: {
    gap: 8,
    marginTop: 4,
  },
  memberPreviewRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#FDF8F2',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#F1E6D8',
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  memberPreviewLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flex: 1,
    paddingRight: 8,
  },
  miniAvatar: {
    width: 26,
    height: 26,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
  },
  miniAvatarText: {
    fontSize: 11,
    fontFamily: 'BeVietnamPro_800ExtraBold',
    color: '#FFFFFF',
  },
  memberShareAmount: {
    fontSize: 14,
    fontFamily: 'BeVietnamPro_800ExtraBold',
    color: '#FF6B35',
    fontVariant: ['tabular-nums'],
  },
  customAmountInput: {
    flex: 1,
    paddingVertical: 0,
    fontSize: 13,
    fontFamily: 'BeVietnamPro_800ExtraBold',
    textAlign: 'right',
    color: '#1F2937',
    fontVariant: ['tabular-nums'],
  },
  customStatusPill: {
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderWidth: 1,
  },
  customStatusMatch: {
    backgroundColor: '#ECFDF5',
    borderColor: '#A7F3D0',
  },
  customStatusDiff: {
    backgroundColor: '#FFFBEB',
    borderColor: '#FDE68A',
  },
  customDiffText: {
    fontSize: 12,
    fontFamily: 'BeVietnamPro_700Bold',
    textAlign: 'right',
  },
  customDiffMatchText: {
    color: '#059669',
  },
  customDiffWarnText: {
    color: '#D97706',
  },
  savedWalletsWrap: {
    gap: 6,
    marginBottom: 4,
  },
  savedWalletsRow: {
    gap: 8,
  },
  collectSummary: {
    backgroundColor: '#FDF8F2',
    borderRadius: 18,
    padding: 14,
    borderWidth: 1,
    borderColor: '#F1E6D8',
    gap: 10,
  },
  collectTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  collectCol: {
    flex: 1,
  },
  collectRightCol: {
    alignItems: 'flex-end',
  },
  collectInlineRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 4,
    marginTop: 2,
  },
  collectAmountOrange: {
    fontSize: 20,
    fontFamily: 'BeVietnamPro_800ExtraBold',
    color: '#FF6B35',
    fontVariant: ['tabular-nums'],
  },
  collectDividerText: {
    fontSize: 12,
    fontFamily: 'BeVietnamPro_600SemiBold',
    color: '#6B7280',
    fontVariant: ['tabular-nums'],
  },
  collectProgressRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  collectProgressLabel: {
    fontSize: 11,
    fontFamily: 'BeVietnamPro_600SemiBold',
    color: '#4B5563',
  },
  collectProgressCount: {
    fontSize: 11,
    fontFamily: 'BeVietnamPro_700Bold',
    color: '#10B981',
  },
  collectProgressTrack: {
    height: 6,
    borderRadius: 3,
    backgroundColor: '#EDE3D6',
  },
  collectLabel: {
    fontSize: 11,
    fontFamily: 'BeVietnamPro_500Medium',
    color: '#6B7280',
  },
  collectOrig: {
    fontSize: 15,
    fontFamily: 'BeVietnamPro_800ExtraBold',
    color: '#1F2937',
    marginTop: 2,
    fontVariant: ['tabular-nums'],
  },
  qrPreviewFrame: {
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#F1E6D8',
    padding: 12,
    marginVertical: 4,
  },
  selectedSourceSummaryCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#FAF5EE',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#EDE3D6',
    padding: 12,
    marginTop: 4,
  },
  selectedSourceTitle: {
    fontSize: 13,
    fontFamily: 'BeVietnamPro_700Bold',
    color: '#1F2937',
  },
  selectedSourceSub: {
    fontSize: 11,
    fontFamily: 'BeVietnamPro_500Medium',
    color: '#6B7280',
    marginTop: 1,
  },
  editSourcePillBtn: {
    borderRadius: 999,
    backgroundColor: '#FFF0EA',
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  editSourcePillText: {
    fontSize: 11,
    fontFamily: 'BeVietnamPro_700Bold',
    color: '#FF6B35',
  },
  manualBankFields: {
    gap: 6,
    marginTop: 4,
  },
  doneEditingBtn: {
    alignSelf: 'flex-end',
    borderRadius: 999,
    backgroundColor: '#FFF0EA',
    paddingHorizontal: 12,
    paddingVertical: 6,
    marginTop: 2,
  },
  doneEditingBtnText: {
    fontSize: 11,
    fontFamily: 'BeVietnamPro_700Bold',
    color: '#FF6B35',
  },
  transferNoteEditorWrap: {
    gap: 6,
    marginTop: 6,
  },
  inlineCopyLink: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  tagChipsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  tagChip: {
    borderRadius: 999,
    backgroundColor: '#FFF0EA',
    borderWidth: 1,
    borderColor: '#FFD6C4',
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  tagChipText: {
    fontSize: 11,
    fontFamily: 'BeVietnamPro_700Bold',
    color: '#FF6B35',
  },
  transferNotePreviewText: {
    fontSize: 11,
    fontFamily: 'BeVietnamPro_700Bold',
    color: '#047857',
  },
  autoRecordedHint: {
    fontSize: 11,
    fontFamily: 'BeVietnamPro_600SemiBold',
    color: '#10B981',
    marginTop: 2,
  },
  vietQrBox: {
    borderRadius: 18,
    backgroundColor: '#FFFDF9',
    borderWidth: 1,
    borderColor: '#F1E6D8',
    padding: 14,
    gap: 8,
  },
  vietQrHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 4,
  },
  receivingHeaderIcon: {
    width: 30,
    height: 30,
    borderRadius: 10,
    backgroundColor: '#FFF0EA',
    alignItems: 'center',
    justifyContent: 'center',
  },
  vietQrTitle: {
    fontSize: 14,
    fontFamily: 'BeVietnamPro_800ExtraBold',
    color: '#1F2937',
  },
  sourceModeTabs: {
    flexDirection: 'row',
    backgroundColor: '#FAF5EE',
    borderRadius: 14,
    padding: 4,
    borderWidth: 1,
    borderColor: '#EDE3D6',
    gap: 4,
    marginBottom: 4,
  },
  sourceModeTab: {
    flex: 1,
    paddingVertical: 9,
    borderRadius: 10,
    alignItems: 'center',
  },
  sourceModeTabActive: {
    backgroundColor: '#FF6B35',
  },
  sourceModeTabText: {
    fontSize: 12,
    fontFamily: 'BeVietnamPro_700Bold',
    color: '#4B5563',
  },
  sourceModeTabTextActive: {
    color: '#FFFFFF',
  },
  anotherAccountCard: {
    backgroundColor: '#FAF5EE',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#EDE3D6',
    padding: 12,
    gap: 8,
  },
  anotherAccountHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  anotherAccountTitle: {
    fontSize: 13,
    fontFamily: 'BeVietnamPro_800ExtraBold',
    color: '#1F2937',
  },
  qrScanTriggerBtn: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: '#FFF0EA',
    borderWidth: 1,
    borderColor: '#FFD6C4',
    alignItems: 'center',
    justifyContent: 'center',
  },
  anotherInputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#EDE3D6',
    borderRadius: 14,
    paddingHorizontal: 12,
    paddingVertical: 4,
  },
  anotherInputRowLocked: {
    backgroundColor: '#F3F4F6',
    borderColor: '#E5E7EB',
  },
  anotherInputFlex: {
    flex: 1,
    paddingVertical: 8,
    fontSize: 14,
    fontFamily: 'BeVietnamPro_600SemiBold',
    color: '#1F2937',
  },
  anotherClearBtn: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: '#FAF5EE',
    alignItems: 'center',
    justifyContent: 'center',
  },
  transferNoteDivider: {
    height: 1,
    backgroundColor: '#F1E6D8',
    marginVertical: 4,
  },
  resetNotePillBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    borderRadius: 999,
    backgroundColor: '#FFF0EA',
    borderWidth: 1,
    borderColor: '#FFD6C4',
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  resetNotePillBtnDisabled: {
    backgroundColor: '#FAF5EE',
    borderColor: '#EDE3D6',
  },
  resetNotePillText: {
    fontSize: 11,
    fontFamily: 'BeVietnamPro_700Bold',
    color: '#FF6B35',
  },
  resetNotePillTextDisabled: {
    color: '#9CA3AF',
  },
  transferNoteInput: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#EDE3D6',
    borderRadius: 14,
    paddingHorizontal: 12,
    paddingVertical: 11,
    fontSize: 14,
    fontFamily: 'BeVietnamPro_600SemiBold',
    color: '#1F2937',
  },
  transferNotePreviewBox: {
    backgroundColor: '#ECFDF5',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#A7F3D0',
    paddingHorizontal: 10,
    paddingVertical: 8,
    marginTop: 2,
  },
});