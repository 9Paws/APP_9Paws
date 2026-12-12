import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Keyboard,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';

import {
  getAllBankingAppsSorted,
  getInstalledBankingApps,
  type BankingAppInfo,
} from '@/plugins/expo-banking-apps-detector/src/BankingAppsDetector';
import { useAuthStore } from '@/stores/auth.store';
import { useSettingsStore, type WalletItem } from '@/stores/settings.store';
import { AnimatedSwitch } from '@/components/ui/AnimatedSwitch';
import { Button } from '@/components/ui/Button';
import { Dropdown, type DropdownOption } from '@/components/ui/Dropdown';
import { Input } from '@/components/ui/Input';
import { NumericKeypad } from '@/components/add/NumericKeypad';
import { PaymentSourceIcon } from '@/components/wallet/PaymentSourceIcon';
import { formatNumberDots, getCurrencyMeta } from '@/lib/format';

const MAX_BALANCE_DIGITS = 12;

interface AddWalletModalProps {
  visible: boolean;
  onClose: () => void;
  installedBankApps?: BankingAppInfo[];
  onCreated?: (wallet: WalletItem) => void;
}

export const AddWalletModal = React.memo(function AddWalletModal({
  visible,
  onClose,
  installedBankApps: externalInstalledApps,
  onCreated,
}: AddWalletModalProps) {
  const { t, i18n } = useTranslation();
  const isVietnamese = i18n.language.startsWith('vi');
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();

  const user = useAuthStore((s) => s.user);
  const wallets = useSettingsStore((s) => s.wallets);
  const addWallet = useSettingsStore((s) => s.addWallet);
  const currentCurrency = useSettingsStore((s) => s.currentCurrency);
  const currencySymbol = getCurrencyMeta(currentCurrency).symbol;

  const [localInstalledApps, setLocalInstalledApps] = useState<BankingAppInfo[]>(
    externalInstalledApps ?? [],
  );
  const [isDetectingApps, setIsDetectingApps] = useState(false);

  const [selectedMoneySource, setSelectedMoneySource] = useState<'cash' | 'bank' | 'wallet' | null>(
    null,
  );
  const [selectedBankApp, setSelectedBankApp] = useState<BankingAppInfo | null>(null);
  const [nickname, setNickname] = useState('');
  const [accountNumber, setAccountNumber] = useState('');
  const [accountHolder, setAccountHolder] = useState('');
  const [balance, setBalance] = useState('');
  const [showBalanceKeypad, setShowBalanceKeypad] = useState(false);
  const [isDefaultSource, setIsDefaultSource] = useState(true);
  const scrollViewRef = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const balanceFieldYRef = useRef(0);

  useEffect(() => {
    if (!showBalanceKeypad) return;
    const timer = setTimeout(() => {
      scrollViewRef.current?.scrollTo({
        y: Math.max(0, balanceFieldYRef.current - 20),
        animated: true,
      });
    }, 60);
    return () => clearTimeout(timer);
  }, [showBalanceKeypad]);

  useEffect(() => {
    if (externalInstalledApps && externalInstalledApps.length > 0) {
      setLocalInstalledApps(externalInstalledApps);
    }
  }, [externalInstalledApps]);

  useEffect(() => {
    if (!visible) return;

    setSelectedMoneySource(null);
    setSelectedBankApp(null);
    setNickname('');
    setAccountNumber('');
    setAccountHolder((user?.fullName || '').trim().toUpperCase());
    setBalance('');
    setShowBalanceKeypad(false);
    setIsDefaultSource(true);

    if (externalInstalledApps && externalInstalledApps.length > 0) {
      setIsDetectingApps(false);
      return;
    }

    let cancelled = false;
    setIsDetectingApps(localInstalledApps.length === 0);
    getInstalledBankingApps()
      .then((apps) => {
        if (!cancelled) {
          setLocalInstalledApps(apps);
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
  }, [visible, externalInstalledApps, localInstalledApps.length, user?.fullName]);

  const effectiveInstalledApps =
    externalInstalledApps && externalInstalledApps.length > 0
      ? externalInstalledApps
      : localInstalledApps;

  const allBankApps = useMemo(
    () => getAllBankingAppsSorted(effectiveInstalledApps),
    [effectiveInstalledApps],
  );

  const moneySourceOptions = useMemo<DropdownOption[]>(() => {
    const options: DropdownOption[] = [
      {
        value: 'cash',
        label: t('profile.moneySourceCash'),
        icon: <PaymentSourceIcon type="cash" size={36} />,
      },
    ];

    for (const app of allBankApps) {
      const localizedDescription =
        (isVietnamese ? app.fullNameVi : app.fullNameEn) || undefined;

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

  const handleCreateWallet = async () => {
    if (!selectedMoneySource) return;

    const balanceNum = parseFloat(balance.replace(/[^0-9]/g, '')) || 0;
    const isCash = selectedMoneySource === 'cash';
    const baseName = isCash
      ? t('profile.moneySourceCash')
      : selectedBankApp?.name || t('profile.moneySourceBank');
    const trimmedNickname = nickname.trim();
    const trimmedAccount = accountNumber.trim();
    const trimmedAccountHolder = accountHolder.trim().toUpperCase();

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
      accountHolder: !isCash ? trimmedAccountHolder || undefined : undefined,
    };

    await addWallet(newSource);
    onCreated?.(newSource);
    onClose();
  };

  const handleBalanceDigit = (digit: string) => {
    setBalance((prev) => {
      if (prev.length >= MAX_BALANCE_DIGITS) return prev;
      if (prev === '' || prev === '0') return digit;
      return `${prev}${digit}`;
    });
  };

  const handleBalanceTripleZero = () => {
    setBalance((prev) => {
      if (!prev || prev === '0') return '';
      const next = `${prev}000`;
      return next.length > MAX_BALANCE_DIGITS ? prev : next;
    });
  };

  const handleBalanceBackspace = () => {
    setBalance((prev) => prev.slice(0, -1));
  };

  const handleBalanceClear = () => {
    setBalance('');
  };

  const formattedBalanceDisplay = balance
    ? formatNumberDots(balance, i18n.language)
    : '';

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      statusBarTranslucent
      onRequestClose={onClose}
    >
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'padding'}
        enabled={!showBalanceKeypad}
        className="flex-1 justify-end bg-black/50"
      >
        <Pressable
          className="flex-1"
          onPress={() => {
            Keyboard.dismiss();
            setShowBalanceKeypad(false);
            onClose();
          }}
        />
        <View
          className="bg-white rounded-t-3xl shadow-2xl overflow-hidden"
          style={{ maxHeight: Math.round(height * 0.88) }}
        >
          {/* Fixed Header */}
          <Pressable
            accessible={false}
            onPress={() => {
              Keyboard.dismiss();
              setShowBalanceKeypad(false);
            }}
          >
            <View className="px-5 pt-3.5 pb-3 border-b border-[#F3EAE0]">
              <View className="mb-3 items-center">
                <View className="h-1 w-12 rounded-full bg-gray-200" />
              </View>
              <Text className="text-lg font-extrabold text-text-main text-center">
                {t('profile.modalAddSourceTitle')}
              </Text>
            </View>
          </Pressable>

          {/* Scrollable Body */}
          <ScrollView
            ref={scrollViewRef}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
            bounces={false}
            nestedScrollEnabled
            style={{ flexShrink: 1 }}
            contentContainerStyle={{
              flexGrow: 1,
              paddingHorizontal: 20,
              paddingTop: 14,
              paddingBottom: 16,
            }}
          >
            <Pressable
              accessible={false}
              style={{ flexGrow: 1 }}
              onPress={() => {
                Keyboard.dismiss();
                setShowBalanceKeypad(false);
              }}
            >
            <Dropdown
              label={t('profile.moneySourceLabel')}
              placeholder={t('profile.selectMoneySource')}
              value={selectedBankApp?.key || selectedMoneySource}
              options={moneySourceOptions}
              searchable
              searchPlaceholder={t('profile.searchBankPlaceholder')}
              onChange={(value) => {
                setShowBalanceKeypad(false);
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
                  value={nickname}
                  onChangeText={setNickname}
                  onFocus={() => setShowBalanceKeypad(false)}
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
                  value={accountNumber}
                  onChangeText={setAccountNumber}
                  onFocus={() => setShowBalanceKeypad(false)}
                  keyboardType="numeric"
                  className="mb-1"
                />
                <Text className="text-xs text-text-muted mb-4 font-sans">
                  {t('profile.accountNumberHelper')}
                </Text>
                <Input
                  label={t('profile.accountHolderLabel')}
                  placeholder={t('profile.accountHolderPlaceholder')}
                  value={accountHolder}
                  onChangeText={(text) => setAccountHolder(text.toUpperCase())}
                  autoCapitalize="characters"
                  onFocus={() => setShowBalanceKeypad(false)}
                  className="mb-4"
                />
              </>
            )}

            <View
              className="mb-4"
              onLayout={(e) => {
                balanceFieldYRef.current = e.nativeEvent.layout.y;
              }}
            >
              <Text className="mb-2 text-sm font-medium text-text-main">
                {t('profile.initialBalanceLabel')}
              </Text>
              <Pressable
                onPress={(e) => {
                  e.stopPropagation();
                  Keyboard.dismiss();
                  setShowBalanceKeypad(true);
                }}
                className={`flex-row items-center justify-between h-14 px-4 rounded-2xl border bg-white ${
                  showBalanceKeypad ? 'border-brand' : 'border-gray-200'
                }`}
                accessibilityRole="button"
                accessibilityLabel={t('profile.initialBalanceLabel')}
              >
                <Text
                  className={`text-base font-bold ${
                    formattedBalanceDisplay ? 'text-text-main' : 'text-gray-400'
                  }`}
                  style={{ fontVariant: ['tabular-nums'] }}
                >
                  {formattedBalanceDisplay || t('profile.initialBalancePlaceholder')}
                </Text>
                <Text className="text-sm font-bold text-text-muted">{currencySymbol}</Text>
              </Pressable>
            </View>

            <View className="flex-row items-center justify-between mb-2">
              <Text className="text-sm font-bold text-text-main">{t('profile.setAsDefault')}</Text>
              <AnimatedSwitch
                value={isDefaultSource}
                onValueChange={setIsDefaultSource}
                trackColor={{ false: '#E5E7EB', true: '#F15C22' }}
                thumbColor="#FFFFFF"
              />
            </View>
            </Pressable>
          </ScrollView>

          {/* Sticky Footer */}
          {!showBalanceKeypad && (
            <View
              style={{
                paddingHorizontal: 20,
                paddingTop: 12,
                paddingBottom: Math.max(insets.bottom, 16),
                borderTopWidth: 1,
                borderTopColor: '#F3EAE0',
                backgroundColor: '#FFFFFF',
              }}
            >
              <Button
                title={t('profile.confirmAddSource')}
                onPress={handleCreateWallet}
                disabled={!selectedMoneySource}
                variant="primary"
              />
            </View>
          )}

          {showBalanceKeypad && (
            <NumericKeypad
              onDigit={handleBalanceDigit}
              onTripleZero={handleBalanceTripleZero}
              onClear={handleBalanceClear}
              onBackspace={handleBalanceBackspace}
              onSave={() => setShowBalanceKeypad(false)}
              accentColor="#F15C22"
              saveLabel={t('common.done')}
            />
          )}
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
});