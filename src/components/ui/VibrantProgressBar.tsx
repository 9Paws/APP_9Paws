import React, { useEffect, useId, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import i18n from '@/i18n';
import Animated, {
  Easing,
  cancelAnimation,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import type { SyncStatus } from '@/stores/sync.store';

export interface ProgressPalette {
  colors: readonly [string, string, string];
  accent: string;
  softBg: string;
  trackBg: string;
  label: string;
}

export function getProgressPalette(
  progress: number,
  status: SyncStatus,
): ProgressPalette {
  if (status === 'error') {
    return {
      colors: ['#FB7185', '#EF4444', '#DC2626'],
      accent: '#DC2626',
      softBg: '#FEE2E2',
      trackBg: '#FEE2E2',
      label: i18n.t('sync.stageError'),
    };
  }
  if (status === 'done' || progress >= 100) {
    return {
      colors: ['#34D399', '#10B981', '#059669'],
      accent: '#059669',
      softBg: '#D1FAE5',
      trackBg: '#DCFCE7',
      label: i18n.t('sync.stageDone'),
    };
  }
  if (progress < 25) {
    return {
      colors: ['#FBBF24', '#FF8A4C', '#FF6B35'],
      accent: '#EA580C',
      softBg: '#FFF7ED',
      trackBg: '#FEF3C7',
      label: i18n.t('sync.stageInit'),
    };
  }
  if (progress < 55) {
    return {
      colors: ['#FF6B35', '#FB7185', '#EC4899'],
      accent: '#E11D48',
      softBg: '#FFF1F2',
      trackBg: '#FFE4E6',
      label: i18n.t('sync.stageLoading'),
    };
  }
  if (progress < 85) {
    return {
      colors: ['#EC4899', '#A855F7', '#6366F1'],
      accent: '#7C3AED',
      softBg: '#F3E8FF',
      trackBg: '#EDE9FE',
      label: i18n.t('sync.stageProcessing'),
    };
  }
  return {
    colors: ['#6366F1', '#0EA5E9', '#14B8A6'],
    accent: '#0284C7',
    softBg: '#E0F2FE',
    trackBg: '#E0F2FE',
    label: i18n.t('sync.stageAlmostDone'),
  };
}

const MILESTONES = [
  { threshold: 5, key: 'sync.milestoneConnect' },
  { threshold: 25, key: 'sync.milestoneWallets' },
  { threshold: 55, key: 'sync.milestoneTransactions' },
  { threshold: 80, key: 'sync.milestoneBudgets' },
  { threshold: 100, key: 'sync.milestoneDone' },
] as const;

interface VibrantProgressBarProps {
  progress: number;
  status: SyncStatus;
  height?: number;
  showMilestones?: boolean;
}

export function VibrantProgressBar({
  progress,
  status,
  height = 10,
  showMilestones = false,
}: VibrantProgressBarProps) {
  const { t } = useTranslation();
  const gradId = useId().replace(/:/g, '');
  const clamped = Math.min(100, Math.max(0, progress));
  const palette = getProgressPalette(clamped, status);

  const [trackWidth, setTrackWidth] = useState(0);
  const trackWidthSv = useSharedValue(0);
  const widthSv = useSharedValue(clamped);
  const shimmerSv = useSharedValue(-0.35);

  useEffect(() => {
    widthSv.value = withTiming(clamped, {
      duration: 260,
      easing: Easing.out(Easing.cubic),
    });
  }, [clamped, widthSv]);

  useEffect(() => {
    if (status === 'syncing') {
      shimmerSv.value = -0.35;
      shimmerSv.value = withRepeat(
        withTiming(1.35, { duration: 1300, easing: Easing.inOut(Easing.ease) }),
        -1,
        false,
      );
    } else {
      cancelAnimation(shimmerSv);
      shimmerSv.value = -0.35;
    }
    return () => {
      cancelAnimation(shimmerSv);
    };
  }, [status, shimmerSv]);

  const fillStyle = useAnimatedStyle(() => {
    if (trackWidthSv.value > 0) {
      return {
        width: (widthSv.value / 100) * trackWidthSv.value,
      };
    }
    return {
      width: `${widthSv.value}%`,
    };
  });

  const shimmerStyle = useAnimatedStyle(() => ({
    transform: [
      { translateX: shimmerSv.value * Math.max(trackWidthSv.value, 120) },
      { skewX: '-20deg' },
    ],
  }));

  return (
    <View style={styles.wrapper}>
      <View
        onLayout={(e) => {
          const w = e.nativeEvent.layout.width;
          if (w > 0 && w !== trackWidth) {
            setTrackWidth(w);
            trackWidthSv.value = w;
          }
        }}
        style={[
          styles.track,
          { height, backgroundColor: palette.trackBg },
        ]}
      >
        <Animated.View
          style={[
            styles.fillClip,
            { backgroundColor: palette.colors[1] },
            fillStyle,
          ]}
        >
          {trackWidth > 0 ? (
            <Svg width={trackWidth} height={height}>
              <Defs>
                <LinearGradient id={gradId} x1="0%" y1="0%" x2="100%" y2="0%">
                  <Stop offset="0%" stopColor={palette.colors[0]} />
                  <Stop offset="50%" stopColor={palette.colors[1]} />
                  <Stop offset="100%" stopColor={palette.colors[2]} />
                </LinearGradient>
              </Defs>
              <Rect
                x={0}
                y={0}
                width={trackWidth}
                height={height}
                rx={height / 2}
                ry={height / 2}
                fill={`url(#${gradId})`}
              />
            </Svg>
          ) : null}

          {status === 'syncing' ? (
            <Animated.View style={[styles.shimmerBeam, shimmerStyle]} />
          ) : null}

          <View style={styles.tipGlow} />
        </Animated.View>
      </View>

      {showMilestones ? (
        <View style={styles.milestonesRow}>
          {MILESTONES.map((m) => {
            const reached = clamped >= m.threshold;
            return (
              <View key={m.key} style={styles.milestoneItem}>
                <View
                  style={[
                    styles.milestoneDot,
                    reached && {
                      backgroundColor: palette.accent,
                      borderColor: palette.softBg,
                      transform: [{ scale: 1.15 }],
                    },
                  ]}
                />
                <Text
                  style={[
                    styles.milestoneText,
                    reached && { color: palette.accent, fontFamily: 'BeVietnamPro_700Bold' },
                  ]}
                >
                  {t(m.key)}
                </Text>
              </View>
            );
          })}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    width: '100%',
  },
  track: {
    width: '100%',
    borderRadius: 999,
    overflow: 'hidden',
  },
  fillClip: {
    height: '100%',
    borderRadius: 999,
    overflow: 'hidden',
    position: 'relative',
  },
  shimmerBeam: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
    width: 56,
    backgroundColor: 'rgba(255, 255, 255, 0.36)',
  },
  tipGlow: {
    position: 'absolute',
    right: 0,
    top: 0,
    bottom: 0,
    width: 6,
    backgroundColor: 'rgba(255, 255, 255, 0.45)',
    borderRadius: 999,
  },
  milestonesRow: {
    marginTop: 10,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 2,
  },
  milestoneItem: {
    alignItems: 'center',
    gap: 4,
  },
  milestoneDot: {
    width: 8,
    height: 8,
    borderRadius: 999,
    backgroundColor: '#E5E7EB',
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
  },
  milestoneText: {
    fontSize: 10,
    fontFamily: 'BeVietnamPro_500Medium',
    color: '#9CA3AF',
  },
});
