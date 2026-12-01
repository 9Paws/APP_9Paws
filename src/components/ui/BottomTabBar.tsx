import React, { useEffect } from 'react';
import { View, StyleSheet, TouchableOpacity, Platform, Text, Animated } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useSharedValue, withSpring, withTiming, useAnimatedStyle } from 'react-native-reanimated';

interface Route {
  key: string;
  name: string;
}

interface BottomTabBarProps {
  state: {
    routes: Route[];
    index: number;
  };
  emitter: {
    emit: (event: any) => any;
  };
  descriptors: Record<string, { options: any }>;
  navigateToTab: (routeKey: string) => void;
}

const PURPLE_ACCENT = '#7C3AED';
const INACTIVE_COLOR = '#475569';
const BG_COLOR = '#FFFFFF';
const BORDER_COLOR = 'rgba(0,0,0,0.04)';
const SHADOW_COLOR = '#1E293B';
const SCREEN_BG = '#FAF8F5';

const TABS = [
  { name: 'index', activeIcon: '●', inactiveIcon: '○', label: 'tabs.overview' },
  { name: 'history', activeIcon: '⏰', inactiveIcon: '🕐', label: 'tabs.history' },
  { name: 'add', activeIcon: '+', inactiveIcon: '+', label: '' },
  { name: 'split', activeIcon: '👥', inactiveIcon: '👤', label: 'tabs.split' },
  { name: 'profile', activeIcon: '🐾', inactiveIcon: '🐾', label: 'tabs.profile' },
];

const NON_CENTER_INDICES = [0, 1, 3, 4];

interface TabItemProps {
  routeName: string;
  index: number;
  isFocused: boolean;
  t: (key: string) => string;
  onPress: () => void;
}

function TabItem({ routeName, index, isFocused, t, onPress }: TabItemProps) {
  const tabConfig = TABS.find(t => t.name === routeName);
  const { activeIcon, inactiveIcon, label: labelKey } = tabConfig!;
  const label = labelKey ? t(labelKey) : '';

  const iconScale = useSharedValue(isFocused ? 1.1 : 1);
  const iconTranslateY = useSharedValue(isFocused ? -2 : 0);
  const dotScale = useSharedValue(isFocused ? 1 : 0);
  const dotOpacity = useSharedValue(isFocused ? 1 : 0);

  useEffect(() => {
    iconScale.value = withSpring(isFocused ? 1.1 : 1, { damping: 15, stiffness: 200 });
    iconTranslateY.value = withSpring(isFocused ? -2 : 0, { damping: 15, stiffness: 200 });
    dotScale.value = withSpring(isFocused ? 1 : 0, { damping: 10, stiffness: 150 });
    dotOpacity.value = withTiming(isFocused ? 1 : 0, { duration: 200 });
  }, [isFocused, iconScale, iconTranslateY, dotScale, dotOpacity]);

  const iconStyle = useAnimatedStyle(() => ({
    transform: [
      { scale: iconScale.value },
      { translateY: iconTranslateY.value },
    ],
  })) as any;

  const dotStyle = useAnimatedStyle(() => ({
    opacity: dotOpacity.value,
    transform: [{ scale: dotScale.value }],
  })) as any;

  if (!tabConfig) return null;

  return (
    <TouchableOpacity
      key={routeName}
      activeOpacity={0.75}
      onPress={onPress}
      style={styles.tabWrapper}
      accessibilityRole="tab"
      accessibilityState={{ selected: isFocused }}
      accessibilityLabel={label}
    >
      <View style={styles.tabContent}>
        <Animated.View style={[styles.iconWrapper, iconStyle]}>
          <Text style={{ fontSize: 22, color: isFocused ? PURPLE_ACCENT : INACTIVE_COLOR }}>
            {isFocused ? activeIcon : inactiveIcon}
          </Text>
        </Animated.View>
        {label && (
          <Text
            style={[
              styles.tabLabel,
              {
                color: isFocused ? PURPLE_ACCENT : INACTIVE_COLOR,
                fontWeight: isFocused ? '600' : '500',
              },
            ]}
            numberOfLines={1}
            adjustsFontSizeToFit
          >
            {label}
          </Text>
        )}
        <Animated.View style={[styles.activeDot, dotStyle]} />
      </View>
    </TouchableOpacity>
  );
}

export function BottomTabBar({ state, emitter, descriptors, navigateToTab }: BottomTabBarProps) {
  const { t } = useTranslation();
  const currentIndex = state.index;

  const indicatorX = useSharedValue(-84);
  const activeDotScale = useSharedValue(0);
  const pressScale = useSharedValue(1);

  const getRouteKey = (routeName: string) => {
    const route = state.routes.find(r => r.name === routeName);
    return route?.key || routeName;
  };

  useEffect(() => {
    const tabPosition = NON_CENTER_INDICES.indexOf(currentIndex);
    if (tabPosition !== -1) {
      indicatorX.value = withSpring(tabPosition * 56 - 84, { damping: 18, stiffness: 200 });
      activeDotScale.value = withSpring(1, { damping: 12, stiffness: 180 });
    }
  }, [currentIndex, indicatorX, activeDotScale]);

  const indicatorStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: indicatorX.value }],
  })) as any;

  const pressScaleStyle = useAnimatedStyle(() => ({
    transform: [{ scale: pressScale.value }],
  })) as any;

  const renderTab = (routeName: string, index: number) => {
    const isFocused = currentIndex === index;
    const isCenter = routeName === 'add';
    const tabConfig = TABS.find(t => t.name === routeName);

    if (!tabConfig) return null;

    const routeKey = getRouteKey(routeName);

    const pressHandler = () => {
      const event = emitter.emit({
        type: 'tabPress',
        target: routeName,
        canPreventDefault: true,
      });

      if (!event.defaultPrevented) {
        navigateToTab(routeKey);
      }
    };

    if (isCenter) {
      return (
        <TouchableOpacity
          key={routeName}
          activeOpacity={0.92}
          onPress={pressHandler}
          onPressIn={() => { pressScale.value = withSpring(0.92, { damping: 15, stiffness: 200 }); }}
          onPressOut={() => { pressScale.value = withSpring(1, { damping: 15, stiffness: 200 }); }}
          accessibilityRole="button"
          accessibilityLabel={t('tabs.addTransaction')}
          style={styles.centerButtonWrapper}
        >
          <Animated.View style={[styles.centerButton, styles.gradientButton, pressScaleStyle]}>
            <Text style={styles.plusIcon}>+</Text>
          </Animated.View>
        </TouchableOpacity>
      );
    }

    return (
      <TabItem
        routeName={routeName}
        index={index}
        isFocused={isFocused}
        t={t}
        onPress={pressHandler}
      />
    );
  };

  return (
    <View style={styles.container} pointerEvents="box-none">
      <View style={styles.navBar} pointerEvents="auto">
        <Animated.View style={[styles.indicator, indicatorStyle]} />
        <View style={styles.tabsContainer}>
          {TABS.map((tab, index) => renderTab(tab.name, index))}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    zIndex: 100,
    paddingHorizontal: 16,
    height: 100,
    justifyContent: 'flex-end',
  },
  navBar: {
    marginBottom: Platform.OS === 'ios' ? 24 : 16,
    borderRadius: 999,
    backgroundColor: BG_COLOR,
    shadowColor: SHADOW_COLOR,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.08,
    shadowRadius: 16,
    elevation: 6,
    borderWidth: 1,
    borderColor: BORDER_COLOR,
    position: 'relative',
    overflow: 'visible',
    width: '92%',
    alignSelf: 'center',
    height: 64,
  },
  indicator: {
    position: 'absolute',
    bottom: 50,
    width: 28,
    height: 4,
    borderRadius: 2,
    backgroundColor: PURPLE_ACCENT,
  },
  tabsContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    paddingHorizontal: 4,
    paddingVertical: 8,
    height: 64,
  },
  tabWrapper: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 4,
  },
  tabContent: {
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'column',
    gap: 3,
    paddingHorizontal: 8,
    paddingVertical: 4,
    position: 'relative',
  },
  iconWrapper: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 22,
  },
  tabLabel: {
    fontSize: 10.5,
    lineHeight: 12,
    textAlign: 'center',
    letterSpacing: 0.2,
  },
  activeDot: {
    position: 'absolute',
    bottom: -6,
    width: 5,
    height: 5,
    borderRadius: 2.5,
    backgroundColor: PURPLE_ACCENT,
  },
  centerButtonWrapper: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: -20,
    zIndex: 10,
  },
  centerButton: {
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: PURPLE_ACCENT,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.3,
    shadowRadius: 10,
    elevation: 12,
    overflow: 'hidden',
  },
  gradientButton: {
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 4,
    borderColor: SCREEN_BG,
    backgroundColor: PURPLE_ACCENT,
  },
  plusIcon: {
    fontSize: 28,
    fontWeight: '700',
    color: '#FFFFFF',
    lineHeight: 34,
  },
});