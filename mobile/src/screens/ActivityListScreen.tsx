import React, { useCallback, useState } from 'react';
import { FlatList, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { TodayStackParamList } from '../navigation/types';
import { Radii, Spacing, createShadows, useTheme } from '../theme';
import { Activity } from '../types/api';
import { getActivities } from '../api/activities';
import { formatActivityDate, formatActivityTime } from '../utils/activityFormat';
import LoadingState from '../components/LoadingState';
import ErrorState from '../components/ErrorState';
import EmptyState from '../components/EmptyState';

type Props = NativeStackScreenProps<TodayStackParamList, 'ActivityList'>;

const EMPTY_MESSAGE = 'No hay actividades por el momento';
const LOAD_ERROR_MESSAGE = 'No se pudo cargar las actividades. Verifica tu conexión.';
const UNREAD_LABEL = 'No leída';
const EMPTY_ICON = 'bell' as const;
const UNREAD_DOT_SIZE = 10;

export default function ActivityListScreen({ navigation }: Props) {
  const { colors, isDark } = useTheme();
  const shadows = createShadows(isDark);

  const [activities, setActivities] = useState<Activity[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const loadActivities = useCallback(async () => {
    setErrorMessage(null);
    try {
      setActivities(await getActivities());
    } catch {
      setErrorMessage(LOAD_ERROR_MESSAGE);
    } finally {
      setIsLoading(false);
    }
  }, []);

  const retryLoading = useCallback(() => {
    setIsLoading(true);
    loadActivities();
  }, [loadActivities]);

  useFocusEffect(
    useCallback(() => {
      loadActivities();
    }, [loadActivities])
  );

  if (isLoading) return <LoadingState />;
  if (errorMessage) return <ErrorState message={errorMessage} onRetry={retryLoading} />;
  if (activities.length === 0) return <EmptyState icon={EMPTY_ICON} message={EMPTY_MESSAGE} />;

  return (
    <FlatList
      style={[styles.root, { backgroundColor: colors.background }]}
      data={activities}
      keyExtractor={(activity) => String(activity.id)}
      contentContainerStyle={styles.list}
      showsVerticalScrollIndicator={false}
      renderItem={({ item: activity }) => (
        <TouchableOpacity
          style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }, shadows.sm]}
          onPress={() => navigation.navigate('ActivityDetail', { activityId: activity.id })}
          activeOpacity={0.8}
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
                accessibilityLabel={UNREAD_LABEL}
                style={[styles.unreadDot, { backgroundColor: colors.error }]}
              />
            )}
          </View>
          <Text style={[styles.schedule, { color: colors.textMuted }]}>
            {formatActivityDate(activity.scheduled_at)} · {formatActivityTime(activity.scheduled_at)}
          </Text>
        </TouchableOpacity>
      )}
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
});
