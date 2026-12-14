import React, { useEffect, useRef } from 'react';
import { Switch, type SwitchProps } from 'react-native';
import Animated, {
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from 'react-native-reanimated';

type AnimatedSwitchProps = SwitchProps & {
  /** Bật hiệu ứng scale khi chuyển từ tắt sang bật (mặc định true) */
  animateOnEnable?: boolean;
};

/**
 * AnimatedSwitch: Bọc Switch của React Native với Reanimated UI-thread worklet.
 */
export const AnimatedSwitch = React.memo(function AnimatedSwitch({
  value,
  animateOnEnable = true,
  ...props
}: AnimatedSwitchProps) {
  const isFirstRender = useRef(true);
  const progress = useSharedValue(value ? 1 : 0);

  useEffect(() => {
    if (isFirstRender.current) {
      isFirstRender.current = false;
      return;
    }

    if (!animateOnEnable) return;

    progress.value = withSpring(value ? 1 : 0, {
      damping: 14,
      stiffness: 220,
    });
  }, [animateOnEnable, progress, value]);

  const animatedStyle = useAnimatedStyle(() => {
    const scale = interpolate(progress.value, [0, 0.5, 1], [1, 1.06, 1]);
    return {
      transform: [{ scale }],
    };
  });

  return (
    <Animated.View style={animatedStyle}>
      <Switch value={value} {...props} />
    </Animated.View>
  );
});