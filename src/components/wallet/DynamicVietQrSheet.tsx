import React, { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, Text, View } from 'react-native';
import { Image } from 'expo-image';
import * as Clipboard from 'expo-clipboard';
import { useTranslation } from 'react-i18next';
import { Copy, ExternalLink, QrCode, Share2, X } from 'lucide-react-native';

import type {
  BankingAppCatalogEntry,
  BankingAppInfo,
} from '@/plugins/expo-banking-apps-detector/src/BankingAppsDetector';
import { formatVnd } from '@/lib/format';
import {
  buildDynamicVietQrImageUrl,
  openBankingAppWithTransfer,
  shareDynamicVietQrImage,
} from '@/lib/vietqr';
import { useToastStore } from '@/stores/toast.store';
import { AnimatedBottomSheet } from '@/components/ui/AnimatedBottomSheet';
import { PaymentSourceIcon } from '@/components/wallet/PaymentSourceIcon';

interface DynamicVietQrSheetProps {
  visible: boolean;
  onClose: () => void;
  walletApp: BankingAppCatalogEntry | BankingAppInfo | null;
  recipientBankBin: string;
  recipientBankName?: string;
  recipientAccountNumber: string;
  recipientName?: string;
  amount: number;
  description: string;
}

export const DynamicVietQrSheet = React.memo(function DynamicVietQrSheet({
  visible,
  onClose,
  walletApp,
  recipientBankBin,
  recipientBankName,
  recipientAccountNumber,
  recipientName,
  amount,
  description,
}: DynamicVietQrSheetProps) {
  const { t } = useTranslation();
  const showToast = useToastStore((s) => s.showToast);

  const [isImageLoading, setIsImageLoading] = useState(true);
  const [hasImageError, setHasImageError] = useState(false);
  const [isSharing, setIsSharing] = useState(false);
  const [isOpeningApp, setIsOpeningApp] = useState(false);

  const qrImageUrl = useMemo(() => {
    if (!recipientBankBin || !recipientAccountNumber) return '';
    return buildDynamicVietQrImageUrl({
      bankBin: recipientBankBin,
      accountNumber: recipientAccountNumber,
      amount,
      description,
      recipientName,
      template: 'compact2',
    });
  }, [recipientBankBin, recipientAccountNumber, amount, description, recipientName]);

  useEffect(() => {
    if (visible && qrImageUrl) {
      setIsImageLoading(true);
      setHasImageError(false);
    }
  }, [visible, qrImageUrl]);

  const handleCopySummary = async () => {
    const summary = [
      recipientAccountNumber ? `STK: ${recipientAccountNumber}` : null,
      amount > 0 ? `Số tiền: ${amount}` : null,
      description ? `Nội dung: ${description}` : null,
    ]
      .filter(Boolean)
      .join(' | ');
    if (!summary) return;
    await Clipboard.setStringAsync(summary).catch(() => {});
    showToast({ type: 'success', message: t('qr.copiedTransferInfo') });
  };

  const handleShareOrSaveQr = async () => {
    if (!qrImageUrl || isSharing) return;
    setIsSharing(true);
    const res = await shareDynamicVietQrImage(
      qrImageUrl,
      t('qr.dynamicQrTitle', { app: walletApp?.name ?? 'VietQR' }),
    );
    setIsSharing(false);
    if (res.ok) {
      showToast({ type: 'success', message: t('split.downloadQrSuccess') });
    } else {
      showToast({ type: 'error', message: t('qr.qrDownloadError') });
    }
  };

  const handleOpenWallet = async () => {
    if (!walletApp || isOpeningApp) return;
    setIsOpeningApp(true);
    const result = await openBankingAppWithTransfer({
      senderAppKey: walletApp.key,
      recipientBankBin,
      recipientAccountNumber,
      recipientName,
      amount,
      description,
    });
    setIsOpeningApp(false);
    showToast({
      type: result.opened ? 'success' : 'info',
      message: result.opened
        ? t('qr.openingWalletWithCopy', { bank: walletApp.name })
        : t('qr.copiedTransferFallback'),
    });
    onClose();
  };

  if (!walletApp) return null;

  const iconBase64 = 'iconBase64' in walletApp ? walletApp.iconBase64 : undefined;

  return (
    <AnimatedBottomSheet visible={visible} onClose={onClose}>
      {/* Header */}
      <View className="flex-row items-center justify-between mb-3">
        <View className="flex-row items-center gap-x-3 flex-1 pr-2">
          <PaymentSourceIcon
            type={walletApp.category}
            iconKey={walletApp.key}
            iconBase64={iconBase64}
            brandColor={walletApp.brandColor}
            size={40}
          />
          <View className="flex-1 min-w-0">
            <Text className="text-base font-extrabold text-text-main" numberOfLines={1}>
              {t('qr.dynamicQrTitle', { app: walletApp.name })}
            </Text>
            <Text className="text-xs text-text-muted mt-0.5" numberOfLines={1}>
              {t('qr.dynamicQrSubtitle')}
            </Text>
          </View>
        </View>
        <Pressable
          onPress={onClose}
          hitSlop={8}
          className="h-11 w-11 rounded-full bg-[#FAF5EE] items-center justify-center"
          accessibilityRole="button"
          accessibilityLabel={t('common.cancel')}
        >
          <X size={18} color="#4B5563" />
        </Pressable>
      </View>

      {/* Dynamic VietQR Preview */}
      <View className="bg-[#FDF8F2] border border-[#EDE3D6] rounded-2xl p-3 items-center justify-center mb-3">
        {qrImageUrl && !hasImageError ? (
          <View className="w-full h-56 items-center justify-center relative">
            <Image
              source={{ uri: qrImageUrl }}
              style={{ width: '100%', height: '100%' }}
              contentFit="contain"
              cachePolicy="memory-disk"
              onLoadEnd={() => setIsImageLoading(false)}
              onError={() => {
                setIsImageLoading(false);
                setHasImageError(true);
              }}
            />
            {isImageLoading ? (
              <View className="absolute inset-0 items-center justify-center bg-[#FDF8F2]/75">
                <ActivityIndicator size="small" color="#FF6B35" />
              </View>
            ) : null}
          </View>
        ) : (
          <View className="h-32 items-center justify-center px-4">
            <QrCode size={32} color="#9CA3AF" />
            <Text className="text-xs text-text-muted text-center mt-2">
              {t('qr.qrDownloadError')}
            </Text>
          </View>
        )}
      </View>

      {/* Transfer Summary + Quick Copy */}
      <Pressable
        onPress={handleCopySummary}
        className="flex-row items-center justify-between bg-[#FAF5EE] border border-[#EDE3D6] rounded-2xl px-3.5 py-2.5 mb-3"
        accessibilityRole="button"
      >
        <View className="flex-1 min-w-0 pr-2">
          <Text className="text-xs font-bold text-text-main" numberOfLines={1}>
            {[recipientBankName, recipientAccountNumber].filter(Boolean).join(' • ')}
          </Text>
          <Text className="text-xs text-text-muted mt-0.5" numberOfLines={1}>
            <Text className="font-extrabold text-[#FF6B35]">{formatVnd(amount)}</Text>
            {description ? ` • ${description}` : ''}
          </Text>
        </View>
        <View className="h-8 w-8 rounded-xl bg-white border border-[#EDE3D6] items-center justify-center">
          <Copy size={14} color="#FF6B35" />
        </View>
      </Pressable>

      {/* 2-Step Mini Guide */}
      <Text className="text-[11px] font-semibold text-text-muted text-center leading-4 mb-3.5 px-1">
        {t('qr.dynamicQrGuide', { app: walletApp.name })}
      </Text>

      {/* Actions */}
      <View className="gap-y-2.5">
        <Pressable
          onPress={handleShareOrSaveQr}
          disabled={!qrImageUrl || isSharing}
          className="flex-row items-center justify-center gap-x-2 rounded-2xl py-3.5 bg-[#FF6B35] active:opacity-85"
          accessibilityRole="button"
        >
          {isSharing ? (
            <ActivityIndicator size="small" color="#FFFFFF" />
          ) : (
            <Share2 size={17} color="#FFFFFF" strokeWidth={2.4} />
          )}
          <Text className="text-sm font-extrabold text-white">
            {t('qr.shareOrSaveQrBtn')}
          </Text>
        </Pressable>

        <Pressable
          onPress={handleOpenWallet}
          disabled={isOpeningApp}
          className="flex-row items-center justify-center gap-x-2 rounded-2xl py-3.5 bg-[#FFF0EA] border border-[#FFD6C4] active:opacity-85"
          accessibilityRole="button"
        >
          {isOpeningApp ? (
            <ActivityIndicator size="small" color="#FF6B35" />
          ) : (
            <ExternalLink size={17} color="#FF6B35" strokeWidth={2.4} />
          )}
          <Text className="text-sm font-extrabold text-[#FF6B35]">
            {t('qr.openWalletNowBtn', { app: walletApp.name })}
          </Text>
        </Pressable>
      </View>
    </AnimatedBottomSheet>
  );
});