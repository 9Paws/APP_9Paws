import React, { useEffect } from 'react';
import { View, StyleSheet, TouchableOpacity, Platform, Text } from 'react-native';
import { useTranslation } from 'react-i18next';
import Animated, {
  useSharedValue,
  withSpring,
  withTiming,
  useAnimatedStyle,
} from 'react-native-reanimated';
import Svg, { Path, Circle, Ellipse } from 'react-native-svg';

const COLORS = {
  primary: '#F15C22',
  secondary: '#6B21A8',
  secondarySoft: '#F3E8FF',
  surface: '#FFFFFF',
  inactive: '#9CA3AF',
  border: '#F3F4F6',
  shadow: '#111827',
};

const GOLDEN = 1.27;
const ICON_SIZE = Math.round(22 * GOLDEN);
const ICON_STROKE = Math.round(2 * GOLDEN);

const TabIcon = ({
  name,
  color,
  size = ICON_SIZE,
  strokeWidth = ICON_STROKE,
}: {
  name: string;
  color: string;
  size?: number;
  strokeWidth?: number;
}) => {
  switch (name) {
    case 'overview':
      return (
        <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
          <Path
            d="M21.21 15.89A10 10 0 1 1 8 2.83"
            stroke={color}
            strokeWidth={strokeWidth}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <Path
            d="M22 12A10 10 0 0 0 12 2v10z"
            stroke={color}
            strokeWidth={strokeWidth}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </Svg>
      );
    case 'history':
      return (
        <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
          <Circle cx={12} cy={12} r={9} stroke={color} strokeWidth={strokeWidth} />
          <Path
            d="M12 7v5l3 2"
            stroke={color}
            strokeWidth={strokeWidth}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </Svg>
      );
    case 'split':
      return (
        <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
          <Circle cx={9} cy={8.5} r={3.2} stroke={color} strokeWidth={strokeWidth} />
          <Path
            d="M3.5 19c0-2.8 2.3-4.8 5.5-4.8s5.5 2 5.5 4.8"
            stroke={color}
            strokeWidth={strokeWidth}
            strokeLinecap="round"
          />
          <Circle cx={17} cy={9.5} r={2.3} stroke={color} strokeWidth={strokeWidth} />
          <Path
            d="M17 14.8c2 0 3.5 1.2 3.5 3.2"
            stroke={color}
            strokeWidth={strokeWidth}
            strokeLinecap="round"
          />
        </Svg>
      );
    case 'profile':
      return (
        <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
          <Ellipse cx={12} cy={16.5} rx={4.5} ry={3.2} stroke={color} strokeWidth={strokeWidth} />
          <Circle cx={7.2} cy={12} r={1.5} stroke={color} strokeWidth={strokeWidth} />
          <Circle cx={10.3} cy={9.3} r={1.5} stroke={color} strokeWidth={strokeWidth} />
          <Circle cx={13.7} cy={9.3} r={1.5} stroke={color} strokeWidth={strokeWidth} />
          <Circle cx={16.8} cy={12} r={1.5} stroke={color} strokeWidth={strokeWidth} />
        </Svg>
      );
    case 'add':
      return (
        <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
          <Path
            d="M12 5v14M5 12h14"
            stroke={color}
            strokeWidth={2.4}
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

interface TabItemProps {
  routeName: string;
  isFocused: boolean;
  t: (key: string) => string;
  onPress: () => void;
}

function TabItem({ routeName, isFocused, t, onPress }: TabItemProps) {
  const tabConfig = TABS.find((item) => item.name === routeName);
  const { iconName, label: labelKey } = tabConfig!;
  const label = labelKey ? t(labelKey) : '';

  const pillScale = useSharedValue(isFocused ? 1 : 0.96);
  const pillOpacity = useSharedValue(isFocused ? 1 : 0);

  useEffect(() => {
    pillScale.value = withSpring(isFocused ? 1 : 0.96, { damping: 16, stiffness: 200 });
    pillOpacity.value = withTiming(isFocused ? 1 : 0, { duration: 180 });
  }, [isFocused, pillScale, pillOpacity]);

  const animatedPillStyle = useAnimatedStyle(() => ({
    transform: [{ scale: pillScale.value }],
  }));

  const animatedBgStyle = useAnimatedStyle(() => ({
    opacity: pillOpacity.value,
  }));

  if (!tabConfig) return null;

  return (
    <TouchableOpacity
      activeOpacity={0.75}
      onPress={onPress}
      style={styles.tabButton}
      accessibilityRole="tab"
      accessibilityState={{ selected: isFocused }}
      accessibilityLabel={label}
    >
      <Animated.View style={[styles.tabPill, animatedPillStyle]}>
        <Animated.View style={[styles.activePillBg, animatedBgStyle]} />
        <TabIcon
          name={iconName}
          color={isFocused ? COLORS.secondary : COLORS.inactive}
        />
        {label ? (
          <Text
            style={[
              styles.tabLabel,
              {
                color: isFocused ? COLORS.secondary : COLORS.inactive,
                fontWeight: isFocused ? '700' : '500',
              },
            ]}
            numberOfLines={1}
            adjustsFontSizeToFit
            minimumFontScale={0.8}
          >
            {label}
          </Text>
        ) : null}
      </Animated.View>
    </TouchableOpacity>
  );
}

export function BottomTabBar({ state, emitter, navigateToTab }: BottomTabBarProps) {
  const { t } = useTranslation();
  const currentIndex = state.index;
  const addScale = useSharedValue(1);

  const getRouteKey = (routeName: string) => {
    const route = state.routes.find((r) => r.name === routeName);
    return route?.key || routeName;
  };

  const addAnimatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: addScale.value }],
  }));

  const renderTab = (routeName: string, index: number) => {
    const isFocused = currentIndex === index;
    const isCenter = routeName === 'add';
    const tabConfig = TABS.find((item) => item.name === routeName);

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
          onPressIn={() => {
            addScale.value = withSpring(0.92, { damping: 15, stiffness: 220 });
          }}
          onPressOut={() => {
            addScale.value = withSpring(1, { damping: 15, stiffness: 220 });
          }}
          accessibilityRole="button"
          accessibilityLabel={t('tabs.addTransaction')}
          style={styles.centerSpacer}
        >
          <Animated.View style={[styles.fabButton, addAnimatedStyle]}>
            <TabIcon name="add" color={COLORS.surface} size={Math.round(24 * GOLDEN)} />
          </Animated.View>
        </TouchableOpacity>
      );
    }

    return (
      <TabItem
        key={routeName}
        routeName={routeName}
        isFocused={isFocused}
        t={t}
        onPress={pressHandler}
      />
    );
  };

  return (
    <View style={styles.wrapper} pointerEvents="box-none">
      <View style={styles.barContainer}>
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
    paddingHorizontal: Math.round(16 * GOLDEN),
    paddingBottom: Platform.OS === 'ios' ? Math.round(24 * GOLDEN) : Math.round(14 * GOLDEN),
    alignItems: 'center',
  },
  barContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.surface,
    height: Math.round(66 * GOLDEN),
    width: '100%',
    maxWidth: Math.round(460 * GOLDEN),
    borderRadius: Math.round(33 * GOLDEN),
    paddingHorizontal: Math.round(8 * GOLDEN),
    borderWidth: 1,
    borderColor: COLORS.border,
    shadowColor: COLORS.shadow,
    shadowOffset: { width: 0, height: Math.round(8 * GOLDEN) },
    shadowOpacity: 0.08,
    shadowRadius: Math.round(16 * GOLDEN),
    elevation: 8,
  },
  tabsContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    width: '100%',
    height: '100%',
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
    paddingVertical: Math.round(6 * GOLDEN),
    paddingHorizontal: Math.round(8 * GOLDEN),
    borderRadius: Math.round(20 * GOLDEN),
    width: '92%',
    gap: Math.round(3 * GOLDEN),
    position: 'relative',
  },
  activePillBg: {
    backgroundColor: COLORS.secondarySoft,
    borderRadius: Math.round(20 * GOLDEN),
  },
  tabLabel: {
    fontSize: Math.round(11 * GOLDEN),
    lineHeight: Math.round(14 * GOLDEN),
    textAlign: 'center',
    letterSpacing: -0.1,
  },
  centerSpacer: {
    width: Math.round(62 * GOLDEN),
    alignItems: 'center',
    justifyContent: 'center',
  },
  fabButton: {
    width: Math.round(50 * GOLDEN),
    height: Math.round(50 * GOLDEN),
    borderRadius: Math.round(25 * GOLDEN),
    backgroundColor: COLORS.secondary,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: COLORS.secondary,
    shadowOffset: { width: 0, height: Math.round(4 * GOLDEN) },
    shadowOpacity: 0.3,
    shadowRadius: Math.round(8 * GOLDEN),
    elevation: 6,
  },
});