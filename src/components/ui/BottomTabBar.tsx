import React, { useEffect, useRef, useState } from 'react';
import { Keyboard, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { useRouter } from 'expo-router';
import { Image } from 'expo-image';
import { Sparkles } from 'lucide-react-native';
import { useAuthStore } from '@/stores/auth.store';
import { useUiStore } from '@/stores/ui.store';
import { LoginRequiredModal } from '@/components/ui/LoginRequiredModal';
import Svg, {
  Circle,
  Defs,
  Ellipse,
  LinearGradient,
  Path,
  Stop,
} from 'react-native-svg';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';

export interface BottomTabBarProps {
  state: {
    index: number;
    routes: readonly { key: string; name: string }[];
  };
  emitter: {
    emit: (event: {
      type: 'tabPress';
      target: string;
      canPreventDefault: true;
    }) => { defaultPrevented: boolean };
  };
  navigateToTab: (routeKey: string) => void;
}

const MIU_MIU_AVATAR = require('@/assets/images/miu-miu.webp');

const COLORS = {
  brand: '#FF6B35',
  fabHalo: '#FFE2D5',
  surface: '#FFFFFF',
  border: '#F1EAE2',
  inactive: '#64748B',
  shadow: '#1F2937',
} as const;

const SPRING_CONFIG = {
  damping: 20,
  stiffness: 320,
  mass: 0.85,
} as const;

type VisibleTabName = 'index' | 'history' | 'split' | 'profile';

interface TabDefinition {
  name: VisibleTabName;
  labelKey: string;
  activeColor: string;
  activeBg: string;
}

const LEFT_TABS: readonly TabDefinition[] = [
  { name: 'index', labelKey: 'tabs.overview', activeColor: '#FF6B35', activeBg: '#FFF0EA' },
  { name: 'history', labelKey: 'tabs.history', activeColor: '#0284C7', activeBg: '#E0F2FE' },
] as const;

const RIGHT_TABS: readonly TabDefinition[] = [
  { name: 'split', labelKey: 'tabs.split', activeColor: '#7C3AED', activeBg: '#F3E8FF' },
  { name: 'profile', labelKey: 'tabs.profile', activeColor: '#059669', activeBg: '#ECFDF5' },
] as const;

function DuotoneTabIcon({
  name,
  color,
  isFocused,
}: {
  name: VisibleTabName;
  color: string;
  isFocused: boolean;
}) {
  const strokeWidth = isFocused ? 2.2 : 1.9;
  const fillOpacity = isFocused ? 0.2 : 0;

  switch (name) {
    case 'index':
      return (
        <Svg width={24} height={24} viewBox="0 0 24 24" fill="none">
          <Path
            d="M21 12A9 9 0 1 1 12 3v9z"
            fill={color}
            fillOpacity={fillOpacity}
            stroke={color}
            strokeWidth={strokeWidth}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <Path
            d="M21.6 9.5A9 9 0 0 0 14.5 2.4V9.5z"
            fill={isFocused ? color : 'none'}
            fillOpacity={isFocused ? 0.85 : 0}
            stroke={color}
            strokeWidth={strokeWidth}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </Svg>
      );
    case 'history':
      return (
        <Svg width={24} height={24} viewBox="0 0 24 24" fill="none">
          <Circle
            cx={12}
            cy={12}
            r={9}
            fill={color}
            fillOpacity={fillOpacity}
            stroke={color}
            strokeWidth={strokeWidth}
          />
          <Path
            d="M12 7.5v4.8l3.2 1.9"
            stroke={color}
            strokeWidth={strokeWidth}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </Svg>
      );
    case 'split':
      return (
        <Svg width={24} height={24} viewBox="0 0 24 24" fill="none">
          <Circle
            cx={9.2}
            cy={8.5}
            r={3.2}
            fill={color}
            fillOpacity={fillOpacity}
            stroke={color}
            strokeWidth={strokeWidth}
          />
          <Path
            d="M3.5 19c0-2.8 2.4-4.8 5.7-4.8s5.7 2 5.7 4.8"
            fill={color}
            fillOpacity={fillOpacity}
            stroke={color}
            strokeWidth={strokeWidth}
            strokeLinecap="round"
          />
          <Circle
            cx={16.8}
            cy={9.5}
            r={2.4}
            fill={color}
            fillOpacity={isFocused ? 0.35 : 0}
            stroke={color}
            strokeWidth={strokeWidth}
          />
          <Path
            d="M16.5 14.5c2.1 0 3.8 1.2 4 3.4"
            stroke={color}
            strokeWidth={strokeWidth}
            strokeLinecap="round"
          />
        </Svg>
      );
    case 'profile':
      return (
        <Svg width={24} height={24} viewBox="0 0 24 24" fill="none">
          <Path
            d="M12 12.6c-2.55 0-4.65 1.85-5.15 4.25-.28 1.35.74 2.55 2.08 2.55 1.12 0 1.95-.52 3.07-.52s1.95.52 3.07.52c1.34 0 2.36-1.2 2.08-2.55-.5-2.4-2.6-4.25-5.15-4.25Z"
            fill={color}
            fillOpacity={isFocused ? 0.28 : 0}
            stroke={color}
            strokeWidth={strokeWidth}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <Ellipse
            cx={5.6}
            cy={11.1}
            rx={1.5}
            ry={2.05}
            rotation={-24}
            originX={5.6}
            originY={11.1}
            fill={color}
            fillOpacity={isFocused ? 0.35 : 0}
            stroke={color}
            strokeWidth={strokeWidth}
          />
          <Ellipse
            cx={9.5}
            cy={7.6}
            rx={1.55}
            ry={2.2}
            rotation={-9}
            originX={9.5}
            originY={7.6}
            fill={color}
            fillOpacity={isFocused ? 0.35 : 0}
            stroke={color}
            strokeWidth={strokeWidth}
          />
          <Ellipse
            cx={14.5}
            cy={7.6}
            rx={1.55}
            ry={2.2}
            rotation={9}
            originX={14.5}
            originY={7.6}
            fill={color}
            fillOpacity={isFocused ? 0.35 : 0}
            stroke={color}
            strokeWidth={strokeWidth}
          />
          <Ellipse
            cx={18.4}
            cy={11.1}
            rx={1.5}
            ry={2.05}
            rotation={24}
            originX={18.4}
            originY={11.1}
            fill={color}
            fillOpacity={isFocused ? 0.35 : 0}
            stroke={color}
            strokeWidth={strokeWidth}
          />
        </Svg>
      );
  }
}

interface TabItemProps {
  name: VisibleTabName;
  label: string;
  activeColor: string;
  activeBg: string;
  isFocused: boolean;
  onPress: () => void;
}

function TabItem({
  name,
  label,
  activeColor,
  activeBg,
  isFocused,
  onPress,
}: TabItemProps) {
  const activeProgress = useSharedValue(isFocused ? 1 : 0);
  const focusProgress = useSharedValue(isFocused ? 1 : 0);
  const pressScale = useSharedValue(1);

  useEffect(() => {
    activeProgress.set(withTiming(isFocused ? 1 : 0, { duration: 150 }));
    focusProgress.set(withSpring(isFocused ? 1 : 0, SPRING_CONFIG));
  }, [isFocused, activeProgress, focusProgress]);

  const pillAnimatedStyle = useAnimatedStyle(() => ({
    opacity: activeProgress.value,
    transform: [{ scale: 0.9 + activeProgress.value * 0.1 }],
  }));

  const iconAnimatedStyle = useAnimatedStyle(() => ({
    transform: [
      { translateY: -1.5 * focusProgress.value },
      { scale: (1 + 0.06 * focusProgress.value) * pressScale.value },
    ],
  }));

  const color = isFocused ? activeColor : COLORS.inactive;

  return (
    <Pressable
      onPress={onPress}
      onPressIn={() => {
        pressScale.set(withSpring(0.93, SPRING_CONFIG));
      }}
      onPressOut={() => {
        pressScale.set(withSpring(1, SPRING_CONFIG));
      }}
      style={styles.tabSlot}
      accessibilityRole="tab"
      accessibilityState={{ selected: isFocused }}
      accessibilityLabel={label}
    >
      <View style={styles.tabInner}>
        <Animated.View
          style={[
            styles.activePill,
            { backgroundColor: activeBg },
            pillAnimatedStyle,
          ]}
        />
        <Animated.View style={iconAnimatedStyle}>
          <DuotoneTabIcon name={name} color={color} isFocused={isFocused} />
        </Animated.View>
        <Text
          style={[
            styles.tabLabel,
            {
              color,
              fontFamily: isFocused ? 'BeVietnamPro_600SemiBold' : 'BeVietnamPro_500Medium',
            },
          ]}
          numberOfLines={1}
          adjustsFontSizeToFit
          minimumFontScale={0.85}
        >
          {label}
        </Text>
      </View>
    </Pressable>
  );
}

function CenterAddFab({
  label,
  onPress,
}: {
  label: string;
  onPress: () => void;
}) {
  const pressScale = useSharedValue(1);

  const fabAnimatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: pressScale.value }],
  }));

  return (
    <View style={styles.fabSlot}>
      <Pressable
        onPress={onPress}
        onPressIn={() => {
          pressScale.set(withSpring(0.9, SPRING_CONFIG));
        }}
        onPressOut={() => {
          pressScale.set(withSpring(1, SPRING_CONFIG));
        }}
        hitSlop={6}
        accessibilityRole="button"
        accessibilityLabel={label}
      >
        <Animated.View style={[styles.fabButton, fabAnimatedStyle]}>
          <Svg width={48} height={48} viewBox="0 0 48 48" style={StyleSheet.absoluteFill}>
            <Defs>
              <LinearGradient id="addFabOrb" x1="0%" y1="0%" x2="100%" y2="100%">
                <Stop offset="0%" stopColor="#FF8A4C" />
                <Stop offset="55%" stopColor="#FF6B35" />
                <Stop offset="100%" stopColor="#E14710" />
              </LinearGradient>
            </Defs>
            <Circle cx={24} cy={24} r={24} fill="url(#addFabOrb)" />
            <Path
              d="M7 20C10 11 17 6 24 6C31 6 38 11 41 20C34 14 29 12 24 12C19 12 14 14 7 20Z"
              fill="#FFFFFF"
              opacity={0.2}
            />
          </Svg>
          <Svg width={26} height={26} viewBox="0 0 24 24" fill="none">
            <Path
              d="M12 5v14M5 12h14"
              stroke="#FFFFFF"
              strokeWidth={2.75}
              strokeLinecap="round"
            />
          </Svg>
        </Animated.View>
      </Pressable>
    </View>
  );
}

function FloatingMiuMiuButton({
  bottomOffset,
  label,
  onPress,
}: {
  bottomOffset: number;
  label: string;
  onPress: () => void;
}) {
  const pressScale = useSharedValue(1);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: pressScale.value }],
  }));

  return (
    <View
      pointerEvents="box-none"
      style={[styles.aiFloatingAnchor, { bottom: bottomOffset }]}
    >
      <Pressable
        onPress={onPress}
        onPressIn={() => {
          pressScale.set(withSpring(0.92, SPRING_CONFIG));
        }}
        onPressOut={() => {
          pressScale.set(withSpring(1, SPRING_CONFIG));
        }}
        hitSlop={6}
        accessibilityRole="button"
        accessibilityLabel={label}
      >
        <Animated.View style={[styles.aiButtonWrap, animatedStyle]}>
          <View style={styles.aiButton}>
            <Image
              source={MIU_MIU_AVATAR}
              style={styles.aiMascot}
              contentFit="contain"
              cachePolicy="memory-disk"
              transition={120}
            />
          </View>
          <View style={styles.sparkleBadge}>
            <Sparkles size={10} color="#FFFFFF" strokeWidth={2.5} />
          </View>
        </Animated.View>
      </Pressable>
    </View>
  );
}

export function BottomTabBar({ state, emitter, navigateToTab }: BottomTabBarProps) {
  const { t } = useTranslation();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const isTabBarHidden = useUiStore((s) => s.isTabBarHidden);
  const [loginModalVisible, setLoginModalVisible] = useState(false);
  const [loginPromptFeature, setLoginPromptFeature] = useState<'split' | 'chat'>('split');
  const [isKeyboardVisible, setIsKeyboardVisible] = useState(false);
  const showDelayTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const hideProgress = useSharedValue(0);
  const activeRouteName = state.routes[state.index]?.name;
  const bottomPad = Math.max(insets.bottom, Platform.OS === 'ios' ? 16 : 12);

  useEffect(() => {
    const showEvent = Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
    const hideEvent = Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';
    const showSub = Keyboard.addListener(showEvent, () => {
      if (showDelayTimerRef.current) {
        clearTimeout(showDelayTimerRef.current);
        showDelayTimerRef.current = null;
      }
      setIsKeyboardVisible(true);
    });
    const hideSub = Keyboard.addListener(hideEvent, () => {
      if (showDelayTimerRef.current) {
        clearTimeout(showDelayTimerRef.current);
      }
      showDelayTimerRef.current = setTimeout(() => {
        setIsKeyboardVisible(false);
        showDelayTimerRef.current = null;
      }, 100);
    });
    return () => {
      showSub.remove();
      hideSub.remove();
      if (showDelayTimerRef.current) {
        clearTimeout(showDelayTimerRef.current);
      }
    };
  }, []);

  const shouldHide = isKeyboardVisible || isTabBarHidden;

  useEffect(() => {
    if (shouldHide) {
      hideProgress.set(
        withTiming(1, { duration: 170, easing: Easing.out(Easing.cubic) }),
      );
    } else {
      hideProgress.set(
        withTiming(0, { duration: 240, easing: Easing.out(Easing.cubic) }),
      );
    }
  }, [shouldHide, hideProgress]);

  const wrapperAnimatedStyle = useAnimatedStyle(() => ({
    opacity: 1 - hideProgress.value,
    transform: [{ translateY: hideProgress.value * 130 }],
  }));

  const handleTabPress = (tabName: VisibleTabName, isFocused: boolean) => {
    if (tabName === 'split' && !isAuthenticated) {
      setLoginPromptFeature('split');
      setLoginModalVisible(true);
      return;
    }

    const targetRoute = state.routes.find((route) => route.name === tabName);
    if (!targetRoute) return;

    const event = emitter.emit({
      type: 'tabPress',
      target: targetRoute.key,
      canPreventDefault: true,
    });

    if (!isFocused && !event.defaultPrevented) {
      navigateToTab(targetRoute.key);
    }
  };

  return (
    <>
      <Animated.View
        pointerEvents={shouldHide ? 'none' : 'box-none'}
        style={[
          styles.wrapper,
          { paddingBottom: bottomPad },
          wrapperAnimatedStyle,
        ]}
      >
        <FloatingMiuMiuButton
          bottomOffset={bottomPad + 64 + 14}
          label={t('chat.title')}
          onPress={() => {
            if (!isAuthenticated) {
              setLoginPromptFeature('chat');
              setLoginModalVisible(true);
              return;
            }
            router.push('/miumiu-chat');
          }}
        />

        <View style={styles.dock}>
          {LEFT_TABS.map((tab) => {
            const isFocused = activeRouteName === tab.name;
            return (
              <TabItem
                key={tab.name}
                name={tab.name}
                label={t(tab.labelKey)}
                activeColor={tab.activeColor}
                activeBg={tab.activeBg}
                isFocused={isFocused}
                onPress={() => handleTabPress(tab.name, isFocused)}
              />
            );
          })}

          <CenterAddFab
            label={t('tabs.addTransaction')}
            onPress={() => router.push('/add-transaction')}
          />

          {RIGHT_TABS.map((tab) => {
            const isFocused = activeRouteName === tab.name;
            return (
              <TabItem
                key={tab.name}
                name={tab.name}
                label={t(tab.labelKey)}
                activeColor={tab.activeColor}
                activeBg={tab.activeBg}
                isFocused={isFocused}
                onPress={() => handleTabPress(tab.name, isFocused)}
              />
            );
          })}
        </View>
      </Animated.View>

      <LoginRequiredModal
        visible={loginModalVisible}
        onClose={() => setLoginModalVisible(false)}
        redirect={loginPromptFeature === 'chat' ? '/miumiu-chat' : '/(tabs)/split'}
        title={
          loginPromptFeature === 'chat'
            ? t('chat.loginTitle')
            : t('split.loginTitle')
        }
        message={
          loginPromptFeature === 'chat'
            ? t('chat.loginMessage')
            : t('split.loginMessage')
        }
      />
    </>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    zIndex: 100,
    paddingHorizontal: 16,
    alignItems: 'center',
  },
  aiFloatingAnchor: {
    position: 'absolute',
    right: 16,
    zIndex: 110,
  },
  aiButtonWrap: {
    position: 'relative',
  },
  aiButton: {
    width: 54,
    height: 54,
    borderRadius: 27,
    backgroundColor: '#FFF7ED',
    borderWidth: 2.5,
    borderColor: COLORS.brand,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    shadowColor: COLORS.brand,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.28,
    shadowRadius: 10,
    elevation: 8,
  },
  aiMascot: {
    width: 44,
    height: 44,
  },
  sparkleBadge: {
    position: 'absolute',
    top: -2,
    right: -2,
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: COLORS.brand,
    borderWidth: 2,
    borderColor: COLORS.fabHalo,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dock: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: COLORS.surface,
    height: 64,
    width: '100%',
    maxWidth: 460,
    borderRadius: 28,
    paddingHorizontal: 6,
    borderWidth: 1,
    borderColor: COLORS.border,
    shadowColor: COLORS.shadow,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.08,
    shadowRadius: 16,
    elevation: 10,
  },
  tabSlot: {
    flex: 1,
    minHeight: 48,
    height: '100%',
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabInner: {
    width: '100%',
    height: '100%',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
    position: 'relative',
  },
  activePill: {
    position: 'absolute',
    top: 6,
    bottom: 6,
    left: 4,
    right: 4,
    borderRadius: 20,
  },
  tabLabel: {
    fontSize: 11,
    lineHeight: 14,
    textAlign: 'center',
    letterSpacing: -0.1,
    paddingHorizontal: 2,
  },
  fabSlot: {
    width: 68,
    alignItems: 'center',
    justifyContent: 'center',
  },
  fabButton: {
    width: 56,
    height: 56,
    borderRadius: 28,
    marginTop: -24,
    backgroundColor: COLORS.brand,
    borderWidth: 4,
    borderColor: COLORS.fabHalo,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    shadowColor: COLORS.brand,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.34,
    shadowRadius: 12,
    elevation: 8,
  },
});