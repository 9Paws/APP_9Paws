import React, { useEffect, useState } from 'react';
import {
  Modal,
  Pressable,
  StyleSheet,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';

interface AnimatedBottomSheetProps {
  visible: boolean;
  onClose: () => void;
  children: React.ReactNode;
  showHandle?: boolean;
  contentStyle?: StyleProp<ViewStyle>;
}

const SHEET_OFFSET = 460;
const SPRING_IN = {
  damping: 24,
  stiffness: 290,
  mass: 0.85,
} as const;

export function AnimatedBottomSheet({
  visible,
  onClose,
  children,
  showHandle = true,
  contentStyle,
}: AnimatedBottomSheetProps) {
  const [keepMounted, setKeepMounted] = useState(visible);
  const translateY = useSharedValue(SHEET_OFFSET);
  const backdropOpacity = useSharedValue(0);

  useEffect(() => {
    if (visible) {
      const rafId = requestAnimationFrame(() => {
        setKeepMounted(true);
      });
      translateY.set(SHEET_OFFSET);
      backdropOpacity.set(0);
      backdropOpacity.set(
        withTiming(1, { duration: 220, easing: Easing.out(Easing.cubic) }),
      );
      translateY.set(withSpring(0, SPRING_IN));
      return () => cancelAnimationFrame(rafId);
    }

    backdropOpacity.set(
      withTiming(0, { duration: 180, easing: Easing.in(Easing.cubic) }),
    );
    translateY.set(
      withTiming(SHEET_OFFSET, { duration: 200, easing: Easing.in(Easing.cubic) }),
    );
    const timer = setTimeout(() => {
      setKeepMounted(false);
    }, 210);
    return () => clearTimeout(timer);
  }, [visible, translateY, backdropOpacity]);

  const backdropStyle = useAnimatedStyle(() => ({
    opacity: backdropOpacity.value,
  }));

  const sheetStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: translateY.value }],
  }));

  const isModalVisible = visible || keepMounted;

  return (
    <Modal
      visible={isModalVisible}
      transparent
      animationType="none"
      statusBarTranslucent
      onRequestClose={onClose}
    >
      <View style={styles.root}>
        <Animated.View style={[styles.backdrop, backdropStyle]}>
          <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />
        </Animated.View>

        <Animated.View style={[styles.sheet, contentStyle, sheetStyle]}>
          {showHandle ? (
            <View style={styles.handleWrap}>
              <View style={styles.handle} />
            </View>
          ) : null}
          {children}
        </Animated.View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  backdrop: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: 'rgba(15, 23, 42, 0.48)',
  },
  sheet: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 24,
  },
  handleWrap: {
    alignItems: 'center',
    marginBottom: 12,
  },
  handle: {
    width: 44,
    height: 4,
    borderRadius: 2,
    backgroundColor: '#E5E7EB',
  },
});
