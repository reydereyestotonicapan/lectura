import React from 'react';
import { Platform, Text } from 'react-native';
import { BottomTabBar, createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AppTabsParamList } from './types';
import TodayStack from './TodayStack';
import AccountStack from './AccountStack';
import KidsStack from './KidsStack';
import { useTheme } from '../theme';
import { useAuth } from '../auth/AuthContext';
import Icon, { IconName } from '../components/ui/Icon';
import OfflineBanner from '../components/OfflineBanner';
import { useOfflineSync } from '../offline/useOfflineSync';

const Tab = createBottomTabNavigator<AppTabsParamList>();

interface TabIconProps {
  name: IconName;
  focused: boolean;
  colors: ReturnType<typeof useTheme>['colors'];
}

function TabIcon({ name, focused, colors }: TabIconProps) {
  return <Icon name={name} size={22} color={focused ? colors.primary : colors.textMuted} />;
}

// Height of the tab bar above the system inset: icon + label.
const TAB_BAR_HEIGHT = 60;
// Labels grow with the user's font size up to this factor; past it they would
// overflow the fixed-height bar onto the gesture area.
const TAB_LABEL_MAX_SCALE = 1.3;

function TabLabel({ text, color }: { text: string; color: string }) {
  return (
    <Text style={{ color, fontSize: 12, fontWeight: '600' }} maxFontSizeMultiplier={TAB_LABEL_MAX_SCALE}>
      {text}
    </Text>
  );
}

export default function AppTabs() {
  const { colors } = useTheme();
  const { isGuest } = useAuth();
  useOfflineSync(isGuest ? 'guest' : 'user');
  const insets = useSafeAreaInsets();

  return (
    <Tab.Navigator
      tabBar={(props) => (
        <>
          <OfflineBanner />
          <BottomTabBar {...props} />
        </>
      )}
      screenOptions={{
        headerShown: false,
        // Labels stay visible: an icon alone (a smile for Niños) is a guess for
        // first-time users, and both platforms show tab names.
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.textMuted,
        tabBarHideOnKeyboard: true,
        tabBarStyle: {
          backgroundColor: colors.surface,
          borderTopWidth: 1,
          borderTopColor: colors.border,
          paddingTop: 0,
          // Android-only keys. On iOS they must be left out, not set to
          // undefined: an explicit `height: undefined` overrides the height the
          // navigator computes and the bar collapses to its 1px border.
          ...(Platform.OS === 'android'
            ? { height: TAB_BAR_HEIGHT + insets.bottom, paddingBottom: insets.bottom }
            : null),
        },
        tabBarItemStyle: {
          paddingVertical: 6,
        },
      }}
      safeAreaInsets={Platform.OS === 'android' ? { bottom: 0 } : undefined}
    >
      <Tab.Screen
        name="TodayTab"
        component={TodayStack}
        options={{
          tabBarLabel: ({ color }) => <TabLabel text="Hoy" color={color} />,
          tabBarAccessibilityLabel: 'Hoy',
          tabBarIcon: ({ focused }) => <TabIcon name="book-open" focused={focused} colors={colors} />,
        }}
      />
      <Tab.Screen
        name="KidsTab"
        component={KidsStack}
        options={{
          tabBarLabel: ({ color }) => <TabLabel text="Niños" color={color} />,
          tabBarAccessibilityLabel: 'Niños',
          tabBarIcon: ({ focused }) => <TabIcon name="smile" focused={focused} colors={colors} />,
        }}
      />
      {/* Guests have no account to show; they sign in from the Hoy header. */}
      {!isGuest && (
        <Tab.Screen
          name="Account"
          component={AccountStack}
          options={{
            tabBarLabel: ({ color }) => <TabLabel text="Cuenta" color={color} />,
            tabBarAccessibilityLabel: 'Cuenta',
            tabBarIcon: ({ focused }) => <TabIcon name="user" focused={focused} colors={colors} />,
          }}
        />
      )}
    </Tab.Navigator>
  );
}
