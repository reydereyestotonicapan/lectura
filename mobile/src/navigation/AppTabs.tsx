import React from 'react';
import { View, StyleSheet, Platform } from 'react-native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AppTabsParamList } from './types';
import TodayStack from './TodayStack';
import AccountStack from './AccountStack';
import KidsStack from './KidsStack';
import { useTheme } from '../theme';
import Icon, { IconName } from '../components/ui/Icon';

const Tab = createBottomTabNavigator<AppTabsParamList>();

interface TabIconProps {
  name: IconName;
  focused: boolean;
  colors: ReturnType<typeof useTheme>['colors'];
}

function TabIcon({ name, focused, colors }: TabIconProps) {
  return (
    <View style={tabStyles.item}>
      <Icon name={name} size={22} color={focused ? colors.primary : colors.textMuted} />
      <View style={[tabStyles.mark, { backgroundColor: focused ? colors.gold : 'transparent' }]} />
    </View>
  );
}

export default function AppTabs() {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();

  return (
    <Tab.Navigator
      screenOptions={{
        headerShown: false,
        tabBarShowLabel: false,
        tabBarHideOnKeyboard: true,
        tabBarStyle: {
          backgroundColor: colors.surface,
          borderTopWidth: 1,
          borderTopColor: colors.border,
          height: Platform.OS === 'android' ? 56 + insets.bottom : 56,
          paddingBottom: Platform.OS === 'android' ? insets.bottom : 0,
          paddingTop: 0,
        },
        tabBarItemStyle: {
          paddingVertical: 8,
        },
      }}
      safeAreaInsets={Platform.OS === 'android' ? { bottom: 0 } : undefined}
    >
      <Tab.Screen
        name="TodayTab"
        component={TodayStack}
        options={{
          tabBarAccessibilityLabel: 'Hoy',
          tabBarIcon: ({ focused }) => <TabIcon name="book-open" focused={focused} colors={colors} />,
        }}
      />
      <Tab.Screen
        name="KidsTab"
        component={KidsStack}
        options={{
          tabBarAccessibilityLabel: 'Niños',
          tabBarIcon: ({ focused }) => <TabIcon name="smile" focused={focused} colors={colors} />,
        }}
      />
      <Tab.Screen
        name="Account"
        component={AccountStack}
        options={{
          tabBarAccessibilityLabel: 'Cuenta',
          tabBarIcon: ({ focused }) => <TabIcon name="user" focused={focused} colors={colors} />,
        }}
      />
    </Tab.Navigator>
  );
}

const tabStyles = StyleSheet.create({
  item: {
    alignItems: 'center',
    justifyContent: 'center',
    width: 56,
    height: 40,
    gap: 4,
  },
  // Selected tab: a short gilt rule under the icon.
  mark: {
    width: 16,
    height: 2,
    borderRadius: 1,
  },
});
