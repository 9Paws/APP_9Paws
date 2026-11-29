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
          <IconComponent {...descriptors[routeName]?.options?.tabBarButton?.props} />
        </TouchableOpacity>
      );
    }

    return (
      <TouchableOpacity
        key={routeName}
        activeOpacity={0.7}
        onPress={pressHandler}
        style={styles.tabWrapper}
        accessibilityRole="tab"
        accessibilityState={{ selected: isFocused }}
        accessibilityLabel={label}
      >
        <View style={styles.iconWrapper}>
          <IconComponent focused={isFocused} size={28} />
        </View>
        {label && (
          <View style={styles.labelContainer}>
            <Text
              style={[
                styles.tabLabel,
                isFocused && styles.tabLabelActive,
              ]}
            >
              {label}
            </Text>
          </View>
        )}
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
  },
  floatingBar: {
    marginBottom: Platform.OS === 'ios' ? 20 : 12,
    borderRadius: 28,
    backgroundColor: '#FFFFFF',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.08,
    shadowRadius: 20,
    elevation: 16,
    borderWidth: 1,
    borderColor: '#F1F2F4',
    overflow: 'hidden',
  },
  tabsContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    paddingHorizontal: 12,
    paddingVertical: 8,
    height: 60,
  },
  tabWrapper: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'column',
    gap: 3,
  },
  iconWrapper: {
    alignItems: 'center',
    justifyContent: 'center',
    width: 40,
    height: 36,
    borderRadius: 18,
  },
  labelContainer: {
    height: 16,
    justifyContent: 'center',
  },
  tabLabel: {
    fontSize: 10,
    fontWeight: '700',
    color: '#9CA3AF',
    lineHeight: 12,
    textAlign: 'center',
    letterSpacing: 0.2,
  },
  tabLabelActive: {
    color: '#F15C22',
  },
  centerButtonWrapper: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
});