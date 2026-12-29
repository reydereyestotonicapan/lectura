import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { View, Text, SectionList, TouchableOpacity, Pressable, StyleSheet, ActivityIndicator } from 'react-native';
import { useTheme, Radii, Spacing, createShadows } from '../theme';
import Icon from '../components/ui/Icon';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useFocusEffect } from '@react-navigation/native';
import { TodayStackParamList } from '../navigation/types';
import { getReadingMonths, getReadingsForMonth, ReadingMonth, ReadingsScope } from '../api/readings';
import { Day } from '../types/api';
import ErrorState from '../components/ErrorState';
import EmptyState from '../components/EmptyState';
import AnimatedFade from '../components/ui/AnimatedFade';
import { monthSummary, monthTitle } from '../utils/readingsSections';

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

interface MonthSectionData {
  key: string;
  month: ReadingMonth;
  data: Day[];
}

export default function ReadingsScreen({ navigation }: Props) {
  const { colors } = useTheme();
  const [scope, setScope] = useState<ReadingsScope>('past');
  const [months, setMonths] = useState<ReadingMonth[]>([]);
  const [expanded, setExpanded] = useState<Set<string>>(new Set());
  const [daysByMonth, setDaysByMonth] = useState<Record<string, Day[]>>({});
  const [loadingMonths, setLoadingMonths] = useState<Set<string>>(new Set());
  const [failedMonths, setFailedMonths] = useState<Set<string>>(new Set());
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Refs so the focus refresh always sees the latest values without re-running
  // the effect (and refetching) whenever they change.
  const scopeRef = useRef(scope);
  scopeRef.current = scope;
  const expandedRef = useRef(expanded);
  expandedRef.current = expanded;
  // False until the months of the current scope have loaded; the focus refresh
  // waits for it so opening the screen does not fetch everything twice.
  const hasLoadedRef = useRef(false);

  const setIn = (setter: React.Dispatch<React.SetStateAction<Set<string>>>, key: string, on: boolean) =>
    setter((prev) => {
      const next = new Set(prev);
      if (on) next.add(key);
      else next.delete(key);
      return next;
    });

  const loadMonthDays = useCallback(async (month: string, requestScope: ReadingsScope) => {
    setIn(setLoadingMonths, month, true);
    setIn(setFailedMonths, month, false);
    try {
      const days = await getReadingsForMonth(month, requestScope);
      if (scopeRef.current !== requestScope) return;
      setDaysByMonth((prev) => ({ ...prev, [month]: days }));
    } catch {
      if (scopeRef.current === requestScope) setIn(setFailedMonths, month, true);
    } finally {
      setIn(setLoadingMonths, month, false);
    }
  }, []);

  const init = useCallback(async () => {
    const requestScope = scope;
    hasLoadedRef.current = false;
    setIsLoading(true);
    setError(null);
    setMonths([]);
    setDaysByMonth({});
    setFailedMonths(new Set());
    try {
      const loaded = await getReadingMonths(requestScope);
      if (scopeRef.current !== requestScope) return;
      setMonths(loaded);
      // The first month opens on its own: the current month for past readings
      // (newest first) and the next month with readings for upcoming ones.
      const first = loaded[0]?.month;
      setExpanded(first ? new Set([first]) : new Set());
      hasLoadedRef.current = true;
      if (first) loadMonthDays(first, requestScope);
    } catch {
      if (scopeRef.current === requestScope) setError('No se pudieron cargar las lecturas.');
    } finally {
      if (scopeRef.current === requestScope) setIsLoading(false);
    }
  }, [scope, loadMonthDays]);

  // Runs on mount and whenever the scope (Anteriores / Próximas) changes.
  useEffect(() => { init(); }, [init]);

  // Coming back from a day, or pulling down: refresh the month summaries and
  // the days of every open month, keeping which months are open. A failed
  // refresh leaves the list as it was.
  const refresh = useCallback(async () => {
    if (!hasLoadedRef.current) return;
    const requestScope = scopeRef.current;
    const open = Array.from(expandedRef.current);
    try {
      const [loaded, ...openDays] = await Promise.all([
        getReadingMonths(requestScope),
        ...open.map((month) => getReadingsForMonth(month, requestScope)),
      ]);
      if (scopeRef.current !== requestScope) return;
      setMonths(loaded as ReadingMonth[]);
      setDaysByMonth((prev) => {
        const next = { ...prev };
        open.forEach((month, i) => { next[month] = openDays[i] as Day[]; });
        return next;
      });
    } catch {
      // Keep what is already on screen.
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      refresh();
    }, [refresh])
  );

  const pullToRefresh = async () => {
    setIsRefreshing(true);
    await refresh();
    setIsRefreshing(false);
  };

  const toggleMonth = (month: string) => {
    const opening = !expanded.has(month);
    setIn(setExpanded, month, opening);
    if (opening && !daysByMonth[month] && !loadingMonths.has(month)) {
      loadMonthDays(month, scope);
    }
  };

  const upcoming = scope === 'upcoming';
  const sections = useMemo<MonthSectionData[]>(
    () =>
      months.map((month) => ({
        key: month.month,
        month,
        data: expanded.has(month.month) ? daysByMonth[month.month] ?? [] : [],
      })),
    [months, expanded, daysByMonth]
  );

  const segments: { value: ReadingsScope; label: string }[] = [
    { value: 'past', label: 'Anteriores' },
    { value: 'upcoming', label: 'Próximas' },
  ];

  const renderMonthHeader = (section: MonthSectionData) => {
    const { month } = section;
    const isOpen = expanded.has(month.month);
    const title = monthTitle(month.month);
    const summary = monthSummary(month.days_count, month.completed_count, upcoming);

    return (
      <Pressable
        onPress={() => toggleMonth(month.month)}
        accessibilityRole="button"
        accessibilityLabel={`${title}, ${summary}`}
        accessibilityState={{ expanded: isOpen }}
        style={({ pressed }) => [
          styles.monthHeader,
          { backgroundColor: colors.background },
          pressed && styles.monthHeaderPressed,
        ]}
      >
        <View style={styles.monthText}>
          <Text style={[styles.monthTitle, { color: colors.textPrimary }]}>{title}</Text>
          <Text style={[styles.monthSummary, { color: colors.textMuted }]}>{summary}</Text>
        </View>
        <Icon name={isOpen ? 'chevron-up' : 'chevron-down'} size={20} color={colors.textMuted} />
      </Pressable>
    );
  };

  const renderMonthFooter = (section: MonthSectionData) => {
    const month = section.month.month;
    if (!expanded.has(month)) return null;
    if (loadingMonths.has(month) && !daysByMonth[month]) {
      return <ActivityIndicator color={colors.gold} style={styles.monthLoading} />;
    }
    if (failedMonths.has(month) && !daysByMonth[month]) {
      return (
        <View style={styles.monthError}>
          <Text style={[styles.monthErrorText, { color: colors.textMuted }]}>
            No se pudieron cargar los días de este mes.
          </Text>
          <TouchableOpacity
            onPress={() => loadMonthDays(month, scope)}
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
    if (months.length === 0) {
      return upcoming ? (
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
        showsVerticalScrollIndicator={false}
        stickySectionHeadersEnabled
        refreshing={isRefreshing}
        onRefresh={pullToRefresh}
        ListHeaderComponent={
          <Text style={[styles.header, { color: colors.textMuted }]}>Toca un día para leer o responder</Text>
        }
        renderSectionHeader={({ section }) => renderMonthHeader(section)}
        renderSectionFooter={({ section }) => renderMonthFooter(section)}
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
  retryButton: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 16 },
  retryText: { fontSize: 15, fontWeight: '600' },
  monthHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 56,
    paddingVertical: 10,
  },
  monthHeaderPressed: { opacity: 0.7 },
  monthText: { flex: 1 },
  monthTitle: {
    fontSize: 17,
    fontWeight: '600',
  },
  monthSummary: {
    fontSize: 13,
    marginTop: 2,
  },
  monthLoading: { marginVertical: 16 },
  monthError: { alignItems: 'center', paddingVertical: 12 },
  monthErrorText: { fontSize: 15 },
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
