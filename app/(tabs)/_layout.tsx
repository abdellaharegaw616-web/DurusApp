import React from 'react';
import { Tabs } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Platform, View, StyleSheet } from 'react-native';

import { Palette } from '@/constants/Colors';
import { useColorScheme } from '@/components/useColorScheme';
import { useLanguage } from '@/i18n/LanguageContext';
import { MiniPlayer } from '@/components/MiniPlayer';

export default function TabLayout() {
  const colorScheme = useColorScheme();
  const { t } = useLanguage();
  const isDark = colorScheme === 'dark';

  return (
    <View style={styles.container}>
      <Tabs
        screenOptions={{
          tabBarActiveTintColor: isDark ? Palette.gold : Palette.forestGreen,
          tabBarInactiveTintColor: isDark ? '#64748B' : '#9CA3AF',
          tabBarStyle: {
            backgroundColor: isDark ? '#1E293B' : Palette.white,
            borderTopColor: isDark ? '#334155' : '#E5E7EB',
            height: Platform.OS === 'ios' ? 88 : 64,
            paddingBottom: Platform.OS === 'ios' ? 28 : 10,
            paddingTop: 8,
          },
          tabBarLabelStyle: {
            fontSize: 12,
            fontWeight: '600',
          },
          headerShown: false,
        }}
      >
        <Tabs.Screen
          name="index"
          options={{
            title: t('tabHome'),
            tabBarIcon: ({ color, focused }) => (
              <Ionicons
                name={focused ? 'home' : 'home-outline'}
                size={22}
                color={typeof color === 'string' ? color : Palette.forestGreen}
              />
            ),
          }}
        />
        <Tabs.Screen
          name="browse"
          options={{
            title: t('tabLibrary'),
            tabBarIcon: ({ color, focused }) => (
              <Ionicons
                name={focused ? 'library' : 'library-outline'}
                size={22}
                color={typeof color === 'string' ? color : Palette.forestGreen}
              />
            ),
          }}
        />
        <Tabs.Screen
          name="downloads"
          options={{
            title: t('tabDownloads'),
            tabBarIcon: ({ color, focused }) => (
              <Ionicons
                name={focused ? 'arrow-down-circle' : 'arrow-down-circle-outline'}
                size={22}
                color={typeof color === 'string' ? color : Palette.forestGreen}
              />
            ),
          }}
        />
        <Tabs.Screen
          name="fatwa"
          options={{
            title: t('tabFatwa'),
            tabBarIcon: ({ color, focused }) => (
              <Ionicons
                name={focused ? 'help-circle' : 'help-circle-outline'}
                size={22}
                color={typeof color === 'string' ? color : Palette.forestGreen}
              />
            ),
          }}
        />
        <Tabs.Screen
          name="settings"
          options={{
            title: t('tabMore'),
            tabBarIcon: ({ color, focused }) => (
              <Ionicons
                name={focused ? 'ellipsis-horizontal-circle' : 'ellipsis-horizontal-circle-outline'}
                size={22}
                color={typeof color === 'string' ? color : Palette.forestGreen}
              />
            ),
          }}
        />
        {/* Keep Saved/Bookmarks Offline Hub reachable directly without adding a 6th tab */}
        <Tabs.Screen
          name="library"
          options={{
            href: null,
          }}
        />
      </Tabs>
      <MiniPlayer />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
});
