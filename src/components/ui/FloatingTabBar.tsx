import React from 'react';
import { View, StyleSheet, TouchableOpacity, Platform, Text } from 'react-native';
import { useTranslation } from 'react-i18next';
import {
  GlowOverviewIcon,
  GlowExpenseIcon,
  GlowAddCenterButton,
  GlowSplitIcon,
  GlowProfileIcon,
} from '@/components/icons/GlowTabIcons';

interface Route {
  key: string;
  name: string;
}

interface FloatingTabBarProps {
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

// Brand primary color
const BRAND_PRIMARY = '#F15C22';

// Active indicator colors per tab (semantic palette)
const ACTIVE_COLORS: Record<string, string> = {
  index: '#FF4081',
  history: '#00BCD4',
  split: '#9C27B0',
  profile: '#00E676',
};

const TABS = [
  { name: 'index', icon: GlowOverviewIcon, label: 'tabs.overview' },
  { name: 'history', icon: GlowExpenseIcon, label: 'tabs.history' },
  { name: 'add', icon: GlowAddCenterButton, label: '' },
  { name: 'split', icon: GlowSplitIcon, label: 'tabs.split' },
  { name: 'profile', icon: GlowProfileIcon, label: 'tabs.profile' },
];

export function FloatingTabBar({ state, emitter, descriptors, navigateToTab }: FloatingTabBarProps) {
  const { t } = useTranslation();
  const currentIndex = state.index;

  const getRouteKey = (routeName: string) => {
    const route = state.routes.find(r => r.name === routeName);
    return route?.key || routeName;
  };

  const renderTab = (routeName: string, index: number) => {
    const isFocused = currentIndex === index;
    const isCenter = routeName === 'add';
    const tabConfig = TABS.find(t => t.name === routeName);

    if (!tabConfig) return null;

    const IconComponent = tabConfig.icon;
    const label = tabConfig.label ? t(tabConfig.label) : '';
    const routeKey = getRouteKey(routeName);
    const activeColor = ACTIVE_COLORS[routeName] || BRAND_PRIMARY;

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
          activeOpacity={0.85}
          onPress={pressHandler}
          accessibilityRole="button"
          accessibilityLabel={t('tabs.addTransaction')}
          style={styles.centerButtonWrapper}
        >
          <IconComponent />
        </TouchableOpacity>
      );
    }

    return (
      <TouchableOpacity
        key={routeName}
        activeOpacity={0.7}
        onPress={pressHandler}
        style={[
          styles.tabWrapper,
          isFocused && styles.activeTabWrapper,
        ]}
        accessibilityRole="tab"
        accessibilityState={{ selected: isFocused }}
        accessibilityLabel={label}
      >
        <View style={styles.tabContent}>
          <IconComponent focused={isFocused} size={28} />
          {label && (
            <Text
              style={[
                styles.tabLabel,
                isFocused && { ...styles.activeTabLabel, color: activeColor },
              ]}
            >
              {label}
            </Text>
          )}
          {isFocused && (
            <View style={[styles.activeIndicator, { backgroundColor: activeColor }]} />
          )}
        </View>
      </TouchableOpacity>
    );
  };

  return (
    <View style={styles.container} pointerEvents="box-none">
      <View style={styles.floatingBar} pointerEvents="auto">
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
  floatingBar: {
    marginBottom: Platform.OS === 'ios' ? 24 : 16,
    borderRadius: 28,
    backgroundColor: '#FFFFFF',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.08,
    shadowRadius: 28,
    elevation: 24,
    borderWidth: 1,
    borderColor: '#F0F0F5',
  },
  tabsContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    paddingHorizontal: 12,
    paddingVertical: 10,
    height: 64,
  },
  tabWrapper: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 4,
  },
  activeTabWrapper: {},
  tabContent: {
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'column',
    gap: 4,
    paddingHorizontal: 12,
    paddingVertical: 6,
    position: 'relative',
  },
  tabLabel: {
    fontSize: 10,
    fontWeight: '600',
    color: '#9CA3AF',
    lineHeight: 12,
    textAlign: 'center',
    letterSpacing: 0.2,
  },
  activeTabLabel: {
    fontWeight: '700',
  },
  activeIndicator: {
    position: 'absolute',
    bottom: -6,
    left: '50%',
    width: 20,
    height: 3,
    borderRadius: 2,
    marginLeft: -10,
  },
  centerButtonWrapper: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
});
