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

// Active label colors per tab (signature palette)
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
    const activeColor = ACTIVE_COLORS[routeName] || '#FF4081';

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
        <View
          style={[
            styles.tabContent,
            isFocused && {
              backgroundColor: activeColor,
              borderRadius: 24,
            },
          ]}
        >
          <IconComponent focused={isFocused} size={28} />
          {label && (
            <Text
              style={[
                styles.tabLabel,
                isFocused && styles.activeTabLabel,
              ]}
            >
              {label}
            </Text>
          )}
        </View>
      </TouchableOpacity>
    );
  };

  return (
    // pointerEvents="box-none" cho phép touches pass-through ngoài bar
    <View style={styles.container} pointerEvents="box-none">
      {/* Floating pill bar — overflow: visible để orb nhô lên */}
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
    height: 120,
    justifyContent: 'flex-end',
  },
  floatingBar: {
    marginBottom: Platform.OS === 'ios' ? 20 : 12,
    borderRadius: 30,
    backgroundColor: '#FFFFFF',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -2 },
    shadowOpacity: 0.07,
    shadowRadius: 24,
    elevation: 20,
    borderWidth: 1,
    borderColor: '#F0F0F5',
  },
  tabsContainer: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-around',
    paddingHorizontal: 8,
    paddingBottom: 8,
    paddingTop: 10,
    height: 68,
  },
  tabWrapper: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'flex-end',
    flexDirection: 'column',
    gap: 2,
    paddingBottom: 2,
    borderRadius: 22,
    paddingHorizontal: 8,
    paddingTop: 4,
  },
  activeTabWrapper: {
    // extra styles for active tab wrapper if needed
  },
  tabContent: {
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'column',
    gap: 4,
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 24,
    minWidth: 56,
  },
  iconWrapper: {
    alignItems: 'center',
    justifyContent: 'center',
    width: 46,
    height: 40,
    borderRadius: 22,
  },
  labelContainer: {
    height: 15,
    justifyContent: 'center',
  },
  tabLabel: {
    fontSize: 10,
    fontWeight: '700',
    color: '#9CA3AF',
    lineHeight: 12,
    textAlign: 'center',
    letterSpacing: 0.1,
  },
  activeTabLabel: {
    color: '#FFFFFF',
    fontWeight: '800',
  },
  centerButtonWrapper: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'flex-end',
    paddingBottom: 0,
  },
});
