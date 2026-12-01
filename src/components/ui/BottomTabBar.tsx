import React, { useEffect } from 'react';
import { View, StyleSheet, TouchableOpacity, Platform, Text, Animated, Pressable } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useSharedValue, withSpring, withTiming, useAnimatedStyle } from 'react-native-reanimated';
import Svg, { Path, Circle } from 'react-native-svg';

const COLORS = {
  primary: '#0F172A',
  accent: '#10B981',
  accentSoft: '#ECFDF5',
  surface: '#FFFFFF',
  inactive: '#94A3B8',
  border: '#F1F5F9',
};

const TabIcon = ({ name, color, size = 22 }: { name: string; color: string; size?: number }) => {
  switch (name) {
    case 'overview':
      return (
        <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
          <Path
            d="M21.21 15.89A10 10 0 1 1 8 2.83"
            stroke={color}
            strokeWidth={2}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <Path
            d="M22 12A10 10 0 0 0 12 2v10z"
            stroke={color}
            strokeWidth={2}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </Svg>
      );
    case 'history':
      return (
        <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
          <Circle cx={12} cy={12} r={9} stroke={color} strokeWidth={2} />
          <Path
            d="M12 7v5l3 2"
            stroke={color}
            strokeWidth={2}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </Svg>
      );
    case 'split':
      return (
        <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
          <Circle cx={9} cy={8} r={3.5} stroke={color} strokeWidth={2} />
          <Path
            d="M3 19c0-3 2.5-5 6-5s6 2 6 5"
            stroke={color}
            strokeWidth={2}
            strokeLinecap="round"
          />
          <Circle cx={17} cy={9} r={2.5} stroke={color} strokeWidth={2} />
          <Path
            d="M17 14.5c2.2 0 4 1.3 4 3.5"
            stroke={color}
            strokeWidth={2}
            strokeLinecap="round"
          />
        </Svg>
      );
    case 'profile':
      return (
        <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
          <Circle cx={12} cy={15.5} r={3.5} stroke={color} strokeWidth={2} />
          <Circle cx={7} cy={10.5} r={1.6} stroke={color} strokeWidth={1.8} />
          <Circle cx={10.3} cy={7.5} r={1.6} stroke={color} strokeWidth={1.8} />
          <Circle cx={13.7} cy={7.5} r={1.6} stroke={color} strokeWidth={1.8} />
          <Circle cx={17} cy={10.5} r={1.6} stroke={color} strokeWidth={1.8} />
        </Svg>
      );
    case 'add':
      return (
        <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
          <Path
            d="M12 5v14M5 12h14"
            stroke={color}
            strokeWidth={2.8}
            strokeLinecap="round"
          />
        </Svg>
      );
    default:
      return null;
  }
};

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

const TABS = [
  { name: 'index', iconName: 'overview', label: 'tabs.overview' },
  { name: 'history', iconName: 'history', label: 'tabs.history' },
  { name: 'add', iconName: 'add', label: '' },
  { name: 'split', iconName: 'split', label: 'tabs.split' },
  { name: 'profile', iconName: 'profile', label: 'tabs.profile' },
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
  const { iconName, label: labelKey } = tabConfig!;
  const label = labelKey ? t(labelKey) : '';

  const pillScale = useSharedValue(isFocused ? 1 : 0.94);
  const pillBg = useSharedValue(isFocused ? COLORS.accentSoft : 'transparent');

  useEffect(() => {
    pillScale.value = withSpring(isFocused ? 1 : 0.94, { damping: 15, stiffness: 180 });
    pillBg.value = withTiming(isFocused ? COLORS.accentSoft : 'transparent', { duration: 200 });
  }, [isFocused, pillScale, pillBg]);

  const animatedPillStyle = useAnimatedStyle(() => ({
    backgroundColor: pillBg.value,
    transform: [{ scale: pillScale.value }],
  })) as any;

  if (!tabConfig) return null;

  return (
    <TouchableOpacity
      key={routeName}
      activeOpacity={0.75}
      onPress={onPress}
      style={styles.tabButton}
      accessibilityRole="tab"
      accessibilityState={{ selected: isFocused }}
      accessibilityLabel={label}
    >
      <Animated.View style={[styles.tabPill, animatedPillStyle]}>
        <TabIcon
          name={iconName}
          color={isFocused ? COLORS.accent : COLORS.inactive}
        />
        {label && (
          <Text
            style={[
              styles.tabLabel,
              {
                color: isFocused ? COLORS.primary : COLORS.inactive,
                fontWeight: isFocused ? '700' : '500',
              },
            ]}
            numberOfLines={1}
            adjustsFontSizeToFit
          >
            {label}
          </Text>
        )}
      </Animated.View>
    </TouchableOpacity>
  );
}

export function BottomTabBar({ state, emitter, descriptors, navigateToTab }: BottomTabBarProps) {
  const { t } = useTranslation();
  const currentIndex = state.index;

  const indicatorX = useSharedValue(-84);
  const addScale = useSharedValue(1);

  const getRouteKey = (routeName: string) => {
    const route = state.routes.find(r => r.name === routeName);
    return route?.key || routeName;
  };

  useEffect(() => {
    const tabPosition = NON_CENTER_INDICES.indexOf(currentIndex);
    if (tabPosition !== -1) {
      indicatorX.value = withSpring(tabPosition * 56 - 84, { damping: 18, stiffness: 200 });
    }
  }, [currentIndex, indicatorX]);

  const indicatorStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: indicatorX.value }],
  })) as any;

  const addAnimatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: addScale.value }],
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
          activeOpacity={0.9}
          onPress={pressHandler}
          onPressIn={() => { addScale.value = withSpring(0.9, { damping: 15, stiffness: 200 }); }}
          onPressOut={() => { addScale.value = withSpring(1, { damping: 15, stiffness: 200 }); }}
          accessibilityRole="button"
          accessibilityLabel={t('tabs.addTransaction')}
          style={styles.centerSpacer}
        >
          <Animated.View style={[styles.fabWrapper, addAnimatedStyle]}>
            <Pressable style={styles.fabButton}>
              <TabIcon name="add" color={COLORS.accent} size={26} />
            </Pressable>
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
    <View style={styles.wrapper}>
      <View style={styles.barContainer}>
        <Animated.View style={[styles.indicator, indicatorStyle]} />
        <View style={styles.tabsContainer}>
          {TABS.map((tab, index) => renderTab(tab.name, index))}
        </View>
      </View>
    </View>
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
    height: 100,
    justifyContent: 'flex-end',
    alignItems: 'center',
  },
  barContainer: {
    marginBottom: Platform.OS === 'ios' ? 24 : 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: COLORS.surface,
    height: 70,
    width: '100%',
    maxWidth: 500,
    borderRadius: 35,
    paddingHorizontal: 10,
    borderWidth: 1,
    borderColor: COLORS.border,
    shadowColor: COLORS.primary,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.08,
    shadowRadius: 16,
    elevation: 8,
    position: 'relative',
    overflow: 'visible',
  },
  indicator: {
    position: 'absolute',
    bottom: 50,
    width: 28,
    height: 4,
    borderRadius: 2,
    backgroundColor: COLORS.accent,
    opacity: 0,
  },
  tabsContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    width: '100%',
    height: '100%',
    paddingHorizontal: 4,
  },
  tabButton: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    height: '100%',
  },
  tabPill: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 20,
    minWidth: 58,
    gap: 3,
  },
  tabLabel: {
    fontSize: 11,
    lineHeight: 13,
    textAlign: 'center',
    letterSpacing: -0.2,
  },
  centerSpacer: {
    width: 64,
    alignItems: 'center',
    justifyContent: 'center',
  },
  fabWrapper: {
    position: 'absolute',
    top: -16,
    alignSelf: 'center',
    padding: 5,
    borderRadius: 36,
    backgroundColor: COLORS.surface,
  },
  fabButton: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: COLORS.primary,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.25,
    shadowRadius: 10,
    elevation: 6,
  },
});