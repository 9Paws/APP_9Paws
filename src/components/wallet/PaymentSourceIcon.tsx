import React from 'react';
import { Text, View } from 'react-native';
import { Image } from 'expo-image';
import { SvgXml } from 'react-native-svg';
import { Banknote, Landmark, Wallet } from 'lucide-react-native';

import { VN_LOGO_SVGS } from '@/constants/vnlogos';
import { findBankingAppByKey } from '@/plugins/expo-banking-apps-detector/src/BankingAppsDetector';
import type { WalletItem } from '@/stores/settings.store';

export interface PaymentSourceIconProps {
  type: WalletItem['type'];
  iconKey?: string;
  iconBase64?: string;
  brandColor?: string;
  size?: number;
}

export const PaymentSourceIcon = React.memo(function PaymentSourceIcon({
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