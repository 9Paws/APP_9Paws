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

interface FloatingTabBarProps {
  state: {
    routes: { name: string }[];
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

  const renderTab = (routeName: string, index: number) => {
    const isFocused = currentIndex === index;
    const isCenter = routeName === 'add';
    const tabConfig = TABS.find(t => t.name === routeName);

    if (!tabConfig) return null;

    const IconComponent = tabConfig.icon;
    const label = tabConfig.label ? t(tabConfig.label) : '';

    const pressHandler = () => {
      const event = emitter.emit({
        type: 'tabPress',
        target: routeName,
        canPreventDefault: true,
      });

      if (!event.defaultPrevented) {
        navigateToTab(routeName);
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
  },
  floatingBar: {
    marginHorizontal: 16,
    marginBottom: Platform.OS === 'ios' ? 24 : 16,
    borderRadius: 32,
    backgroundColor: '#FFFFFF',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -8 },
    shadowOpacity: 0.12,
    shadowRadius: 24,
    elevation: 20,
    borderWidth: 1,
    borderColor: '#F3F4F6',
    overflow: 'hidden',
  },
  tabsContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 8,
    paddingVertical: 10,
    height: 64,
  },
  tabWrapper: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'column',
    gap: 2,
    minWidth: 56,
  },
  iconWrapper: {
    alignItems: 'center',
    justifyContent: 'center',
    width: 44,
    height: 38,
    borderRadius: 20,
  },
  labelContainer: {
    height: 16,
    justifyContent: 'center',
  },
  tabLabel: {
    fontSize: 10,
    fontWeight: '700',
    color: '#94A3B8',
    lineHeight: 12,
    textAlign: 'center',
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