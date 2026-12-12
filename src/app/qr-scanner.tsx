import React, { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import {
  CameraView,
  scanFromURLAsync,
  useCameraPermissions,
  type BarcodeScanningResult,
} from 'expo-camera';
import * as ImagePicker from 'expo-image-picker';
import {
  ArrowLeft,
  Camera,
  Image as ImageIcon,
  QrCode,
  Zap,
  ZapOff,
} from 'lucide-react-native';
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';

import { useToastStore } from '@/stores/toast.store';
import { useUiStore } from '@/stores/ui.store';
import { parseVietQr } from '@/lib/vietqr';

const SCAN_BOX_SIZE = 248;

export default function QrScannerScreen() {
  const router = useRouter();
  const { mode } = useLocalSearchParams<{ mode?: string }>();
  const isReceivingAccountMode = mode === 'receiving-account';
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const showToast = useToastStore((s) => s.showToast);
  const setPendingReceivingQr = useUiStore((s) => s.setPendingReceivingQr);

  const [permission, requestPermission] = useCameraPermissions();
  const [flashEnabled, setFlashEnabled] = useState(false);
  const [scanned, setScanned] = useState(false);
  const hasHandledScanRef = useRef(false);
  const rescanTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const scanLineY = useSharedValue(24);

  useEffect(() => {
    if (permission && !permission.granted && permission.canAskAgain) {
      requestPermission().catch(() => {});
    }
  }, [permission, requestPermission]);

  useEffect(() => {
    scanLineY.set(
      withRepeat(
        withTiming(SCAN_BOX_SIZE - 26, {
          duration: 1800,
          easing: Easing.inOut(Easing.ease),
        }),
        -1,
        true,
      ),
    );
    return () => {
      cancelAnimation(scanLineY);
      if (rescanTimerRef.current) {
        clearTimeout(rescanTimerRef.current);
      }
    };
  }, [scanLineY]);

  const scanLineStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: scanLineY.value }],
  }));

  const handleDecodedQrPayload = (raw: string, fromGallery: boolean) => {
    const parsed = parseVietQr(raw);

    if (isReceivingAccountMode) {
      if (!parsed.accountNumber && !parsed.bankBin) {
        showToast({
          type: 'error',
          message: t('qr.invalidReceivingQr'),
        });
        if (!fromGallery) {
          if (rescanTimerRef.current) {
            clearTimeout(rescanTimerRef.current);
          }
          rescanTimerRef.current = setTimeout(() => {
            hasHandledScanRef.current = false;
            setScanned(false);
          }, 1200);
        }
        return;
      }

      setPendingReceivingQr({
        raw,
        bankBin: parsed.bankBin,
        bankKey: parsed.bankKey,
        bankName: parsed.bankName,
        accountNumber: parsed.accountNumber,
        accountHolder: parsed.recipientName,
      });

      showToast({
        type: 'success',
        message: t('qr.scannedReceivingSuccess'),
      });
      router.back();
      return;
    }

    const note =
      parsed.description ||
      (parsed.recipientName
        ? t('qr.transferTo', { name: parsed.recipientName })
        : parsed.bankName
          ? t('qr.transferViaBank', { bank: parsed.bankName })
          : parsed.providerHint === 'vnpay'
            ? t('qr.defaultNoteVnPay')
            : t('qr.defaultNoteVietQr'));

    showToast({
      type: 'success',
      message: t('qr.scannedSuccess'),
    });

    router.replace({
      pathname: '/add-transaction',
      params: {
        fromQr: '1',
        qrRaw: raw,
        qrBankBin: parsed.bankBin ?? '',
        qrBankName: parsed.bankName ?? '',
        qrAccountNumber: parsed.accountNumber ?? '',
        qrRecipientName: parsed.recipientName ?? '',
        amount: parsed.amount ? String(parsed.amount) : '',
        note,
      },
    });
  };

  const handleBarCodeScanned = (result: BarcodeScanningResult) => {
    if (hasHandledScanRef.current) return;
    hasHandledScanRef.current = true;
    setScanned(true);

    const raw = result.data?.trim() ?? '';
    handleDecodedQrPayload(raw, false);
  };

  const handlePickQrImage = async () => {
    try {
      const mediaPerm = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!mediaPerm.granted) {
        showToast({
          type: 'error',
          message: t('qr.galleryPermError'),
        });
        return;
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        quality: 0.8,
      });

      if (!result.canceled && result.assets.length > 0) {
        const scannedCodes = await scanFromURLAsync(result.assets[0].uri, ['qr']).catch(() => []);
        const raw = scannedCodes[0]?.data?.trim() ?? '';

        if (isReceivingAccountMode) {
          if (!raw) {
            showToast({
              type: 'error',
              message: t('qr.invalidReceivingQr'),
            });
            return;
          }
          handleDecodedQrPayload(raw, true);
          return;
        }

        if (raw) {
          handleDecodedQrPayload(raw, true);
          return;
        }

        showToast({
          type: 'success',
          message: t('qr.pickedSuccess'),
        });
        router.replace({
          pathname: '/add-transaction',
          params: {
            fromQr: '1',
            note: t('qr.defaultNoteVietQr'),
          },
        });
      }
    } catch {
      showToast({
        type: 'error',
        message: t('qr.galleryOpenError'),
      });
    }
  };

  const isGranted = Boolean(permission?.granted);

  return (
    <View style={styles.root}>
      {/* Live Camera Feed */}
      {isGranted ? (
        <CameraView
          style={StyleSheet.absoluteFill}
          facing="back"
          enableTorch={flashEnabled}
          barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
          onBarcodeScanned={scanned ? undefined : handleBarCodeScanned}
        />
      ) : null}

      {/* Translucent Dark Overlay + Safe Area UI */}
      <View
        style={[
          styles.overlay,
          {
            paddingTop: insets.top,
            paddingBottom: Math.max(insets.bottom, 20),
          },
        ]}
      >
        {/* Top Bar */}
        <View style={styles.topBar}>
          <View style={styles.topLeftGroup}>
            <Pressable
              onPress={() => router.back()}
              hitSlop={8}
              style={styles.iconBtn}
              accessibilityRole="button"
              accessibilityLabel="Quay lại"
            >
              <ArrowLeft size={24} color="#FFFFFF" strokeWidth={2.2} />
            </Pressable>
            <Text style={styles.headerTitle}>
              {isReceivingAccountMode ? t('qr.scanReceivingTitle') : t('qr.title')}
            </Text>
          </View>

          <Pressable
            onPress={() => setFlashEnabled((prev) => !prev)}
            hitSlop={8}
            style={[styles.iconBtn, flashEnabled && styles.flashActiveBtn]}
            accessibilityRole="button"
            accessibilityLabel="Bật tắt đèn flash"
          >
            {flashEnabled ? (
              <Zap size={22} color="#FBBF24" strokeWidth={2.2} />
            ) : (
              <ZapOff size={22} color="#FFFFFF" strokeWidth={2.2} />
            )}
          </Pressable>
        </View>

        {/* Center QR Viewfinder */}
        <View style={styles.centerArea}>
          <View style={styles.scanFrame}>
            <View style={[styles.corner, styles.topLeft]} />
            <View style={[styles.corner, styles.topRight]} />
            <View style={[styles.corner, styles.bottomLeft]} />
            <View style={[styles.corner, styles.bottomRight]} />

            {isGranted ? (
              <Animated.View style={[styles.laserLine, scanLineStyle]} />
            ) : (
              <View style={styles.permissionBox}>
                <Camera size={28} color="#9CA3AF" />
                <Text style={styles.permissionText}>{t('qr.needCamera')}</Text>
                <Pressable
                  onPress={() => requestPermission().catch(() => {})}
                  style={styles.permissionBtn}
                  accessibilityRole="button"
                >
                  <Text style={styles.permissionBtnText}>{t('qr.grantCamera')}</Text>
                </Pressable>
              </View>
            )}
          </View>
        </View>

        {/* Bottom 2 Pills Only */}
        <View style={styles.bottomPills}>
          <View style={styles.infoPill}>
            <QrCode size={18} color="#10B981" strokeWidth={2.2} />
            <Text style={styles.infoPillText}>{t('qr.supportedInfo')}</Text>
          </View>

          <Pressable
            onPress={handlePickQrImage}
            style={styles.galleryPill}
            accessibilityRole="button"
            accessibilityLabel={t('qr.pickFromGallery')}
          >
            <ImageIcon size={19} color="#FFFFFF" strokeWidth={2.2} />
            <Text style={styles.galleryPillText}>{t('qr.pickFromGallery')}</Text>
          </Pressable>
        </View>
      </View>
    </View>
  );
}

const CORNER_SIZE = 28;
const CORNER_BORDER = 4;
const EMERALD = '#10B981';

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#080B0E',
  },
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(8, 11, 14, 0.32)',
  },
  pressed: {
    opacity: 0.78,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  topLeftGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  iconBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: 'rgba(0, 0, 0, 0.35)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  flashActiveBtn: {
    backgroundColor: 'rgba(245, 158, 11, 0.25)',
  },
  headerTitle: {
    fontSize: 18,
    fontFamily: 'BeVietnamPro_800ExtraBold',
    color: '#FFFFFF',
  },
  centerArea: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
  },
  scanFrame: {
    width: SCAN_BOX_SIZE,
    height: SCAN_BOX_SIZE,
    position: 'relative',
    backgroundColor: 'transparent',
  },
  corner: {
    position: 'absolute',
    width: CORNER_SIZE,
    height: CORNER_SIZE,
    borderColor: EMERALD,
  },
  topLeft: {
    top: 0,
    left: 0,
    borderTopWidth: CORNER_BORDER,
    borderLeftWidth: CORNER_BORDER,
    borderTopLeftRadius: 10,
  },
  topRight: {
    top: 0,
    right: 0,
    borderTopWidth: CORNER_BORDER,
    borderRightWidth: CORNER_BORDER,
    borderTopRightRadius: 10,
  },
  bottomLeft: {
    bottom: 0,
    left: 0,
    borderBottomWidth: CORNER_BORDER,
    borderLeftWidth: CORNER_BORDER,
    borderBottomLeftRadius: 10,
  },
  bottomRight: {
    bottom: 0,
    right: 0,
    borderBottomWidth: CORNER_BORDER,
    borderRightWidth: CORNER_BORDER,
    borderBottomRightRadius: 10,
  },
  laserLine: {
    position: 'absolute',
    left: 14,
    right: 14,
    height: 2.5,
    borderRadius: 2,
    backgroundColor: EMERALD,
    shadowColor: EMERALD,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.9,
    shadowRadius: 8,
    elevation: 4,
  },
  permissionBox: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
    backgroundColor: 'rgba(8, 11, 14, 0.72)',
    borderRadius: 16,
  },
  permissionText: {
    marginTop: 10,
    fontSize: 12,
    fontFamily: 'BeVietnamPro_600SemiBold',
    color: '#D1D5DB',
    textAlign: 'center',
  },
  permissionBtn: {
    marginTop: 12,
    borderRadius: 999,
    backgroundColor: EMERALD,
    paddingHorizontal: 16,
    paddingVertical: 8,
  },
  permissionBtnText: {
    fontSize: 12,
    fontFamily: 'BeVietnamPro_700Bold',
    color: '#FFFFFF',
  },
  bottomPills: {
    paddingHorizontal: 20,
    gap: 12,
  },
  infoPill: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    borderRadius: 999,
    backgroundColor: 'rgba(26, 31, 36, 0.9)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.1)',
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  infoPillText: {
    fontSize: 12,
    fontFamily: 'BeVietnamPro_600SemiBold',
    color: '#E5E7EB',
  },
  galleryPill: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    borderRadius: 999,
    backgroundColor: 'rgba(35, 40, 46, 0.92)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.1)',
    paddingHorizontal: 20,
    paddingVertical: 16,
  },
  galleryPillText: {
    fontSize: 14,
    fontFamily: 'BeVietnamPro_700Bold',
    color: '#FFFFFF',
  },
});