import React, { useEffect, useState } from 'react';
import { Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import * as Clipboard from 'expo-clipboard';
import { useTranslation } from 'react-i18next';
import { Copy, Mail, MessageCircle, Send, Share2, X } from 'lucide-react-native';

import { AnimatedBottomSheet } from '@/components/ui/AnimatedBottomSheet';
import { useToastStore } from '@/stores/toast.store';

interface SocialShareSheetProps {
  visible: boolean;
  onClose: () => void;
  title?: string;
  url: string;
  message?: string;
}

interface SocialAppItem {
  id: string;
  label: string;
  scheme: string;
  color: string;
  bgColor: string;
  buildUrl: (text: string, url: string, title?: string) => string;
  copyBeforeOpen?: boolean;
}

const SOCIAL_APPS: SocialAppItem[] = [
  {
    id: 'zalo',
    label: 'Zalo',
    scheme: 'zalo://',
    color: '#0068FF',
    bgColor: '#EFF6FF',
    buildUrl: () => 'zalo://',
    copyBeforeOpen: true,
  },
  {
    id: 'messenger',
    label: 'Messenger',
    scheme: 'fb-messenger://',
    color: '#0084FF',
    bgColor: '#EFF6FF',
    buildUrl: () => 'fb-messenger://',
    copyBeforeOpen: true,
  },
  {
    id: 'telegram',
    label: 'Telegram',
    scheme: 'tg://',
    color: '#0088CC',
    bgColor: '#ECFEFF',
    buildUrl: (text) => `tg://msg?text=${encodeURIComponent(text)}`,
  },
  {
    id: 'whatsapp',
    label: 'WhatsApp',
    scheme: 'whatsapp://',
    color: '#16A34A',
    bgColor: '#F0FDF4',
    buildUrl: (text) => `whatsapp://send?text=${encodeURIComponent(text)}`,
  },
  {
    id: 'sms',
    label: 'Tin nhắn SMS',
    scheme: 'sms:',
    color: '#EA580C',
    bgColor: '#FFF7ED',
    buildUrl: (text) => `sms:?body=${encodeURIComponent(text)}`,
  },
  {
    id: 'email',
    label: 'Email',
    scheme: 'mailto:',
    color: '#4B5563',
    bgColor: '#F3F4F6',
    buildUrl: (text, _url, title) =>
      `mailto:?subject=${encodeURIComponent(title || '9Paws')}&body=${encodeURIComponent(text)}`,
  },
];

export const SocialShareSheet = React.memo(function SocialShareSheet({
  visible,
  onClose,
  title,
  url,
  message,
}: SocialShareSheetProps) {
  const { i18n } = useTranslation();
  const isVietnamese = i18n.language.startsWith('vi');
  const showToast = useToastStore((s) => s.showToast);
  const [availableApps, setAvailableApps] = useState<SocialAppItem[]>([]);

  useEffect(() => {
    if (!visible) return;
    let active = true;

    Promise.all(
      SOCIAL_APPS.map(async (app) => {
        if (app.id === 'sms' || app.id === 'email') return app;
        try {
          const supported = await Linking.canOpenURL(app.scheme);
          return supported ? app : null;
        } catch {
          return null;
        }
      }),
    ).then((results) => {
      if (!active) return;
      const filtered = results.filter((item): item is SocialAppItem => item !== null);
      setAvailableApps(filtered);
    });

    return () => {
      active = false;
    };
  }, [visible]);

  const shareText = message ? `${message}\n${url}` : url;

  const handleOpenApp = async (app: SocialAppItem) => {
    try {
      if (app.copyBeforeOpen) {
        await Clipboard.setStringAsync(shareText);
        showToast({
          type: 'info',
          message: isVietnamese
            ? `Đã sao chép link, dán vào ${app.label} để gửi nhé!`
            : `Link copied — paste it in ${app.label}!`,
        });
      }
      const targetUrl = app.buildUrl(shareText, url, title);
      await Linking.openURL(targetUrl);
      onClose();
    } catch {
      await Clipboard.setStringAsync(shareText);
      showToast({
        type: 'info',
        message: isVietnamese
          ? `Không mở được ${app.label}, đã sao chép link vào bộ nhớ tạm.`
          : `Could not open ${app.label}, link copied to clipboard.`,
      });
    }
  };

  const handleCopyOnly = async () => {
    await Clipboard.setStringAsync(url);
    showToast({
      type: 'success',
      message: isVietnamese ? 'Đã sao chép link!' : 'Link copied!',
    });
    onClose();
  };

  return (
    <AnimatedBottomSheet visible={visible} onClose={onClose}>
      <View style={styles.header}>
        <View style={styles.headerLeft}>
          <View style={styles.headerIcon}>
            <Share2 size={18} color="#FF6B35" />
          </View>
          <View>
            <Text style={styles.title}>
              {isVietnamese ? 'Chia sẻ qua ứng dụng' : 'Share via app'}
            </Text>
            <Text style={styles.subtitle} numberOfLines={1}>
              {url}
            </Text>
          </View>
        </View>
        <Pressable onPress={onClose} hitSlop={8} style={styles.closeBtn}>
          <X size={18} color="#4B5563" />
        </Pressable>
      </View>

      <View style={styles.grid}>
        {availableApps.map((app) => (
          <Pressable
            key={app.id}
            onPress={() => handleOpenApp(app)}
            style={styles.appTile}
            accessibilityRole="button"
          >
            <View style={[styles.appIconCircle, { backgroundColor: app.bgColor }]}>
              {app.id === 'email' ? (
                <Mail size={20} color={app.color} />
              ) : app.id === 'telegram' ? (
                <Send size={20} color={app.color} />
              ) : (
                <MessageCircle size={20} color={app.color} />
              )}
            </View>
            <Text style={styles.appLabel} numberOfLines={1}>
              {app.label}
            </Text>
          </Pressable>
        ))}

        <Pressable
          onPress={handleCopyOnly}
          style={styles.appTile}
          accessibilityRole="button"
        >
          <View style={[styles.appIconCircle, { backgroundColor: '#FFF0EA' }]}>
            <Copy size={20} color="#FF6B35" />
          </View>
          <Text style={styles.appLabel} numberOfLines={1}>
            {isVietnamese ? 'Sao chép link' : 'Copy link'}
          </Text>
        </Pressable>
      </View>
    </AnimatedBottomSheet>
  );
});

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 18,
  },
  headerLeft: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginRight: 12,
  },
  headerIcon: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: '#FFF0EA',
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    fontSize: 16,
    fontFamily: 'BeVietnamPro_700Bold',
    color: '#1F2937',
  },
  subtitle: {
    fontSize: 12,
    fontFamily: 'BeVietnamPro_500Medium',
    color: '#6B7280',
    marginTop: 2,
  },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#F3F4F6',
    alignItems: 'center',
    justifyContent: 'center',
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    paddingBottom: 8,
  },
  appTile: {
    width: '30%',
    alignItems: 'center',
    paddingVertical: 10,
    borderRadius: 14,
    backgroundColor: '#FAF5EE',
    borderWidth: 1,
    borderColor: '#F3E8DC',
    gap: 6,
  },
  appIconCircle: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: 'center',
    justifyContent: 'center',
  },
  appLabel: {
    fontSize: 12,
    fontFamily: 'BeVietnamPro_600SemiBold',
    color: '#1F2937',
  },
});
