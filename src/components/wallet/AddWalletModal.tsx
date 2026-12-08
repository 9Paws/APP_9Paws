import React, { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  Text,
  View,
} from 'react-native';
import { useTranslation } from 'react-i18next';

import {
  getAllBankingAppsSorted,
  getInstalledBankingApps,
  type BankingAppInfo,
} from '@/plugins/expo-banking-apps-detector/src/BankingAppsDetector';
import { useSettingsStore, type WalletItem } from '@/stores/settings.store';
import { AnimatedSwitch } from '@/components/ui/AnimatedSwitch';
import { Button } from '@/components/ui/Button';
import { Dropdown, type DropdownOption } from '@/components/ui/Dropdown';
import { Input } from '@/components/ui/Input';
import { PaymentSourceIcon } from '@/components/wallet/PaymentSourceIcon';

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

  const wallets = useSettingsStore((s) => s.wallets);
  const addWallet = useSettingsStore((s) => s.addWallet);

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
  const [balance, setBalance] = useState('');
  const [isDefaultSource, setIsDefaultSource] = useState(true);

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
    setBalance('');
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
  }, [visible, externalInstalledApps, localInstalledApps.length]);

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

  const handleCreateWallet = async () => {
    if (!selectedMoneySource) return;

    const balanceNum = parseFloat(balance.replace(/[^0-9]/g, '')) || 0;
    const isCash = selectedMoneySource === 'cash';
    const baseName = isCash
      ? t('profile.moneySourceCash')
      : selectedBankApp?.name || t('profile.moneySourceBank');
    const trimmedNickname = nickname.trim();
    const trimmedAccount = accountNumber.trim();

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
    onCreated?.(newSource);
    onClose();
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
    >
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'padding'}
        className="flex-1 justify-end bg-black/50"
      >
        <Pressable className="flex-1" onPress={onClose} />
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
                  value={nickname}
                  onChangeText={setNickname}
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
              value={balance}
              onChangeText={setBalance}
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
  );
});