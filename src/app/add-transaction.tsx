import React, { useEffect, useMemo, useState } from 'react';
import {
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
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import {
  BellRing,
  Calendar,
  Check,
  ChevronDown,
  Landmark,
  Pencil,
  Plus,
  PlusCircle,
  QrCode,
  SlidersHorizontal,
  X,
} from 'lucide-react-native';

import { useFinanceStore, type CategoryItem, type TransactionKind } from '@/stores/finance.store';
import { useSettingsStore } from '@/stores/settings.store';
import { useToastStore } from '@/stores/toast.store';
import { useResponsive } from '@/hooks/useResponsive';
import {
  findBankingAppByKey,
  getInstalledBankingApps,
  supportsVietQrDeeplink,
  type BankingAppCatalogEntry,
  type BankingAppInfo,
} from '@/plugins/expo-banking-apps-detector/src/BankingAppsDetector';
import { openBankingAppWithTransfer } from '@/lib/vietqr';
import { DynamicVietQrSheet } from '@/components/wallet/DynamicVietQrSheet';
import {
  formatAmountInputDisplay,
  formatNumberDots,
  formatShortTime,
  formatVnd,
  getFriendlyDateLabel,
  toDateKey,
} from '@/lib/format';
import { CategoryIcon } from '@/components/ui/CategoryIcon';
import { NumericKeypad } from '@/components/add/NumericKeypad';
import { DateTimePickerModal } from '@/components/add/DateTimePickerModal';
import { AnimatedBottomSheet } from '@/components/ui/AnimatedBottomSheet';
import { PaymentSourceIcon } from '@/components/wallet/PaymentSourceIcon';
import { AddWalletModal } from '@/components/wallet/AddWalletModal';

const MAX_DIGITS = 12;

interface CategoryTileProps {
  cat: CategoryItem;
  isSelected: boolean;
  isExpense: boolean;
  isSmallDevice: boolean;
  onSelect: (id: string) => void;
}

const CategoryTile = React.memo(function CategoryTile({
  cat,
  isSelected,
  isExpense,
  isSmallDevice,
  onSelect,
}: CategoryTileProps) {
  return (
    <Pressable
      onPress={() => onSelect(cat.id)}
      style={[
        styles.catCard,
        { paddingVertical: isSmallDevice ? 8 : 10 },
        isSelected
          ? isExpense
            ? styles.catCardExpenseActive
            : styles.catCardIncomeActive
          : styles.catCardDefault,
      ]}
      accessibilityRole="button"
      accessibilityState={{ selected: isSelected }}
    >
      <CategoryIcon
        icon={cat.icon}
        color={cat.color}
        size={isSmallDevice ? 32 : 36}
      />
      <Text
        style={[
          styles.catLabel,
          isSelected
            ? isExpense
              ? styles.catLabelExpenseActive
              : styles.catLabelIncomeActive
            : styles.catLabelDefault,
        ]}
        numberOfLines={1}
      >
        {cat.name}
      </Text>
    </Pressable>
  );
});

export default function AddTransactionScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { t, i18n } = useTranslation();
  const { isSmallDevice, isTablet, maxContentWidth } = useResponsive();
  const params = useLocalSearchParams<{
    date?: string;
    type?: string;
    amount?: string;
    categoryId?: string;
    walletName?: string;
    note?: string;
    planName?: string;
    fromQr?: string;
    qrRaw?: string;
    qrBankBin?: string;
    qrBankName?: string;
    qrAccountNumber?: string;
    qrRecipientName?: string;
  }>();

  const categories = useFinanceStore((s) => s.categories);
  const addTransaction = useFinanceStore((s) => s.addTransaction);
  const storeWallets = useSettingsStore((s) => s.wallets);
  const currentCurrency = useSettingsStore((s) => s.currentCurrency);
  const showToast = useToastStore((s) => s.showToast);

  const initialType: TransactionKind = params.type === 'income' ? 'income' : 'expense';
  const initialDigits = params.amount ? params.amount.replace(/[^0-9]/g, '') : '';
  const todayKey = toDateKey(new Date());
  const rawParamDate =
    params.date && /^\d{4}-\d{2}-\d{2}$/.test(params.date) ? params.date : todayKey;
  const initialDateKey = rawParamDate > todayKey ? todayKey : rawParamDate;

  const [txType, setTxType] = useState<TransactionKind>(initialType);
  const [amountDigits, setAmountDigits] = useState<string>(initialDigits);
  const [showKeypad, setShowKeypad] = useState(false);
  const [note, setNote] = useState<string>(params.note ?? '');
  const [selectedDateKey, setSelectedDateKey] = useState<string>(initialDateKey);
  const [selectedTime, setSelectedTime] = useState<string>(() => formatShortTime(new Date()));
  const [selectedWallet, setSelectedWallet] = useState<string>(params.walletName ?? '');
  const [selectedCategoryId, setSelectedCategoryId] = useState<string>(params.categoryId ?? '');
  const [showDateModal, setShowDateModal] = useState(false);
  const [showWalletModal, setShowWalletModal] = useState(false);
  const [showAddWalletModal, setShowAddWalletModal] = useState(false);
  const [showBankPickerSheet, setShowBankPickerSheet] = useState(false);
  const [installedApps, setInstalledApps] = useState<BankingAppInfo[]>([]);
  const [hasLoadedInstalledApps, setHasLoadedInstalledApps] = useState(false);
  const [pendingQrTransfer, setPendingQrTransfer] = useState<{
    amount: number;
    description: string;
  } | null>(null);
  const [dynamicQrState, setDynamicQrState] = useState<{
    app: BankingAppCatalogEntry | BankingAppInfo;
    amount: number;
    description: string;
  } | null>(null);

  const isFromQr = params.fromQr === '1';

  useEffect(() => {
    if (!isFromQr) return;
    let active = true;
    getInstalledBankingApps()
      .then((apps) => {
        if (!active) return;
        setInstalledApps(apps);
        setHasLoadedInstalledApps(true);
      })
      .catch(() => {
        if (active) setHasLoadedInstalledApps(true);
      });
    return () => {
      active = false;
    };
  }, [isFromQr]);

  const qrBankChoices = useMemo(() => installedApps, [installedApps]);

  const effectiveWallet =
    selectedWallet ||
    storeWallets.find((w) => w.isDefault)?.name ||
    storeWallets[0]?.name ||
    '';

  const activeWalletObj = useMemo(
    () => storeWallets.find((w) => w.name === effectiveWallet),
    [storeWallets, effectiveWallet],
  );

  const isExpense = txType === 'expense';
  const accentColor = isExpense ? '#FF6B35' : '#10B981';

  const filteredCategories = useMemo(
    () => categories.filter((c) => c.type === txType),
    [categories, txType],
  );

  const activeCategory = useMemo(
    () =>
      filteredCategories.find((c) => c.id === selectedCategoryId) ??
      filteredCategories[0] ??
      null,
    [filteredCategories, selectedCategoryId],
  );

  const handleToggleType = (nextType: TransactionKind) => {
    if (nextType === txType) return;
    setTxType(nextType);
    setSelectedCategoryId('');
  };

  const handleDigit = (digit: string) => {
    setAmountDigits((prev) => {
      if (prev.length >= MAX_DIGITS) return prev;
      if (prev === '' || prev === '0') return digit;
      return `${prev}${digit}`;
    });
  };

  const handleTripleZero = () => {
    setAmountDigits((prev) => {
      if (!prev || prev === '0') return '';
      const next = `${prev}000`;
      return next.length > MAX_DIGITS ? prev : next;
    });
  };

  const handleBackspace = () => {
    setAmountDigits((prev) => prev.slice(0, -1));
  };

  const handleClear = () => {
    setAmountDigits('');
  };

  const navigateAfterSave = () => {
    const settingsState = useSettingsStore.getState();
    if (settingsState.justCreatedWallet) {
      settingsState.clearJustCreatedWallet();
      router.replace('/(tabs)' as any);
      return;
    }
    router.back();
  };

  const handleSave = async () => {
    const numericAmount = Number.parseInt(amountDigits, 10) || 0;
    if (numericAmount <= 0) {
      showToast({ type: 'error', message: t('addTx.enterValidAmount') });
      return;
    }
    if (selectedDateKey > toDateKey(new Date())) {
      showToast({ type: 'error', message: t('addTx.futureDateError') });
      return;
    }

    const finalNote =
      note.trim() ||
      activeCategory?.name ||
      (isExpense ? t('addTx.expense') : t('addTx.income'));

    await addTransaction({
      type: txType,
      amount: numericAmount,
      categoryId: activeCategory?.id ?? (isExpense ? 'exp-other' : 'inc-other'),
      walletName: effectiveWallet || t('addTx.unassignedWallet'),
      note: finalNote,
      date: selectedDateKey,
      time: selectedTime,
    });

    if (isFromQr) {
      const detectedApps = hasLoadedInstalledApps
        ? installedApps
        : await getInstalledBankingApps().catch(() => []);
      if (!hasLoadedInstalledApps) {
        setInstalledApps(detectedApps);
        setHasLoadedInstalledApps(true);
      }

      const selectedWalletObj = storeWallets.find((w) => w.name === effectiveWallet);
      if (selectedWalletObj) {
        if (selectedWalletObj.type === 'cash') {
          showToast({ type: 'success', message: t('addTx.savedSuccess') });
          navigateAfterSave();
          return;
        }

        const catalogEntry = findBankingAppByKey(
          selectedWalletObj.icon ||
            selectedWalletObj.linkedAppPackage ||
            selectedWalletObj.bankName ||
            selectedWalletObj.name,
        );
        const installedMatch = catalogEntry
          ? detectedApps.find((a) => a.key === catalogEntry.key)
          : undefined;

        if (!installedMatch) {
          showToast({
            type: 'info',
            message: catalogEntry
              ? t('qr.savedAppNotInstalled', { bank: catalogEntry.name })
              : t('addTx.savedSuccess'),
          });
          navigateAfterSave();
          return;
        }

        if (!supportsVietQrDeeplink(installedMatch) && params.qrBankBin && params.qrAccountNumber) {
          setDynamicQrState({
            app: installedMatch,
            amount: numericAmount,
            description: finalNote,
          });
          return;
        }

        const transferResult = await openBankingAppWithTransfer({
          senderAppKey: installedMatch.key,
          recipientBankBin: params.qrBankBin || undefined,
          recipientAccountNumber: params.qrAccountNumber || undefined,
          recipientName: params.qrRecipientName || undefined,
          amount: numericAmount,
          description: finalNote,
        });
        showToast({
          type: transferResult.opened ? 'success' : 'info',
          message:
            transferResult.mode === 'vietqr_deeplink'
              ? t('qr.openingBankApp', { bank: transferResult.appName || installedMatch.name })
              : transferResult.mode === 'app_scheme'
                ? t('qr.openingWalletWithCopy', { bank: transferResult.appName || installedMatch.name })
                : t('qr.copiedTransferFallback'),
        });
        navigateAfterSave();
        return;
      }

      if (detectedApps.length === 0) {
        showToast({ type: 'success', message: t('addTx.savedSuccess') });
        navigateAfterSave();
        return;
      }

      setPendingQrTransfer({ amount: numericAmount, description: finalNote });
      setShowBankPickerSheet(true);
      return;
    }

    showToast({ type: 'success', message: t('addTx.savedSuccess') });
    navigateAfterSave();
  };

  const handleSelectBankForQrPay = async (app: BankingAppInfo) => {
    if (!pendingQrTransfer) return;
    setShowBankPickerSheet(false);

    if (!supportsVietQrDeeplink(app) && params.qrBankBin && params.qrAccountNumber) {
      setDynamicQrState({
        app,
        amount: pendingQrTransfer.amount,
        description: pendingQrTransfer.description,
      });
      return;
    }

    const transferResult = await openBankingAppWithTransfer({
      senderAppKey: app.key,
      recipientBankBin: params.qrBankBin || undefined,
      recipientAccountNumber: params.qrAccountNumber || undefined,
      recipientName: params.qrRecipientName || undefined,
      amount: pendingQrTransfer.amount,
      description: pendingQrTransfer.description,
    });
    showToast({
      type: transferResult.opened ? 'success' : 'info',
      message:
        transferResult.mode === 'vietqr_deeplink'
          ? t('qr.openingBankApp', { bank: app.name })
          : transferResult.mode === 'app_scheme'
            ? t('qr.openingWalletWithCopy', { bank: app.name })
            : t('qr.copiedTransferFallback'),
    });
    navigateAfterSave();
  };

  const handleSkipBankAndClose = () => {
    setShowBankPickerSheet(false);
    showToast({ type: 'success', message: t('addTx.savedSuccess') });
    navigateAfterSave();
  };

  const handleOpenInScreenAddWallet = () => {
    setShowWalletModal(false);
    setShowAddWalletModal(true);
  };

  const formattedAmount = formatNumberDots(amountDigits, i18n.language);

  return (
    <View className="flex-1 bg-[#FDF8F2]" style={{ paddingTop: insets.top }}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        className="flex-1 self-center w-full"
        style={{ maxWidth: isTablet ? maxContentWidth : undefined }}
      >
        {/* Top Modal Handle + Close Button */}
        <Pressable
          accessible={false}
          onPress={() => {
            Keyboard.dismiss();
            setShowKeypad(false);
          }}
        >
          <View className="flex-row items-center justify-between px-4 pt-2 pb-1">
            <View className="w-11" />
            <View className="h-1.5 w-10 rounded-full bg-[#E5DCD0]" />
            <Pressable
              onPress={() => router.back()}
              hitSlop={8}
              className="h-11 w-11 rounded-full bg-white border border-[#EFE6DA] items-center justify-center shadow-sm"
              accessibilityRole="button"
              accessibilityLabel={t('dateTime.cancel')}
            >
              <X size={20} color="#4B5563" />
            </Pressable>
          </View>
        </Pressable>

        <ScrollView
          className="flex-1 px-4"
          contentContainerStyle={{ flexGrow: 1, paddingBottom: 10 }}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <Pressable
            accessible={false}
            style={{ flexGrow: 1 }}
            onPress={() => {
              Keyboard.dismiss();
              setShowKeypad(false);
            }}
          >
          {isFromQr ? (
            <View className="flex-row items-center gap-x-2.5 bg-[#ECFDF5] border border-[#A7F3D0] rounded-2xl px-3.5 py-2.5 mb-2.5">
              <View className="h-8 w-8 rounded-xl bg-white items-center justify-center">
                <QrCode size={16} color="#059669" />
              </View>
              <View className="flex-1 min-w-0">
                <Text className="text-xs font-extrabold text-[#065F46]" numberOfLines={1}>
                  {params.qrRecipientName || params.qrBankName || t('qr.bannerTitle')}
                </Text>
                <Text className="text-[11px] font-medium text-[#047857]" numberOfLines={1}>
                  {[params.qrBankName, params.qrAccountNumber].filter(Boolean).join(' • ') ||
                    t('qr.bannerSub')}
                </Text>
              </View>
            </View>
          ) : null}

          {params.planName ? (
            <View className="flex-row items-center gap-x-2 bg-[#FFF0EA] border border-[#FFD6C4] rounded-2xl px-3.5 py-2.5 mb-2.5">
              <BellRing size={16} color="#FF6B35" />
              <Text className="text-xs font-semibold text-[#FF6B35] flex-1">
                {t('addTx.fromRecurring', { name: params.planName })}
              </Text>
            </View>
          ) : null}

          {/* Chi tiêu / Thu nhập Toggle */}
          <View style={styles.toggleWrap}>
            <Pressable
              onPress={() => handleToggleType('expense')}
              style={[styles.toggleBtn, isExpense && styles.toggleExpenseActive]}
              accessibilityRole="tab"
              accessibilityState={{ selected: isExpense }}
            >
              <View className="h-2.5 w-2.5 rounded-full bg-[#EF4444]" />
              <Text
                style={[
                  styles.toggleText,
                  isExpense ? styles.toggleExpenseText : styles.toggleInactiveText,
                ]}
              >
                {t('addTx.expense')}
              </Text>
            </Pressable>

            <Pressable
              onPress={() => handleToggleType('income')}
              style={[styles.toggleBtn, !isExpense && styles.toggleIncomeActive]}
              accessibilityRole="tab"
              accessibilityState={{ selected: !isExpense }}
            >
              <View className="h-2.5 w-2.5 rounded-full bg-[#10B981]" />
              <Text
                style={[
                  styles.toggleText,
                  !isExpense ? styles.toggleIncomeText : styles.toggleInactiveText,
                ]}
              >
                {t('addTx.income')}
              </Text>
            </Pressable>
          </View>

          {/* Large Amount Display — tap to open custom numpad */}
          <Pressable
            onPress={(e) => {
              e.stopPropagation();
              Keyboard.dismiss();
              setShowKeypad(true);
            }}
            style={[
              styles.amountCard,
              isExpense ? styles.amountCardExpense : styles.amountCardIncome,
              showKeypad && { borderColor: accentColor, borderWidth: 1.5 },
              { paddingVertical: isSmallDevice ? 10 : 14 },
            ]}
            accessibilityRole="button"
            accessibilityLabel={t('addTx.enterValidAmount')}
          >
            <Text
              style={[
                styles.amountText,
                {
                  fontSize: isSmallDevice ? 30 : 36,
                  color: isExpense ? '#EF4444' : '#10B981',
                },
              ]}
              numberOfLines={1}
              adjustsFontSizeToFit
            >
              {formatAmountInputDisplay(
                formattedAmount,
                isExpense ? '-' : '+',
                currentCurrency,
              )}
            </Text>
          </Pressable>

          {/* Note Input Pill */}
          <View className="flex-row items-center bg-white border border-[#EDE3D6] rounded-2xl px-3.5 py-2.5 mb-2.5 shadow-sm">
            <Pencil size={16} color={accentColor} />
            <TextInput
              className="flex-1 ml-2.5 text-sm font-medium text-text-main py-0.5"
              placeholder={
                isExpense
                  ? t('addTx.expenseNotePlaceholder')
                  : t('addTx.incomeNotePlaceholder')
              }
              placeholderTextColor="#9CA3AF"
              value={note}
              onChangeText={setNote}
              onFocus={() => setShowKeypad(false)}
              returnKeyType="done"
            />
          </View>

          {/* Date/Time & Wallet Selector */}
          <View className="flex-row gap-2.5 mb-3.5">
            <Pressable
              onPress={() => {
                Keyboard.dismiss();
                setShowKeypad(false);
                setShowDateModal(true);
              }}
              className="flex-1 min-h-[44px] flex-row items-center justify-between bg-white border border-[#EDE3D6] rounded-2xl px-3 py-2 shadow-sm"
              accessibilityRole="button"
            >
              <View className="flex-row items-center gap-x-2 flex-1 pr-1">
                <Calendar size={16} color={accentColor} />
                <Text className="text-xs font-bold text-text-main" numberOfLines={1}>
                  {getFriendlyDateLabel(selectedDateKey, selectedTime, i18n.language)}
                </Text>
              </View>
              <ChevronDown size={15} color="#9CA3AF" />
            </Pressable>

            <Pressable
              onPress={() => {
                Keyboard.dismiss();
                setShowKeypad(false);
                setShowWalletModal(true);
              }}
              className="flex-1 min-h-[44px] flex-row items-center justify-between bg-white border border-[#EDE3D6] rounded-2xl px-3 py-2 shadow-sm"
              accessibilityRole="button"
            >
              <View className="flex-row items-center gap-x-2 flex-1 pr-1">
                {activeWalletObj ? (
                  <PaymentSourceIcon
                    type={activeWalletObj.type}
                    iconKey={activeWalletObj.icon || activeWalletObj.linkedAppPackage}
                    iconBase64={activeWalletObj.iconBase64}
                    brandColor={activeWalletObj.color}
                    size={22}
                  />
                ) : (
                  <Landmark size={16} color={accentColor} />
                )}
                <Text
                  className={`text-xs font-bold ${
                    effectiveWallet ? 'text-text-main' : 'text-text-muted'
                  }`}
                  numberOfLines={1}
                >
                  {effectiveWallet || t('addTx.selectWallet')}
                </Text>
              </View>
              <ChevronDown size={15} color="#9CA3AF" />
            </Pressable>
          </View>

          {/* Categories Grid */}
          <View className="flex-row items-center justify-between mb-2 px-0.5">
            <View className="flex-row items-center gap-x-2">
              <Text className="text-[11px] font-extrabold tracking-wider text-text-muted uppercase">
                {isExpense ? t('addTx.expenseCategories') : t('addTx.incomeCategories')}
              </Text>
              <Text className="text-[11px] font-bold" style={{ color: accentColor }}>
                ({filteredCategories.length})
              </Text>
            </View>
            <Pressable
              onPress={() => router.push('/categories')}
              hitSlop={8}
              style={styles.manageCatBtn}
              accessibilityRole="button"
            >
              <SlidersHorizontal size={12} color={accentColor} />
              <Text style={[styles.manageCatText, { color: accentColor }]}>
                {t('addTx.manageCategories')}
              </Text>
            </Pressable>
          </View>

          <View className="flex-row flex-wrap justify-between gap-y-2">
            {filteredCategories.map((cat) => (
              <CategoryTile
                key={cat.id}
                cat={cat}
                isSelected={activeCategory?.id === cat.id}
                isExpense={isExpense}
                isSmallDevice={isSmallDevice}
                onSelect={(id) => {
                  setShowKeypad(false);
                  setSelectedCategoryId(id);
                }}
              />
            ))}
            <Pressable
              onPress={() => {
                setShowKeypad(false);
                router.push('/categories');
              }}
              style={[
                styles.catCard,
                styles.addCatTile,
                { paddingVertical: isSmallDevice ? 8 : 10 },
              ]}
              accessibilityRole="button"
            >
              <View style={styles.addCatIcon}>
                <Plus size={18} color={accentColor} strokeWidth={2.5} />
              </View>
              <Text style={[styles.catLabel, { color: accentColor }]} numberOfLines={1}>
                {t('addTx.addCategoryTile')}
              </Text>
            </Pressable>
          </View>
          </Pressable>
        </ScrollView>

        {showKeypad ? (
          <NumericKeypad
            onDigit={handleDigit}
            onTripleZero={handleTripleZero}
            onClear={handleClear}
            onBackspace={handleBackspace}
            onSave={handleSave}
            accentColor={accentColor}
          />
        ) : (
          <View
            className="bg-[#FDF8F2] border-t border-[#ECE1D3] px-4 pt-3"
            style={{ paddingBottom: Math.max(insets.bottom, 14) }}
          >
            <Pressable
              onPress={handleSave}
              className="h-14 rounded-2xl flex-row items-center justify-center gap-x-2 shadow-sm active:opacity-85"
              style={{ backgroundColor: accentColor }}
              accessibilityRole="button"
              accessibilityLabel={t('addTx.saveKey')}
            >
              <Check size={20} color="#FFFFFF" strokeWidth={3} />
              <Text className="text-base font-extrabold tracking-wide text-white">
                {t('addTx.saveKey')}
              </Text>
            </Pressable>
          </View>
        )}
      </KeyboardAvoidingView>

      {/* Date & Analog Clock Picker */}
      <DateTimePickerModal
        visible={showDateModal}
        dateKey={selectedDateKey}
        time={selectedTime}
        accentColor={accentColor}
        onClose={() => setShowDateModal(false)}
        onConfirm={(nextDate, nextTime) => {
          setSelectedDateKey(nextDate);
          setSelectedTime(nextTime);
          setShowDateModal(false);
        }}
      />

      {/* Wallet Picker Bottom Sheet */}
      <AnimatedBottomSheet
        visible={showWalletModal}
        onClose={() => setShowWalletModal(false)}
      >
        <Text className="text-base font-extrabold text-text-main mb-3">
          {t('addTx.chooseWalletTitle')}
        </Text>

        {storeWallets.length === 0 ? (
          <View className="bg-[#FAF5EE] rounded-2xl p-4 mb-3 border border-[#EDE3D6]">
            <Text className="text-xs font-medium text-text-muted text-center">
              {t('addTx.noWalletsYet')}
            </Text>
          </View>
        ) : (
          <View className="gap-y-2 mb-3">
            {storeWallets.map((wallet) => {
              const active = wallet.name === effectiveWallet;
              return (
                <Pressable
                  key={wallet.id}
                  onPress={() => {
                    setSelectedWallet(wallet.name);
                    setShowWalletModal(false);
                  }}
                  className={`flex-row items-center justify-between rounded-2xl px-4 py-3 border ${
                    active
                      ? 'bg-[#FFF0EA] border-[#FF6B35]'
                      : 'bg-[#FAF5EE] border-[#EDE3D6]'
                  }`}
                >
                  <View className="flex-row items-center gap-x-3 flex-1 pr-2">
                    <PaymentSourceIcon
                      type={wallet.type}
                      iconKey={wallet.icon || wallet.linkedAppPackage}
                      iconBase64={wallet.iconBase64}
                      brandColor={wallet.color}
                      size={38}
                    />
                    <View className="flex-1 min-w-0">
                      <Text
                        className={`text-sm font-bold ${
                          active ? 'text-[#FF6B35]' : 'text-text-main'
                        }`}
                        numberOfLines={1}
                      >
                        {wallet.name}
                      </Text>
                      <Text className="text-xs text-text-muted mt-0.5" numberOfLines={1}>
                        {t('addTx.walletBalance', {
                          balance: formatVnd(wallet.balance),
                        })}
                      </Text>
                    </View>
                  </View>
                  {active ? <Check size={18} color="#FF6B35" strokeWidth={2.5} /> : null}
                </Pressable>
              );
            })}
          </View>
        )}

        <Pressable
          onPress={handleOpenInScreenAddWallet}
          className="flex-row items-center justify-center gap-x-2 rounded-2xl py-3 border border-dashed border-[#FF6B35] bg-[#FFF8F4]"
          accessibilityRole="button"
        >
          <PlusCircle size={17} color="#FF6B35" />
          <Text className="text-xs font-extrabold text-[#FF6B35]">
            {t('addTx.otherWallet')}
          </Text>
        </Pressable>
      </AnimatedBottomSheet>

      {/* In-Screen Add Funding Source Popup */}
      <AddWalletModal
        visible={showAddWalletModal}
        onClose={() => setShowAddWalletModal(false)}
        onCreated={(wallet) => setSelectedWallet(wallet.name)}
      />

      {/* Bank App Picker Sheet after QR Transaction Save */}
      <AnimatedBottomSheet
        visible={showBankPickerSheet}
        onClose={handleSkipBankAndClose}
      >
        <Text className="text-base font-extrabold text-text-main mb-1">
          {t('qr.chooseBankToPayTitle')}
        </Text>
        <Text className="text-xs text-text-muted mb-3">
          {t('qr.chooseBankToPaySub')}
        </Text>

        <ScrollView
          style={{ maxHeight: 280 }}
          showsVerticalScrollIndicator={false}
          className="mb-3"
        >
          <View className="gap-y-2">
            {qrBankChoices.map((app) => (
              <Pressable
                key={app.key}
                onPress={() => handleSelectBankForQrPay(app)}
                className="flex-row items-center justify-between rounded-2xl px-3.5 py-2.5 border bg-[#FAF5EE] border-[#EDE3D6]"
              >
                <View className="flex-row items-center gap-x-3 flex-1 pr-2">
                  <PaymentSourceIcon
                    type={app.category}
                    iconKey={app.key}
                    iconBase64={app.iconBase64}
                    brandColor={app.brandColor}
                    size={38}
                  />
                  <View className="flex-1 min-w-0">
                    <Text className="text-sm font-bold text-text-main" numberOfLines={1}>
                      {app.name}
                    </Text>
                    <Text className="text-[11px] text-text-muted" numberOfLines={1}>
                      {app.isInstalled ? `${t('profile.installedBadge')} • ` : ''}
                      {app.supportsVietQrDeeplink
                        ? t('qr.autofillSupported')
                        : t('qr.openAndCopyHint')}
                    </Text>
                  </View>
                </View>
                <QrCode size={16} color="#FF6B35" />
              </Pressable>
            ))}
          </View>
        </ScrollView>

        <Pressable
          onPress={handleSkipBankAndClose}
          className="flex-row items-center justify-center rounded-2xl py-3 bg-[#F3ECE3]"
          accessibilityRole="button"
        >
          <Text className="text-xs font-extrabold text-text-main">
            {t('qr.saveOnly')}
          </Text>
        </Pressable>
      </AnimatedBottomSheet>

      {/* Dynamic VietQR Sheet for E-Wallets */}
      <DynamicVietQrSheet
        visible={Boolean(dynamicQrState)}
        onClose={() => {
          setDynamicQrState(null);
          navigateAfterSave();
        }}
        walletApp={dynamicQrState?.app ?? null}
        recipientBankBin={params.qrBankBin ?? ''}
        recipientBankName={params.qrBankName}
        recipientAccountNumber={params.qrAccountNumber ?? ''}
        recipientName={params.qrRecipientName}
        amount={dynamicQrState?.amount ?? 0}
        description={dynamicQrState?.description ?? ''}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  toggleWrap: {
    flexDirection: 'row',
    borderRadius: 999,
    backgroundColor: '#F3ECE3',
    padding: 4,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#EAE0D3',
  },
  toggleBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 10,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: 'transparent',
  },
  toggleExpenseActive: {
    backgroundColor: '#FEF2F2',
    borderColor: '#FECACA',
  },
  toggleIncomeActive: {
    backgroundColor: '#ECFDF5',
    borderColor: '#A7F3D0',
  },
  toggleText: {
    fontSize: 14,
    fontFamily: 'BeVietnamPro_800ExtraBold',
  },
  toggleExpenseText: {
    color: '#EF4444',
  },
  toggleIncomeText: {
    color: '#10B981',
  },
  toggleInactiveText: {
    color: '#6B7280',
  },
  catCard: {
    width: '23.5%',
    borderRadius: 16,
    paddingHorizontal: 4,
    alignItems: 'center',
    borderWidth: 1,
  },
  catCardExpenseActive: {
    backgroundColor: '#FFF5F0',
    borderColor: '#FF6B35',
  },
  catCardIncomeActive: {
    backgroundColor: '#ECFDF5',
    borderColor: '#10B981',
  },
  catCardDefault: {
    backgroundColor: '#FFFFFF',
    borderColor: '#EFE6DA',
  },
  catLabel: {
    marginTop: 4,
    fontSize: 11,
    fontFamily: 'BeVietnamPro_700Bold',
    textAlign: 'center',
  },
  catLabelExpenseActive: {
    color: '#FF6B35',
  },
  catLabelIncomeActive: {
    color: '#10B981',
  },
  catLabelDefault: {
    color: '#1F2937',
  },
  amountCard: {
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 20,
    borderWidth: 1,
    paddingHorizontal: 14,
    marginBottom: 10,
  },
  amountCardExpense: {
    backgroundColor: '#FFF7F5',
    borderColor: '#FEE2E2',
  },
  amountCardIncome: {
    backgroundColor: '#F2FDF8',
    borderColor: '#D1FAE5',
  },
  amountText: {
    fontFamily: 'BeVietnamPro_800ExtraBold',
    letterSpacing: -0.5,
    fontVariant: ['tabular-nums'],
  },
  manageCatBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#EDE3D6',
  },
  manageCatText: {
    fontSize: 11,
    fontFamily: 'BeVietnamPro_700Bold',
  },
  addCatTile: {
    backgroundColor: '#FFFDF9',
    borderColor: '#E5D5C3',
    borderStyle: 'dashed',
    justifyContent: 'center',
  },
  addCatIcon: {
    width: 34,
    height: 34,
    borderRadius: 12,
    backgroundColor: '#FFF0EA',
    alignItems: 'center',
    justifyContent: 'center',
  },
});