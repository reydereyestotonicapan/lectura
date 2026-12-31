import React, { useCallback, useRef } from 'react';
import { Linking, StyleSheet, TouchableOpacity, View } from 'react-native';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { TodayStackParamList } from '../navigation/types';
import { useTheme } from '../theme';
import { useUnreadActivities } from '../hooks/useUnreadActivities';
import { shouldShowUnreadIndicator } from '../utils/activityFormat';
import { getVirtualPrayerStatus } from '../api/virtualPrayer';
import {
  PRAYER_LIVE_ACCESSIBILITY_LABEL,
  PRAYER_OPEN_ERROR_MESSAGE,
  VIRTUAL_PRAYER_LABEL,
} from '../constants/virtualPrayer';
import { useVirtualPrayerStatus } from '../hooks/useVirtualPrayerStatus';
import LiveIndicator from './LiveIndicator';
import Icon from './ui/Icon';
import { showSheet, showToast } from './ui/feedback';

const READINGS_LABEL = 'Lecturas';
const ACTIVITIES_LABEL = 'Actividades';
const UNREAD_INDICATOR_SIZE = 10;

async function openVirtualPrayer(): Promise<void> {
  try {
    const { is_open: isOpen, meet_url: meetUrl, message } = await getVirtualPrayerStatus();
    if (!isOpen) {
      // The schedule and invitation can be long: a sheet shows them in full.
      showSheet({ title: VIRTUAL_PRAYER_LABEL, message, icon: 'video' });
      return;
    }

    if (!meetUrl) {
      showToast(PRAYER_OPEN_ERROR_MESSAGE, { icon: 'alert-circle' });
      return;
    }
    // No canOpenURL check: on Android 11+ it returns false for links that a
    // verified app (Google Meet) handles, because that app is not visible to
    // us, even though openURL opens it fine. openURL rejects if nothing can.
    await Linking.openURL(meetUrl);
  } catch {
    showToast(PRAYER_OPEN_ERROR_MESSAGE, { icon: 'alert-circle' });
  }
}

type HeaderBarProps = {
  /**
   * Guests see virtual prayer and activities (public information) but not the
   * readings history or the unread marker, which both need an account.
   */
  isGuest?: boolean;
};

export default function HeaderBar({ isGuest = false }: HeaderBarProps) {
  const { colors } = useTheme();
  const navigation = useNavigation<NativeStackNavigationProp<TodayStackParamList>>();
  const { unreadCount, refresh: refreshUnread } = useUnreadActivities({ enabled: !isGuest });
  const { isOpen: isPrayerOpen, refresh: refreshPrayerStatus } = useVirtualPrayerStatus();
  const isCheckingPrayer = useRef(false);

  const handleVirtualPrayerPress = useCallback(async (): Promise<void> => {
    if (isCheckingPrayer.current) {
      return;
    }
    isCheckingPrayer.current = true;
    try {
      await openVirtualPrayer();
    } finally {
      isCheckingPrayer.current = false;
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      refreshUnread();
      refreshPrayerStatus();
    }, [refreshUnread, refreshPrayerStatus])
  );

  return (
    <View style={styles.container}>
      {!isGuest && (
        <TouchableOpacity
          accessibilityRole="button"
          accessibilityLabel={READINGS_LABEL}
          onPress={() => navigation.navigate('ReadingsList')}
          style={styles.button}
        >
          <Icon name="list" size={20} color={colors.textSecondary} />
        </TouchableOpacity>
      )}

      <TouchableOpacity
        accessibilityRole="button"
        accessibilityLabel={isPrayerOpen ? PRAYER_LIVE_ACCESSIBILITY_LABEL : VIRTUAL_PRAYER_LABEL}
        onPress={handleVirtualPrayerPress}
        style={styles.button}
      >
        <Icon name="video" size={20} color={isPrayerOpen ? colors.primary : colors.textSecondary} />
        {isPrayerOpen && <LiveIndicator />}
      </TouchableOpacity>

      <TouchableOpacity
        accessibilityRole="button"
        accessibilityLabel={ACTIVITIES_LABEL}
        onPress={() => navigation.navigate('ActivityList')}
        style={styles.button}
      >
        <Icon name="calendar" size={20} color={colors.textSecondary} />
        {shouldShowUnreadIndicator(unreadCount) && (
          <View
            testID="unread-indicator"
            style={[styles.indicator, { backgroundColor: colors.error, borderColor: colors.background }]}
          />
        )}
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  button: {
    paddingHorizontal: 8,
    paddingVertical: 8,
  },
  indicator: {
    position: 'absolute',
    top: 4,
    right: 4,
    width: UNREAD_INDICATOR_SIZE,
    height: UNREAD_INDICATOR_SIZE,
    borderRadius: UNREAD_INDICATOR_SIZE / 2,
    borderWidth: 1,
  },
});
