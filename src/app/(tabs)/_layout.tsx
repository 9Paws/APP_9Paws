import React from 'react';
import { useWindowDimensions, View, StyleSheet } from 'react-native';
import { Tabs } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { BottomTabBar } from '@/components/ui/BottomTabBar';

export default function TabsLayout() {
  const { t } = useTranslation();
  const { width } = useWindowDimensions();
  const isWide = width >= 640;
  const maxContentWidth = 500;

  return (
    <View style={styles.container}>
      <Tabs
        screenOptions={{
          headerShown: false,
          animation: 'shift',
          sceneStyle: {
            backgroundColor: '#FAF7F2',
            maxWidth: isWide ? maxContentWidth : undefined,
            width: '100%',
            alignSelf: 'center',
            paddingBottom: 96, // Space for floating tab bar + elevated FAB
          },
          tabBarStyle: {
            backgroundColor: 'transparent',
            height: 0,
          },
        }}
        tabBar={(props) => <BottomTabBar {...props} />}
      >
        <Tabs.Screen
          name="index"
          options={{
            title: t('tabs.overview'),
          }}
        />
        <Tabs.Screen
          name="history"
          options={{
            title: t('tabs.history'),
          }}
        />
        <Tabs.Screen
          name="add"
          options={{
            title: '',
          }}
        />
        <Tabs.Screen
          name="split"
          options={{
            title: t('tabs.split'),
          }}
        />
        <Tabs.Screen
          name="profile"
          options={{
            title: t('tabs.profile'),
          }}
        />
      </Tabs>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#FAF7F2',
  },
});
