import React, { useCallback, useRef, useState } from 'react';
import { FlatList, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { TodayStackParamList } from '../navigation/types';
import { Radii, Spacing, createShadows, useTheme } from '../theme';
import { Activity } from '../types/api';
import { getActivities } from '../api/activities';
import { formatActivityDayLabel, formatActivityTime } from '../utils/activityFormat';
import LoadingState from '../components/LoadingState';
import ErrorState from '../components/ErrorState';
import EmptyState from '../components/EmptyState';

type Props = NativeStackScreenProps<TodayStackParamList, 'ActivityList'>;

const EMPTY_MESSAGE = 'No hay actividades por el momento';
const LOAD_ERROR_MESSAGE = 'No se pudieron cargar las actividades. Verifica tu conexión.';
const REFRESH_ERROR_MESSAGE = 'No se pudo actualizar. Desliza hacia abajo para reintentar.';
const UNREAD_LABEL = 'no leída';
const EMPTY_ICON = 'calendar' as const;
const UNREAD_DOT_SIZE = 10;

export default function ActivityListScreen({ navigation }: Props) {
  const { colors, isDark } = useTheme();
  const shadows = createShadows(isDark);

  const [activities, setActivities] = useState<Activity[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [refreshFailed, setRefreshFailed] = useState(false);
  // Once a list is on screen, a failed reload keeps it and shows a note
  // instead of replacing it with the error screen.
  const hasListRef = useRef(false);

  const loadActivities = useCallback(async () => {
    setErrorMessage(null);
    setRefreshFailed(false);
    try {
      setActivities(await getActivities());
      hasListRef.current = true;
    } catch {
      if (hasListRef.current) setRefreshFailed(true);
      else setErrorMessage(LOAD_ERROR_MESSAGE);
    } finally {
      setIsLoading(false);
    }
  }, []);

  const retryLoading = useCallback(() => {
    setIsLoading(true);
    loadActivities();
  }, [loadActivities]);

  const pullToRefresh = useCallback(async () => {
    setIsRefreshing(true);
    await loadActivities();
    setIsRefreshing(false);
  }, [loadActivities]);

  useFocusEffect(
    useCallback(() => {
      loadActivities();
    }, [loadActivities])
  );

  if (isLoading) return <LoadingState />;
  if (errorMessage) return <ErrorState message={errorMessage} onRetry={retryLoading} />;

  return (
    <FlatList
      style={[styles.root, { backgroundColor: colors.background }]}
      data={activities}
      keyExtractor={(activity) => String(activity.id)}
      contentContainerStyle={[styles.list, activities.length === 0 && styles.emptyList]}
      showsVerticalScrollIndicator={false}
      refreshing={isRefreshing}
      onRefresh={pullToRefresh}
      ListHeaderComponent={
        refreshFailed ? (
          <Text style={[styles.refreshError, { color: colors.textMuted }]}>{REFRESH_ERROR_MESSAGE}</Text>
        ) : null
      }
      ListEmptyComponent={<EmptyState icon={EMPTY_ICON} message={EMPTY_MESSAGE} />}
      renderItem={({ item: activity }) => {
        const dayLabel = formatActivityDayLabel(activity.scheduled_at);
        const time = formatActivityTime(activity.scheduled_at);
        const accessibilityLabel = [
          activity.name,
          `${dayLabel} ${time}`,
          activity.place,
          activity.is_read ? null : UNREAD_LABEL,
        ]
          .filter(Boolean)
          .join(', ');

        return (
          <TouchableOpacity
            style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }, shadows.sm]}
            onPress={() => navigation.navigate('ActivityDetail', { activityId: activity.id })}
            activeOpacity={0.8}
            accessibilityRole="button"
            accessibilityLabel={accessibilityLabel}
          >
            <View style={styles.cardHeader}>
              <Text
                style={[
                  styles.name,
                  { color: colors.textPrimary },
                  !activity.is_read && styles.unreadName,
                ]}
                numberOfLines={2}
              >
                {activity.name}
              </Text>
              {!activity.is_read && (
                <View
                  testID={`unread-activity-${activity.id}`}
                  style={[styles.unreadDot, { backgroundColor: colors.gold }]}
                />
              )}
            </View>
            <Text style={[styles.schedule, { color: colors.textSecondary }]}>
              {dayLabel} · {time}
            </Text>
            {activity.place ? (
              <Text style={[styles.place, { color: colors.textMuted }]} numberOfLines={1}>
                {activity.place}
              </Text>
            ) : null}
          </TouchableOpacity>
        );
      }}
    />
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  list: {
    paddingVertical: Spacing.base,
    paddingBottom: 32,
  },
  card: {
    marginHorizontal: Spacing.base,
    marginBottom: 12,
    borderRadius: Radii.xl,
    padding: 16,
    borderWidth: 1,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  name: {
    flex: 1,
    fontSize: 17,
    fontWeight: '500',
    lineHeight: 22,
  },
  unreadName: {
    fontWeight: '600',
  },
  unreadDot: {
    width: UNREAD_DOT_SIZE,
    height: UNREAD_DOT_SIZE,
    borderRadius: UNREAD_DOT_SIZE / 2,
    marginLeft: 12,
  },
  schedule: {
    fontSize: 15,
  },
  place: {
    fontSize: 15,
    marginTop: 2,
  },
  emptyList: {
    flexGrow: 1,
  },
  refreshError: {
    fontSize: 13,
    textAlign: 'center',
    marginHorizontal: Spacing.base,
    marginBottom: 12,
  },
});
