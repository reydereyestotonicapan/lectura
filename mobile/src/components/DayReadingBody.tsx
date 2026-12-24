import React, { useMemo, useState } from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useTheme, Radii, Spacing, createShadows } from '../theme';
import { Day } from '../types/api';
import { MonthlyProgress } from '../api/readings';
import { ChapterWithProgress } from '../types/chapter';
import ChapterListItem from './ChapterListItem';
import MonthlyProgressCard from './MonthlyProgressCard';
import SectionHeader from './ui/SectionHeader';
import AnimatedFade from './ui/AnimatedFade';
import ChapterPlayerModal, { PlayerQueueItem } from './ChapterPlayerModal';
import { getYoutubeVideoId } from '../utils/youtube';

function formatDate(dateStr: string) {
  return new Date(dateStr + 'T00:00:00').toLocaleDateString('es-ES', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  });
}

export interface DayNav {
  onPrev: () => void;
  onNext: () => void;
  canPrev: boolean;
  canNext: boolean;
  onToday: () => void;
  isToday: boolean;
}

interface Props {
  day: Day;
  chapters: ChapterWithProgress[];
  isLoadingChapters: boolean;
  chapterError: string | null;
  /** This month's recognition progress (days answered + current category). */
  monthlyProgress?: MonthlyProgress | null;
  /** When provided, renders prev/next day arrows + a "Hoy" reset in the hero. */
  nav?: DayNav;
  /** When true the copy is phrased for the current day ("Capítulos de hoy"). */
  isToday?: boolean;
  onToggle: (chapterId: number) => void;
  onRead: (chapter: ChapterWithProgress) => void;
  /** Opens all the day's chapters together on one page. */
  onReadAll: (chapters: ChapterWithProgress[]) => void;
  /** Called when a chapter's video plays to the end in the in-app player. */
  onChapterWatched: (chapter: ChapterWithProgress) => void;
  onOpenQuiz: () => void;
  /** Navigate to the day's detailed results (responses list). */
  onViewResults?: () => void;
}

/**
 * The reading body shared by the Today screen and the day-detail screen: date
 * hero, reading-progress bar, chapter list (with Leer/▶/toggle), and the quiz
 * CTA. Rendered inside each screen's own scroll container.
 */
export default function DayReadingBody({
  day,
  chapters,
  isLoadingChapters,
  chapterError,
  monthlyProgress,
  nav,
  isToday = false,
  onToggle,
  onRead,
  onReadAll,
  onChapterWatched,
  onOpenQuiz,
  onViewResults,
}: Props) {
  const { colors, gradients, isDark } = useTheme();
  const shadows = createShadows(isDark);

  // In-app player: a queue of chapter videos (one chapter for ▶, all for "Reproducir todos").
  const [playerQueue, setPlayerQueue] = useState<PlayerQueueItem[] | null>(null);

  const playableQueue = useMemo<PlayerQueueItem[]>(
    () =>
      chapters.flatMap((chapter) => {
        const videoId = getYoutubeVideoId(chapter.youtube_link);
        return videoId ? [{ chapter, videoId }] : [];
      }),
    [chapters]
  );

  const handleWatch = (chapter: ChapterWithProgress) => {
    const item = playableQueue.find((q) => q.chapter.id === chapter.id);
    if (item) setPlayerQueue([item]);
  };

  // Look up the latest read state: the queue holds a snapshot from when it opened.
  const handleChapterFinished = (chapter: ChapterWithProgress) => {
    const latest = chapters.find((c) => c.id === chapter.id) ?? chapter;
    onChapterWatched(latest);
  };

  const totalChapters = chapters.length;
  const totalQuestions = day.questions?.length ?? day.questions_count ?? 0;
  const alreadyAnswered = (day.answered_count ?? 0) >= totalQuestions && totalQuestions > 0;

  return (
    <>
      {/* Date hero (with optional prev/next day navigation) */}
      <AnimatedFade delay={0}>
        <LinearGradient colors={gradients.hero} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.hero}>
          {nav ? (
            <View style={styles.heroNavRow}>
              <TouchableOpacity
                style={styles.navBtn}
                onPress={nav.onPrev}
                disabled={!nav.canPrev}
                hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
                accessibilityLabel="Día anterior"
              >
                <Text style={[styles.navChevron, !nav.canPrev && styles.navDisabled]}>‹</Text>
              </TouchableOpacity>

              <View style={styles.heroCenter}>
                <Text style={[styles.heroDate, styles.heroDateCentered]}>{formatDate(day.date_assigned)}</Text>
                {day.day_month ? <Text style={styles.heroLabel}>{day.day_month}</Text> : null}
                {!nav.isToday ? (
                  <TouchableOpacity style={styles.todayPill} onPress={nav.onToday} accessibilityLabel="Volver a hoy">
                    <Text style={styles.todayPillText}>Hoy</Text>
                  </TouchableOpacity>
                ) : null}
              </View>

              <TouchableOpacity
                style={styles.navBtn}
                onPress={nav.onNext}
                disabled={!nav.canNext}
                hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
                accessibilityLabel="Día siguiente"
              >
                <Text style={[styles.navChevron, !nav.canNext && styles.navDisabled]}>›</Text>
              </TouchableOpacity>
            </View>
          ) : (
            <>
              <Text style={styles.heroDate}>{formatDate(day.date_assigned)}</Text>
              {day.day_month ? <Text style={styles.heroLabel}>{day.day_month}</Text> : null}
            </>
          )}
        </LinearGradient>
      </AnimatedFade>

      {/* Monthly recognition progress (days answered this month + category) */}
      {monthlyProgress && (
        <AnimatedFade delay={80}>
          <MonthlyProgressCard progress={monthlyProgress} />
        </AnimatedFade>
      )}

      {/* Chapters */}
      <AnimatedFade delay={160} style={styles.chaptersWrap}>
        <SectionHeader
          title={isToday ? 'Capítulos de hoy' : 'Capítulos'}
          subtitle={
            chapterError
              ? 'Error al cargar'
              : isLoadingChapters
              ? 'Cargando...'
              : `${totalChapters} ${totalChapters === 1 ? 'capítulo' : 'capítulos'}`
          }
          style={styles.sectionHeader}
        />

        {!isLoadingChapters && !chapterError && totalChapters > 1 ? (
          <View style={styles.allActions}>
            {/* Reading is the primary action ("Leer todos", filled); playing is the
                quieter alternative. Order matches each chapter row: ▶ left, Leer right. */}
            {playableQueue.length > 1 ? (
              <TouchableOpacity
                style={[styles.allBtn, { backgroundColor: colors.surface, borderColor: colors.border }]}
                onPress={() => setPlayerQueue(playableQueue)}
                accessibilityLabel={`Reproducir todos los capítulos (${playableQueue.length})`}
              >
                <Text style={[styles.allBtnText, { color: colors.textSecondary }]}>▶  Reproducir todos</Text>
              </TouchableOpacity>
            ) : null}
            <TouchableOpacity
              style={[styles.allBtn, { backgroundColor: colors.primary, borderColor: colors.primary }]}
              onPress={() => onReadAll(chapters)}
              accessibilityLabel={`Leer todos los capítulos (${totalChapters})`}
            >
              <Text style={[styles.allBtnText, { color: colors.textInverse }]}>📖  Leer todos</Text>
            </TouchableOpacity>
          </View>
        ) : null}

        {isLoadingChapters ? (
          <Text style={[styles.loadingText, { color: colors.textMuted }]}>Cargando capítulos...</Text>
        ) : chapterError ? (
          <Text style={[styles.errorText, { color: colors.error }]}>{chapterError}</Text>
        ) : (
          chapters.map((chapter) => (
            <ChapterListItem
              key={chapter.id}
              chapter={chapter}
              onToggle={onToggle}
              onRead={onRead}
              onWatch={handleWatch}
            />
          ))
        )}
      </AnimatedFade>

      {/* Quiz CTA */}
      <AnimatedFade delay={240} style={styles.ctaWrap}>
        {alreadyAnswered ? (
          <TouchableOpacity
            style={[styles.completedCard, { backgroundColor: colors.successBg, borderColor: colors.successBorder }]}
            onPress={onViewResults}
            activeOpacity={0.8}
            accessibilityLabel="Ver resultados"
          >
            <Text style={styles.completedIcon}>🎉</Text>
            <View style={styles.completedBody}>
              <Text style={[styles.completedTitle, { color: colors.success }]}>¡Preguntas completadas!</Text>
              <Text style={[styles.completedSub, { color: colors.success }]}>Ver resultados  →</Text>
            </View>
          </TouchableOpacity>
        ) : totalQuestions > 0 ? (
          <TouchableOpacity style={[styles.quizCta, shadows.gold]} onPress={onOpenQuiz} activeOpacity={0.88}>
            <LinearGradient
              colors={gradients.gold}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
              style={styles.quizCtaGradient}
            >
              <Text style={styles.quizCtaText}>Responder preguntas</Text>
              <Text style={styles.quizCtaCount}>{totalQuestions} preguntas  →</Text>
            </LinearGradient>
          </TouchableOpacity>
        ) : null}
      </AnimatedFade>

      <ChapterPlayerModal
        visible={playerQueue !== null}
        queue={playerQueue ?? []}
        onClose={() => setPlayerQueue(null)}
        onChapterFinished={handleChapterFinished}
      />
    </>
  );
}

const styles = StyleSheet.create({
  // Hero date strip
  hero: {
    paddingHorizontal: Spacing.xl,
    paddingVertical: Spacing.lg,
    paddingTop: 28,
    paddingBottom: 28,
  },
  heroDate: {
    fontSize: 22,
    fontWeight: '800',
    color: '#FFFCF0',
    textTransform: 'capitalize',
    letterSpacing: -0.3,
  },
  heroLabel: {
    fontSize: 13,
    color: 'rgba(255,252,240,0.7)',
    marginTop: 4,
    fontWeight: '500',
    textTransform: 'uppercase',
    letterSpacing: 1,
  },

  // Prev/next day navigation inside the hero
  heroNavRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  heroCenter: {
    flex: 1,
    alignItems: 'center',
  },
  heroDateCentered: {
    textAlign: 'center',
  },
  navBtn: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  navChevron: {
    fontSize: 36,
    lineHeight: 38,
    fontWeight: '700',
    color: '#FFFCF0',
  },
  navDisabled: {
    opacity: 0.28,
  },
  todayPill: {
    marginTop: 10,
    backgroundColor: 'rgba(255,252,240,0.18)',
    borderRadius: 999,
    paddingHorizontal: 16,
    paddingVertical: 5,
    borderWidth: 1,
    borderColor: 'rgba(255,252,240,0.35)',
  },
  todayPillText: {
    color: '#FFFCF0',
    fontSize: 12,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },

  // Chapters section
  chaptersWrap: {
    marginHorizontal: Spacing.base,
    marginTop: 24,
  },
  sectionHeader: {
    marginBottom: 12,
  },
  allActions: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 14,
  },
  allBtn: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10,
    borderRadius: Radii.md,
    borderWidth: 1,
  },
  allBtnText: {
    fontSize: 14,
    fontWeight: '700',
  },
  loadingText: {
    fontSize: 14,
    textAlign: 'center',
    marginBottom: 16,
  },
  errorText: {
    fontSize: 14,
    textAlign: 'center',
    marginBottom: 16,
  },

  // CTA
  ctaWrap: {
    marginHorizontal: Spacing.base,
    marginTop: 24,
  },
  quizCta: {
    borderRadius: Radii.xl,
    overflow: 'hidden',
  },
  quizCtaGradient: {
    paddingVertical: 20,
    paddingHorizontal: 24,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  quizCtaText: {
    color: '#fff',
    fontSize: 17,
    fontWeight: '700',
    letterSpacing: -0.2,
  },
  quizCtaCount: {
    color: 'rgba(255,255,255,0.8)',
    fontSize: 13,
    fontWeight: '500',
  },
  completedCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    borderWidth: 1.5,
    borderRadius: Radii.xl,
    padding: 18,
  },
  completedIcon: {
    fontSize: 28,
  },
  completedBody: {
    flex: 1,
  },
  completedTitle: {
    fontSize: 15,
    fontWeight: '700',
  },
  completedSub: {
    fontSize: 13,
    opacity: 0.75,
    marginTop: 2,
  },
});
