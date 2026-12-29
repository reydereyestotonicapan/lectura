import React, { useCallback, useEffect, useState } from 'react';
import { View, Text, Image, ScrollView, StyleSheet, Pressable, Platform, Linking } from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { TodayStackParamList } from '../navigation/types';
import { useTheme, Radii, Spacing, createShadows } from '../theme';
import { getActivity, markActivityAsRead } from '../api/activities';
import { Activity } from '../types/api';
import { formatActivityDate, formatActivityTimeRange } from '../utils/activityFormat';
import {
  APPLE_CALENDAR_BUTTON_LABEL,
  CALENDAR_ERROR_MESSAGE,
  GOOGLE_CALENDAR_BUTTON_LABEL,
} from '../constants/calendarEvent';
import { addEventToAppleCalendar, openGoogleCalendar } from '../services/calendarActions';
import { buildCalendarEvent, CalendarEvent, shouldShowAppleCalendarButton } from '../utils/calendarEvent';
import { LINK_BUTTON_LABEL, LINK_ERROR_MESSAGE } from '../constants/activityLink';
import LoadingState from '../components/LoadingState';
import ErrorState from '../components/ErrorState';
import ImageViewerModal from '../components/ImageViewerModal';
import { useAuth } from '../auth/AuthContext';
import Icon, { IconName } from '../components/ui/Icon';
import { showToast } from '../components/ui/feedback';

type Props = NativeStackScreenProps<TodayStackParamList, 'ActivityDetail'>;

const HTTP_NOT_FOUND = 404;
const ACTIVITY_UNAVAILABLE_MESSAGE = 'La actividad ya no está disponible';
const ACTIVITY_LOAD_ERROR_MESSAGE = 'No se pudo cargar la actividad. Verifica tu conexión.';
const IMAGE_ASPECT_RATIO = 16 / 9;

interface ActivityAction {
  label: string;
  onPress: () => void;
}

export default function ActivityDetailScreen({ route }: Props) {
  const { activityId } = route.params;
  const { colors, isDark } = useTheme();
  const shadows = createShadows(isDark);
  const { isGuest } = useAuth();

  const [activity, setActivity] = useState<Activity | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isNotFound, setIsNotFound] = useState(false);
  const [isImageOpen, setIsImageOpen] = useState(false);

  const load = useCallback(async () => {
    setIsLoading(true);
    setErrorMessage(null);
    setIsNotFound(false);
    try {
      const loadedActivity = await getActivity(activityId);
      setActivity(loadedActivity);

      // Guests have no account to store read state on.
      if (!isGuest && !loadedActivity.is_read) {
        markActivityAsRead(activityId).catch(() => {
          // The activity stays unread on the server; the detail remains visible.
        });
      }
    } catch (error: any) {
      if (error.response?.status === HTTP_NOT_FOUND) {
        setIsNotFound(true);
        setErrorMessage(ACTIVITY_UNAVAILABLE_MESSAGE);
      } else {
        setErrorMessage(ACTIVITY_LOAD_ERROR_MESSAGE);
      }
    } finally {
      setIsLoading(false);
    }
  }, [activityId, isGuest]);

  useEffect(() => {
    load();
  }, [load]);

  const handleCalendarPress = async (action: (event: CalendarEvent) => Promise<void>): Promise<void> => {
    const calendarEvent = activity ? buildCalendarEvent(activity) : null;
    if (calendarEvent === null) {
      showToast(CALENDAR_ERROR_MESSAGE, { icon: 'alert-circle' });
      return;
    }

    try {
      await action(calendarEvent);
    } catch {
      showToast(CALENDAR_ERROR_MESSAGE, { icon: 'alert-circle' });
    }
  };

  const handleLinkPress = async (linkUrl: string): Promise<void> => {
    try {
      // No canOpenURL check: Android 11+ answers false for links a verified
      // app handles (Meet, YouTube...). openURL rejects if nothing can open it.
      await Linking.openURL(linkUrl);
    } catch {
      showToast(LINK_ERROR_MESSAGE, { icon: 'alert-circle' });
    }
  };

  if (isLoading) return <LoadingState />;
  if (errorMessage) {
    return <ErrorState message={errorMessage} onRetry={isNotFound ? undefined : load} />;
  }
  if (!activity) return null;

  // One primary action: the activity's own link when it has one, otherwise
  // the phone's own calendar (Apple on iOS, Google elsewhere). The rest follow
  // as secondary buttons.
  const linkUrl = activity.link_url;
  const linkAction: ActivityAction | null = linkUrl !== null
    ? { label: LINK_BUTTON_LABEL, onPress: () => handleLinkPress(linkUrl) }
    : null;
  const googleAction: ActivityAction = {
    label: GOOGLE_CALENDAR_BUTTON_LABEL,
    onPress: () => handleCalendarPress(openGoogleCalendar),
  };
  const appleAction: ActivityAction | null = shouldShowAppleCalendarButton(Platform.OS)
    ? { label: APPLE_CALENDAR_BUTTON_LABEL, onPress: () => handleCalendarPress(addEventToAppleCalendar) }
    : null;
  const actions = [linkAction, appleAction, googleAction].filter(
    (action): action is ActivityAction => action !== null
  );

  return (
    <ScrollView
      style={[styles.root, { backgroundColor: colors.background }]}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
    >
      <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }, shadows.sm]}>
        {activity.image_url && (
          <Pressable
            onPress={() => setIsImageOpen(true)}
            accessibilityRole="imagebutton"
            accessibilityLabel={`Ver imagen completa de ${activity.name}`}
          >
            <Image
              source={{ uri: activity.image_url }}
              style={[styles.image, { backgroundColor: colors.primaryLight }]}
              resizeMode="cover"
              accessible={false}
            />
            <View style={styles.expandBadge} pointerEvents="none">
              <Icon name="maximize-2" size={16} color="#FFFFFF" />
            </View>
          </Pressable>
        )}

        <View style={styles.body}>
          <Text style={[styles.title, { color: colors.textPrimary }]}>{activity.name}</Text>

          {activity.ministry && (
            <Text style={[styles.ministry, { color: colors.primary }]}>
              Invita: {activity.ministry.name}
            </Text>
          )}

          <DetailRow icon="map-pin" label="Lugar" value={activity.place} />
          <DetailRow icon="calendar" label="Fecha" value={formatActivityDate(activity.scheduled_at)} />
          <DetailRow
            icon="clock"
            label="Hora"
            value={formatActivityTimeRange(activity.scheduled_at, activity.ends_at)}
          />

          <View style={styles.actions}>
            {actions.map((action, i) => (
              <ActionButton key={action.label} label={action.label} onPress={action.onPress} primary={i === 0} />
            ))}
          </View>
        </View>
      </View>

      {activity.image_url && (
        <ImageViewerModal
          visible={isImageOpen}
          uri={activity.image_url}
          accessibilityLabel={activity.name}
          onClose={() => setIsImageOpen(false)}
        />
      )}
    </ScrollView>
  );
}

function DetailRow({ icon, label, value }: { icon: IconName; label: string; value: string }) {
  const { colors } = useTheme();

  return (
    <View style={styles.row}>
      <View style={styles.rowLabelWrap}>
        <Icon name={icon} size={16} color={colors.textMuted} />
        <Text style={[styles.rowLabel, { color: colors.textMuted }]}>{label}</Text>
      </View>
      <Text style={[styles.rowValue, { color: colors.textSecondary }]}>{value}</Text>
    </View>
  );
}

function ActionButton({ label, onPress, primary }: { label: string; onPress: () => void; primary: boolean }) {
  const { colors } = useTheme();

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={({ pressed }) => [
        styles.actionButton,
        primary
          ? { backgroundColor: colors.primary, borderColor: colors.primary }
          : { backgroundColor: colors.surface, borderColor: colors.border },
        pressed && styles.actionButtonPressed,
      ]}
    >
      <Text style={[styles.actionButtonText, { color: primary ? colors.textInverse : colors.primary }]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  content: { padding: Spacing.base, paddingBottom: 48 },
  card: {
    borderRadius: Radii.xl,
    borderWidth: 1,
    overflow: 'hidden',
  },
  image: {
    width: '100%',
    aspectRatio: IMAGE_ASPECT_RATIO,
  },
  expandBadge: {
    position: 'absolute',
    right: 12,
    bottom: 12,
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: 'rgba(0,0,0,0.45)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  body: { padding: Spacing.lg },
  title: {
    fontSize: 22,
    fontWeight: '600',
    marginBottom: 8,
  },
  ministry: {
    fontSize: 15,
    fontWeight: '500',
    marginBottom: 16,
  },
  row: { marginTop: 12 },
  actions: { marginTop: 12 },
  rowLabelWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  rowLabel: {
    fontSize: 12,
    fontWeight: '500',
    marginBottom: 4,
  },
  rowValue: {
    fontSize: 17,
    lineHeight: 24,
  },
  actionButton: {
    marginTop: 12,
    minHeight: 48,
    paddingVertical: 12,
    borderRadius: Radii.xl,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionButtonPressed: { opacity: 0.8 },
  actionButtonText: {
    fontSize: 15,
    fontWeight: '600',
  },
});
