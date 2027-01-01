import React, { useEffect, useState, useCallback, useLayoutEffect, useRef } from 'react';
import { View, Text, ScrollView, TouchableOpacity, StyleSheet, Image, RefreshControl, AppState, Animated } from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useFocusEffect } from '@react-navigation/native';
import { TodayStackParamList } from '../navigation/types';
import { useTheme } from '../theme';
import { getDayView, DayView } from '../api/readings';
import { Day } from '../types/api';
import LoadingState from '../components/LoadingState';
import ErrorState from '../components/ErrorState';
import EmptyState from '../components/EmptyState';
import DayReadingBody from '../components/DayReadingBody';
import MonthlyProgressCard from '../components/MonthlyProgressCard';
import HeaderBar from '../components/HeaderBar';
import { useChapterProgress } from '../hooks/useChapterProgress';
import { useUserSettings } from '../hooks/useUserSettings';
import { useAuth } from '../auth/AuthContext';
import { useReadingActions } from '../hooks/useReadingActions';
import { localDateString } from '../utils/date';
import { syncOffline } from '../offline/sync';
import { useMonthlyProgress } from '../hooks/useMonthlyProgress';
import { useDaySwipe } from '../hooks/useDaySwipe';

type Props = NativeStackScreenProps<TodayStackParamList, 'Today'>;

export default function TodayScreen({ navigation }: Props) {
  const { colors } = useTheme();
  const [day, setDay] = useState<Day | null>(null);
  const [prevDate, setPrevDate] = useState<string | null>(null);
  const [nextDate, setNextDate] = useState<string | null>(null);
  const [todayDate, setTodayDate] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notFound, setNotFound] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [navBusy, setNavBusy] = useState(false);

  const { chapters, isLoading: isLoadingChapters, error: chapterError, toggleChapter, refreshProgress } =
    useChapterProgress(day?.id ?? null);
  const { isGuest, exitGuestMode } = useAuth();
  const { settings, refreshSettings } = useUserSettings();
  const { monthlyProgress, refreshMonthlyProgress } = useMonthlyProgress();

  const { handleRead, handleReadAll, handleWatched, handleToggle } = useReadingActions({
    bibleSource: settings.bible_source,
    isGuest,
    toggleChapter,
    exitGuestMode,
  });

  const isViewingToday = day != null && todayDate != null && day.date_assigned === todayDate;

  useLayoutEffect(() => {
    navigation.setOptions({
      headerTitle: () => (
        <View style={headerStyles.titleWrap}>
          <Image
            source={require('../../assets/app-icon.png')}
            style={headerStyles.icon}
            resizeMode="contain"
          />
          <Text style={[headerStyles.title, { color: colors.textPrimary }]}>gRafé</Text>
        </View>
      ),
      headerRight: isGuest
        ? () => (
            <View style={headerStyles.guestRight}>
              <HeaderBar isGuest />
              <TouchableOpacity onPress={exitGuestMode} style={headerStyles.btn}>
                <Text style={[headerStyles.btnText, { color: colors.primary }]}>Iniciar sesión</Text>
              </TouchableOpacity>
            </View>
          )
        : () => <HeaderBar />,
    });
  }, [navigation, isGuest, exitGuestMode, colors]);

  const appStateRef = useRef(AppState.currentState);
  // The device's calendar date when the day was last loaded.
  const loadedOnRef = useRef(localDateString());

  const applyView = useCallback((view: DayView, isTodayLoad: boolean) => {
    setDay(view.day);
    setPrevDate(view.prevDate);
    setNextDate(view.nextDate);
    if (isTodayLoad) setTodayDate(view.day.date_assigned);
  }, []);

  // Initial full-screen load of today's reading.
  const load = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    setNotFound(false);
    try {
      applyView(await getDayView(), true);
      loadedOnRef.current = localDateString();
    } catch (err: any) {
      if (err.response?.status === 404) setNotFound(true);
      else setError('No se pudo cargar la lectura. Verifica tu conexión.');
    } finally {
      setIsLoading(false);
    }
  }, [applyView]);

  useEffect(() => {
    load();
  }, [load]);

  // Navigate to an adjacent day (or back to today) in place — no full-screen
  // spinner. Chapters refetch automatically as the day id changes.
  const goToDate = useCallback(
    async (date?: string) => {
      setNavBusy(true);
      try {
        applyView(await getDayView(date), !date);
        setError(null);
        setNotFound(false);
        loadedOnRef.current = localDateString();
        refreshMonthlyProgress();
      } catch {
        // Keep the current day on a transient failure.
      } finally {
        setNavBusy(false);
      }
    },
    [applyView, refreshMonthlyProgress]
  );

  // Silent refresh of the currently viewed day (pull-to-refresh, Quiz return, new day).
  // Reloads the same date so answered counts / progress stay current.
  const refreshCurrent = useCallback(
    async (silent = false) => {
      const date = isViewingToday ? undefined : day?.date_assigned;
      try {
        applyView(await getDayView(date), !date);
        setError(null);
        setNotFound(false);
        loadedOnRef.current = localDateString();
        await Promise.all([refreshProgress(), refreshSettings(), refreshMonthlyProgress()]);
      } catch (err: any) {
        if (err.response?.status === 404 && !date) setNotFound(true);
        else if (!silent) setError('No se pudo cargar la lectura. Verifica tu conexión.');
      }
    },
    [isViewingToday, day?.date_assigned, applyView, refreshProgress, refreshSettings, refreshMonthlyProgress]
  );

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    try {
      // Pulling down also sends anything queued offline and refreshes the kept days.
      await syncOffline({ force: true });
      await refreshCurrent(true);
    } finally {
      setRefreshing(false);
    }
  }, [refreshCurrent]);

  // The day only reloads when the user pulls down, with two exceptions:
  // coming back from the Quiz or results (so answered counts show) and a new
  // calendar day (so the screen doesn't keep showing yesterday's reading).
  // Settings are cheap and can change in Configuración, so they refresh on focus.
  const returningFromQuizRef = useRef(false);
  useFocusEffect(
    useCallback(() => {
      refreshSettings();
      if (returningFromQuizRef.current) {
        returningFromQuizRef.current = false;
        refreshCurrent(true);
      }
    }, [refreshSettings, refreshCurrent])
  );

  const refreshCurrentRef = useRef(refreshCurrent);
  useEffect(() => {
    refreshCurrentRef.current = refreshCurrent;
  }, [refreshCurrent]);
  useEffect(() => {
    const sub = AppState.addEventListener('change', (next) => {
      const prev = appStateRef.current;
      appStateRef.current = next;
      const resumed = (prev === 'background' || prev === 'inactive') && next === 'active';
      if (resumed && localDateString() !== loadedOnRef.current) {
        refreshCurrentRef.current(true);
      }
    });
    return () => sub.remove();
  }, []);

  // Swiping over the day moves to the previous/next day, like the arrows.
  const swipe = useDaySwipe({
    canPrev: !!prevDate && !navBusy,
    canNext: !!nextDate && !navBusy,
    onSwipe: (direction) => {
      const date = direction === 'next' ? nextDate : prevDate;
      return date ? goToDate(date) : undefined;
    },
  });

  if (isLoading) return <LoadingState />;
  if (error) return <ErrorState message={error} onRetry={load} />;
  if (notFound) return (
    <EmptyState
      icon="sunrise"
      message="Sin lectura para hoy"
      detail="Vuelve mañana para continuar tu plan de lectura"
    />
  );
  if (!day) return null;

  return (
    <ScrollView
      style={[styles.root, { backgroundColor: colors.background }]}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={onRefresh}
          tintColor={colors.primary}
          colors={[colors.primary]}
        />
      }
    >
      {/* The month's progress stays put while the day below changes. */}
      {monthlyProgress && <MonthlyProgressCard progress={monthlyProgress} />}
      <Animated.View style={swipe.style} {...swipe.handlers}>
        <DayReadingBody
          day={day}
          chapters={chapters}
          isLoadingChapters={isLoadingChapters}
          chapterError={chapterError}
          onRetryChapters={refreshProgress}
          heroDetached={!!monthlyProgress}
          isToday={isViewingToday}
          nav={{
            onPrev: () => prevDate && goToDate(prevDate),
            onNext: () => nextDate && goToDate(nextDate),
            canPrev: !!prevDate && !navBusy,
            canNext: !!nextDate && !navBusy,
            onToday: () => goToDate(undefined),
            isToday: isViewingToday,
          }}
          onToggle={handleToggle}
          onRead={handleRead}
          onReadAll={handleReadAll}
          onChapterWatched={handleWatched}
          onOpenQuiz={() => {
            returningFromQuizRef.current = true;
            navigation.navigate('Quiz', { dayId: day.id, date: day.date_assigned });
          }}
          onViewResults={() => {
            returningFromQuizRef.current = true;
            navigation.navigate('DayResults', { dayId: day.id, date: day.date_assigned });
          }}
        />
      </Animated.View>
    </ScrollView>
  );
}

const headerStyles = StyleSheet.create({
  titleWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  icon: {
    width: 28,
    height: 28,
    borderRadius: 8,
  },
  title: {
    fontSize: 22,
    fontWeight: '600',
  },
  guestRight: {
    flexDirection: 'row',
    alignItems: 'center',
    marginRight: 8,
  },
  btn: {
    paddingHorizontal: 4,
    paddingVertical: 4,
  },
  btnText: {
    fontWeight: '500',
    fontSize: 15,
  },
});

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  content: {
    paddingBottom: 48,
  },
});
