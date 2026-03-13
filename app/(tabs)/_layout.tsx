import { Ionicons } from '@expo/vector-icons';
import { Tabs } from 'expo-router';
import React from 'react';

import { HapticTab } from '@/components/haptic-tab';
import { Colors } from '@/constants/theme';
import { useColorScheme } from '@/hooks/use-color-scheme';

export default function TabLayout() {
  const colorScheme = useColorScheme();

  return (
    <Tabs
      screenOptions={{
        tabBarActiveTintColor: Colors[colorScheme ?? 'light'].tint,
        headerShown: false,
        tabBarButton: HapticTab,
        tabBarStyle: {
           backgroundColor: colorScheme === 'dark' ? '#0F172A' : '#FFF',
           borderTopWidth: 0,
           elevation: 0,
        }
      }}>
      <Tabs.Screen
        name="index"
        options={{
          title: 'Hesapla',
          tabBarIcon: ({ color }) => <Ionicons size={24} name="stats-chart" color={color} />,
        }}
      />
      <Tabs.Screen
        name="explore"
        options={{
          title: 'Kayıtlar',
          tabBarIcon: ({ color }) => <Ionicons size={24} name="bookmarks" color={color} />,
        }}
      />
    </Tabs>
  );
}
