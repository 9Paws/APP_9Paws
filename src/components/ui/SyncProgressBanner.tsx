import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import Animated, { FadeInUp, FadeOutUp } from 'react-native-reanimated';
import {
  AlertCircle,
  CheckCircle2,
  CloudDownload,
  CloudUpload,
  X,
} from 'lucide-react-native';
import { useSyncStore } from '@/stores/sync.store';
import {
  VibrantProgressBar,
  getProgressPalette,
} from '@/components/ui/VibrantProgressBar';

export function SyncProgressBanner() {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const pullStatus = useSyncStore((s) => s.pullStatus);
  const pullProgress = useSyncStore((s) => s.pullProgress);
  const pullMessage = useSyncStore((s) => s.pullMessage);
  const dismissPullBanner = useSyncStore((s) => s.dismissPullBanner);

  const pushModalVisible = useSyncStore((s) => s.pushModalVisible);
  const pushStatus = useSyncStore((s) => s.pushStatus);
  const pushProgress = useSyncStore((s) => s.pushProgress);
  const pushMessage = useSyncStore((s) => s.pushMessage);
  const reopenPushModal = useSyncStore((s) => s.reopenPushModal);
  const dismissPushBanner = useSyncStore((s) => s.dismissPushBanner);

  const showPushBanner = !pushModalVisible && pushStatus !== 'idle';
  const showPullBanner = pullStatus !== 'idle';

  if (!showPushBanner && !showPullBanner) return null;

  const isPushMode = showPushBanner;
  const status = isPushMode ? pushStatus : pullStatus;
  const progress = isPushMode ? pushProgress : pullProgress;
  const message = isPushMode ? pushMessage : pullMessage;
  const isDone = status === 'done';
  const isError = status === 'error';
  const palette = getProgressPalette(progress, status);

  const title = isPushMode
    ? isDone
      ? t('sync.bannerPushDone')
      : isError
        ? t('sync.bannerPushError')
        : t('sync.bannerPushSyncing')
    : isDone
      ? t('sync.bannerPullDone')
      : isError
        ? t('sync.bannerPullError')
        : t('sync.bannerPullSyncing');

  return (
    <View
      pointerEvents="box-none"
      style={[styles.container, { top: insets.top + 8 }]}
    >
      <Animated.View
        entering={FadeInUp.duration(220).springify().damping(20)}
        exiting={FadeOutUp.duration(180)}
        style={[
          styles.card,
          { borderColor: palette.softBg },
          isDone && styles.cardDone,
          isError && styles.cardError,
        ]}
      >
        <Pressable
          onPress={isPushMode ? reopenPushModal : undefined}
          disabled={!isPushMode}
          style={styles.headerRow}
        >
          <View
            style={[
              styles.iconBadge,
              { backgroundColor: palette.softBg },
            ]}
          >
            {isDone ? (
              <CheckCircle2 size={16} color={palette.accent} />
            ) : isError ? (
              <AlertCircle size={16} color={palette.accent} />
            ) : isPushMode ? (
              <CloudUpload size={16} color={palette.accent} />
            ) : (
              <CloudDownload size={16} color={palette.accent} />
            )}
          </View>

          <View style={styles.textCol}>
            <View style={styles.titleRow}>
              <Text style={styles.title} numberOfLines={1}>
                {title}
              </Text>
              <Text style={[styles.percent, { color: palette.accent }]}>
                {Math.round(progress)}%
              </Text>
            </View>
            <Text style={styles.subtitle} numberOfLines={1}>
              {message || (isPushMode ? t('sync.bannerPushFallback') : t('sync.bannerPullFallback'))}
            </Text>
          </View>

          <Pressable
            onPress={isPushMode ? dismissPushBanner : dismissPullBanner}
            hitSlop={8}
            style={styles.closeBtn}
            accessibilityRole="button"
            accessibilityLabel={t('sync.bannerCloseA11y')}
          >
            <X size={14} color="#6B7280" />
          </Pressable>
        </Pressable>

        <View style={styles.barWrap}>
          <VibrantProgressBar
            progress={progress}
            status={status}
            height={7}
          />
        </View>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    left: 16,
    right: 16,
    zIndex: 950,
    alignItems: 'center',
  },
  card: {
    width: '100%',
    maxWidth: 460,
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    paddingHorizontal: 14,
    paddingVertical: 11,
    borderWidth: 1,
    borderColor: '#FFE0CC',
    shadowColor: '#1F2937',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.1,
    shadowRadius: 16,
    elevation: 8,
  },
  cardDone: {
    borderColor: '#A7F3D0',
    backgroundColor: '#F0FDF9',
  },
  cardError: {
    borderColor: '#FECACA',
    backgroundColor: '#FEF2F2',
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  iconBadge: {
    width: 32,
    height: 32,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  textCol: {
    flex: 1,
    minWidth: 0,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  title: {
    flex: 1,
    fontSize: 12.5,
    fontFamily: 'BeVietnamPro_700Bold',
    color: '#1F2937',
  },
  percent: {
    fontSize: 11.5,
    fontFamily: 'BeVietnamPro_800ExtraBold',
  },
  subtitle: {
    marginTop: 1,
    fontSize: 11,
    fontFamily: 'BeVietnamPro_500Medium',
    color: '#6B7280',
  },
  closeBtn: {
    padding: 4,
    borderRadius: 999,
  },
  barWrap: {
    marginTop: 8,
  },
});
