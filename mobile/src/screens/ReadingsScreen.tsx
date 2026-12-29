import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { View, Text, SectionList, TouchableOpacity, StyleSheet, ActivityIndicator } from 'react-native';
import { useTheme, Radii, Spacing, createShadows } from '../theme';
import Icon from '../components/ui/Icon';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useFocusEffect } from '@react-navigation/native';
import { TodayStackParamList } from '../navigation/types';
import { getReadings, ReadingsScope } from '../api/readings';
import { Day } from '../types/api';
import ErrorState from '../components/ErrorState';
import EmptyState from '../components/EmptyState';
import AnimatedFade from '../components/ui/AnimatedFade';
import { groupDaysByMonth, mergeDays } from '../utils/readingsSections';

type Props = NativeStackScreenProps<TodayStackParamList, 'ReadingsList'>;

const sentenceCase = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

function pendingLabel(pending: number): string {
  return pending === 1 ? '1 pregunta pendiente' : `${pending} preguntas pendientes`;
}

function DayCard({ day, onPress, index }: { day: Day; onPress: () => void; index: number }) {
  const { colors, isDark } = useTheme();
  const shadows = createShadows(isDark);
  const total = day.questions?.length ?? day.questions_count ?? 0;
  const answered = day.answered_count ?? 0;
  const pending = Math.max(0, total - answered);
  const completed = pending === 0 && answered > 0;
  const dateLabel = sentenceCase(
    new Date(day.date_assigned + 'T00:00:00').toLocaleDateString('es-ES', {
      weekday: 'long',
      day: 'numeric',
      month: 'short',
    })
  );
  // Screen readers get the badge in words: a bare "4" or a check says nothing.
  const status = completed ? 'preguntas completadas' : pending > 0 ? pendingLabel(pending) : null;
  const accessibilityLabel = [dateLabel, day.chapters, status].filter(Boolean).join(', ');

  return (
    <AnimatedFade delay={Math.min(index * 40, 200)}>
      <TouchableOpacity
        style={[
          styles.card,
          { backgroundColor: colors.surface, borderColor: colors.border },
          shadows.sm
        ]}
        onPress={onPress}
        activeOpacity={0.8}
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel}
      >
        <View style={styles.cardBody}>
          <Text style={[styles.chapters, { color: colors.textPrimary }]} numberOfLines={1}>{day.chapters}</Text>
          <Text style={[styles.date, { color: colors.textMuted }]}>{dateLabel}</Text>
        </View>

        {completed ? (
          <View style={[styles.badge, { backgroundColor: colors.successBg, borderColor: colors.successBorder }]}>
            <Icon name="check" size={14} color={colors.success} />
          </View>
        ) : pending > 0 ? (
          <View style={[styles.badge, { backgroundColor: colors.warningBg, borderColor: colors.warningBorder }]}>
            <Text style={[styles.pendingText, { color: colors.primary }]}>{pending}</Text>
          </View>
        ) : null}

        <Icon name="chevron-right" size={16} color={colors.textMuted} style={styles.arrow} />
      </TouchableOpacity>
    </AnimatedFade>
  );
}

export default function ReadingsScreen({ navigation }: Props) {
  const { colors } = useTheme();
  const [scope, setScope] = useState<ReadingsScope>('past');
  const [days, setDays] = useState<Day[]>([]);
  const [page, setPage] = useState(1);
  const [lastPage, setLastPage] = useState(1);
  const [isLoading, setIsLoading] = useState(true);
  const [isFetchingMore, setIsFetchingMore] = useState(false);
  const [loadMoreFailed, setLoadMoreFailed] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isRefreshing, setIsRefreshing] = useState(false);

  // Refs so the focus refresh and the end-of-list loader always see the latest
  // values without re-running effects (and refetching) whenever they change.
  const scopeRef = useRef(scope);
  scopeRef.current = scope;
  const pageRef = useRef(page);
  pageRef.current = page;
  const fetchingMoreRef = useRef(false);
  // False until the first page of the current scope has loaded; the focus
  // refresh waits for it so opening the screen does not fetch page 1 twice.
  const hasLoadedRef = useRef(false);

  const init = useCallback(async () => {
    const requestScope = scope;
    hasLoadedRef.current = false;
    setIsLoading(true);
    setError(null);
    setLoadMoreFailed(false);
    try {
      const data = await getReadings(1, requestScope);
      if (scopeRef.current !== requestScope) return;
      setDays(data.data);
      setLastPage(data.meta.last_page);
      setPage(1);
      hasLoadedRef.current = true;
    } catch {
      if (scopeRef.current === requestScope) setError('No se pudieron cargar las lecturas.');
    } finally {
      if (scopeRef.current === requestScope) setIsLoading(false);
    }
  }, [scope]);

  // Runs on mount and whenever the scope (Anteriores / Próximas) changes.
  useEffect(() => { init(); }, [init]);

  // Coming back from a day: refresh every page already on screen, so answered
  // counts update and the list keeps its length and scroll position. A failed
  // refresh leaves the list as it was.
  const refreshLoadedPages = useCallback(async () => {
    if (!hasLoadedRef.current) return;
    const requestScope = scopeRef.current;
    const pages = Array.from({ length: pageRef.current }, (_, i) => i + 1);
    try {
      const results = await Promise.all(pages.map((p) => getReadings(p, requestScope)));
      if (scopeRef.current !== requestScope) return;
      setDays(mergeDays(...results.map((r) => r.data)));
      setLastPage(results[0].meta.last_page);
    } catch {
      // Keep what is already on screen.
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      refreshLoadedPages();
    }, [refreshLoadedPages])
  );

  const pullToRefresh = async () => {
    setIsRefreshing(true);
    await refreshLoadedPages();
    setIsRefreshing(false);
  };

  const fetchNextPage = async () => {
    if (fetchingMoreRef.current) return;
    const requestScope = scopeRef.current;
    const nextPage = pageRef.current + 1;
    fetchingMoreRef.current = true;
    setIsFetchingMore(true);
    setLoadMoreFailed(false);
    try {
      const data = await getReadings(nextPage, requestScope);
      if (scopeRef.current !== requestScope) return;
      setDays((prev) => mergeDays(prev, data.data));
      setLastPage(data.meta.last_page);
      // Only advance once the page is on screen; a failed page is retried, not skipped.
      setPage(nextPage);
    } catch {
      if (scopeRef.current === requestScope) setLoadMoreFailed(true);
    } finally {
      fetchingMoreRef.current = false;
      setIsFetchingMore(false);
    }
  };

  const loadMore = () => {
    // After a failure, wait for the user to tap "Reintentar" instead of
    // retrying on every scroll event.
    if (loadMoreFailed || page >= lastPage) return;
    fetchNextPage();
  };

  const sections = useMemo(() => groupDaysByMonth(days), [days]);

  const segments: { value: ReadingsScope; label: string }[] = [
    { value: 'past', label: 'Anteriores' },
    { value: 'upcoming', label: 'Próximas' },
  ];

  const renderFooter = () => {
    if (isFetchingMore) return <ActivityIndicator color={colors.gold} style={styles.footer} />;
    if (loadMoreFailed) {
      return (
        <View style={styles.footerError}>
          <Text style={[styles.footerErrorText, { color: colors.textMuted }]}>
            No se pudieron cargar más lecturas.
          </Text>
          <TouchableOpacity
            onPress={fetchNextPage}
            accessibilityRole="button"
            style={styles.retryButton}
          >
            <Text style={[styles.retryText, { color: colors.primary }]}>Reintentar</Text>
          </TouchableOpacity>
        </View>
      );
    }
    return null;
  };

  const renderContent = () => {
    if (isLoading) {
      return (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={colors.gold} />
        </View>
      );
    }
    if (error) return <ErrorState message={error} onRetry={init} />;
    if (days.length === 0) {
      return scope === 'upcoming' ? (
        <EmptyState icon="check-circle" message="No hay próximas lecturas" detail="Ya estás al día con el plan" />
      ) : (
        <EmptyState icon="calendar" message="Sin lecturas disponibles" detail="Vuelve más tarde" />
      );
    }
    return (
      <SectionList
        sections={sections}
        keyExtractor={(d) => String(d.id)}
        contentContainerStyle={styles.list}
        onEndReached={loadMore}
        onEndReachedThreshold={0.3}
        showsVerticalScrollIndicator={false}
        stickySectionHeadersEnabled
        refreshing={isRefreshing}
        onRefresh={pullToRefresh}
        ListHeaderComponent={
          <Text style={[styles.header, { color: colors.textMuted }]}>Toca un día para leer o responder</Text>
        }
        renderSectionHeader={({ section }) => (
          <Text
            accessibilityRole="header"
            style={[styles.monthHeader, { color: colors.textPrimary, backgroundColor: colors.background }]}
          >
            {section.title}
          </Text>
        )}
        ListFooterComponent={renderFooter()}
        renderItem={({ item, index }) => (
          <DayCard
            day={item}
            index={index}
            onPress={() => navigation.navigate('ReadingDetail', { dayId: item.id })}
          />
        )}
      />
    );
  };

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      <View
        accessibilityRole="tablist"
        style={[styles.segment, { backgroundColor: colors.surface, borderColor: colors.border }]}
      >
        {segments.map(({ value, label }) => {
          const active = scope === value;
          return (
            <TouchableOpacity
              key={value}
              style={[styles.segmentBtn, active && { backgroundColor: colors.primary }]}
              onPress={() => setScope(value)}
              activeOpacity={0.85}
              accessibilityRole="tab"
              accessibilityState={{ selected: active }}
            >
              <Text style={[styles.segmentText, { color: active ? colors.textInverse : colors.textMuted }]}>{label}</Text>
            </TouchableOpacity>
          );
        })}
      </View>
      {renderContent()}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  list: { padding: Spacing.base, paddingBottom: 32 },

  // Anteriores / Próximas segmented control
  segment: {
    flexDirection: 'row',
    margin: Spacing.base,
    marginBottom: 4,
    padding: 4,
    borderRadius: Radii.lg,
    borderWidth: 1,
    gap: 4,
  },
  segmentBtn: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: Radii.md,
    alignItems: 'center',
  },
  segmentText: {
    fontSize: 15,
    fontWeight: '600',
  },
  footer: { marginVertical: 16 },
  footerError: { alignItems: 'center', paddingVertical: 16 },
  footerErrorText: { fontSize: 15 },
  retryButton: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 16 },
  retryText: { fontSize: 15, fontWeight: '600' },
  monthHeader: {
    fontSize: 15,
    fontWeight: '600',
    paddingTop: 12,
    paddingBottom: 8,
  },
  header: {
    fontSize: 13,
    fontWeight: '500',
    marginBottom: 12,
  },

  card: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: Radii.xl,
    marginBottom: 8,
    borderWidth: 1,
  },
  cardBody: {
    flex: 1,
    padding: 16,
  },
  chapters: {
    fontSize: 17,
    fontWeight: '600',
    marginBottom: 4,
  },
  date: {
    fontSize: 13,
  },
  badge: {
    width: 28,
    height: 28,
    borderRadius: 14,
    borderWidth: 1.5,
    justifyContent: 'center',
    alignItems: 'center',
  },
  pendingText: {
    fontSize: 12,
    fontWeight: '700',
  },
  arrow: {
    marginLeft: 12,
    marginRight: 16,
  },
});
