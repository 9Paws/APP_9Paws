import React, { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import { Star } from 'lucide-react-native';
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';

interface PrimaryWalletIconProps {
  isPrimary: boolean;
  size: number;
  animate?: boolean;
  children: React.ReactNode;
}

/**
 * Highlights the primary funding source icon with a soft breathing aura and golden star medallion.
 */
export const PrimaryWalletIcon = React.memo(function PrimaryWalletIcon({
  isPrimary,
  size,
  animate = true,
  children,
}: PrimaryWalletIconProps) {
  const pulse = useSharedValue(0);

  useEffect(() => {
    if (!isPrimary || !animate) {
      cancelAnimation(pulse);
      pulse.set(0);
      return;
    }

    pulse.set(
      withRepeat(
        withTiming(1, {
          duration: 2200,
          easing: Easing.inOut(Easing.ease),
        }),
        -1,
        true,
      ),
    );

    return () => {
      cancelAnimation(pulse);
    };
  }, [isPrimary, animate, pulse]);

  const auraStyle = useAnimatedStyle(() => ({
    transform: [{ scale: 1 + pulse.value * 0.09 }],
    opacity: 0.5 - pulse.value * 0.42,
  }));

  if (!isPrimary) {
    return <>{children}</>;
  }

  const iconRadius = Math.round(size * 0.28);

  return (
    <View style={[styles.wrapper, { width: size, height: size }]}>
      {animate ? (
        <Animated.View
          pointerEvents="none"
          style={[
            styles.aura,
            { borderRadius: iconRadius + 2 },
            auraStyle,
          ]}
        />
      ) : null}
      <View style={[styles.iconShadow, { borderRadius: iconRadius }]}>
        {children}
      </View>
      <View pointerEvents="none" style={styles.starBadge}>
        <Star size={9} color="#FFFFFF" fill="#FFFFFF" strokeWidth={2} />
      </View>
    </View>
  );
});

const styles = StyleSheet.create({
  wrapper: {
    position: 'relative',
  },
  aura: {
    position: 'absolute',
    top: -2,
    right: -2,
    bottom: -2,
    left: -2,
    backgroundColor: '#FED7AA',
  },
  iconShadow: {
    shadowColor: '#F15C22',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.16,
    shadowRadius: 6,
    elevation: 2,
  },
  starBadge: {
    position: 'absolute',
    bottom: -3,
    right: -3,
    width: 17,
    height: 17,
    borderRadius: 8.5,
    backgroundColor: '#F59E0B',
    borderWidth: 1.75,
    borderColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#B45309',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.25,
    shadowRadius: 2,
    elevation: 3,
  },
});