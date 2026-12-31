import React, { useMemo, useState } from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { useTheme, Radii, Spacing } from '../theme';
import { Day } from '../types/api';
import { MonthlyProgress } from '../api/readings';
import { ChapterWithProgress } from '../types/chapter';
import ChapterListItem from './ChapterListItem';
import MonthlyProgressCard from './MonthlyProgressCard';
import SectionHeader from './ui/SectionHeader';
import AnimatedFade from './ui/AnimatedFade';
import Icon from './ui/Icon';
import ChapterPlayerModal, { PlayerQueueItem } from './ChapterPlayerModal';
import { getYoutubeVideoId } from '../utils/youtube';

function formatDate(dateStr: string) {
  const s = new Date(dateStr + 'T00:00:00').toLocaleDateString('es-ES', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  });
  // Sentence case: "Viernes, 25 de diciembre" (not "25 De Diciembre").
  return s.charAt(0).toUpperCase() + s.slice(1);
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
  /** Reload the chapter list after it failed to load. */
  onRetryChapters?: () => void;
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
  onRetryChapters,
}: Props) {
  const { colors } = useTheme();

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
        <View style={[styles.hero, { backgroundColor: colors.surface, borderBottomWidth: 1, borderBottomColor: colors.border }]}>
          {nav ? (
            <View style={styles.heroNavRow}>
              <TouchableOpacity
                style={styles.navBtn}
                onPress={nav.onPrev}
                disabled={!nav.canPrev}
                hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
                accessibilityLabel="Día anterior"
              >
                <Icon name="chevron-left" size={22} color={colors.textSecondary} style={!nav.canPrev ? styles.navDisabled : undefined} />
              </TouchableOpacity>

              <View style={styles.heroCenter}>
                <Text style={[styles.heroDate, styles.heroDateCentered, { color: colors.textPrimary }]}>{formatDate(day.date_assigned)}</Text>
                <View style={[styles.gilt, styles.giltCentered, { backgroundColor: colors.gold }]} />
                {!nav.isToday ? (
                  <TouchableOpacity style={[styles.todayPill, { borderColor: colors.borderMed }]} onPress={nav.onToday} accessibilityLabel="Volver a hoy">
                    <Text style={[styles.todayPillText, { color: colors.primary }]}>Volver a hoy</Text>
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
                <Icon name="chevron-right" size={22} color={colors.textSecondary} style={!nav.canNext ? styles.navDisabled : undefined} />
              </TouchableOpacity>
            </View>
          ) : (
            <>
              <Text style={[styles.heroDate, { color: colors.textPrimary }]}>{formatDate(day.date_assigned)}</Text>
              <View style={[styles.gilt, { backgroundColor: colors.gold }]} />
            </>
          )}
        </View>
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
                <Icon name="play" size={16} color={colors.textSecondary} />
                <Text style={[styles.allBtnText, { color: colors.textSecondary }]}>Reproducir todos</Text>
              </TouchableOpacity>
            ) : null}
            <TouchableOpacity
              style={[styles.allBtn, { backgroundColor: colors.primary, borderColor: colors.primary }]}
              onPress={() => onReadAll(chapters)}
              accessibilityLabel={`Leer todos los capítulos (${totalChapters})`}
            >
              <Icon name="book-open" size={16} color={colors.textInverse} />
              <Text style={[styles.allBtnText, { color: colors.textInverse }]}>Leer todos</Text>
            </TouchableOpacity>
          </View>
        ) : null}

        {isLoadingChapters ? (
          <Text style={[styles.loadingText, { color: colors.textMuted }]}>Cargando capítulos...</Text>
        ) : chapterError ? (
          <View style={styles.errorWrap}>
            <Text style={[styles.errorText, { color: colors.error }]}>{chapterError}</Text>
            {onRetryChapters ? (
              <TouchableOpacity
                style={[styles.retryBtn, { borderColor: colors.primary }]}
                onPress={onRetryChapters}
                accessibilityRole="button"
              >
                <Icon name="refresh-cw" size={16} color={colors.primary} />
                <Text style={[styles.retryText, { color: colors.primary }]}>Reintentar</Text>
              </TouchableOpacity>
            ) : null}
          </View>
        ) : (
          <View style={[styles.chapterCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            {chapters.map((chapter, i) => (
              <React.Fragment key={chapter.id}>
                {i > 0 ? <View style={[styles.chapterDivider, { backgroundColor: colors.border }]} /> : null}
                <ChapterListItem chapter={chapter} onToggle={onToggle} onRead={onRead} onWatch={handleWatch} />
              </React.Fragment>
            ))}
          </View>
        )}
      </AnimatedFade>

      {/* Quiz CTA. Each state has its own key: moving between days with the
          arrows swaps one for the other, and Android left the reused view blank. */}
      <AnimatedFade delay={240} style={styles.ctaWrap}>
        {alreadyAnswered ? (
          <TouchableOpacity
            key="results"
            style={[styles.completedCard, { backgroundColor: colors.successBg, borderColor: colors.successBorder }]}
            onPress={onViewResults}
            activeOpacity={0.8}
            accessibilityLabel="Ver resultados"
          >
            <Icon name="check-circle" size={22} color={colors.success} />
            <View style={styles.completedBody}>
              <Text style={[styles.completedTitle, { color: colors.success }]}>Preguntas completadas</Text>
              <Text style={[styles.completedSub, { color: colors.success }]}>Ver resultados</Text>
            </View>
            <Icon name="chevron-right" size={18} color={colors.success} />
          </TouchableOpacity>
        ) : totalQuestions > 0 ? (
          <TouchableOpacity
            key="quiz"
            style={[styles.quizCta]}
            onPress={onOpenQuiz}
            activeOpacity={0.88}
            accessibilityLabel={`Responder preguntas (${totalQuestions})`}
          >
            <View style={[styles.quizCtaGradient, { backgroundColor: colors.primary }]}>
              <Text style={[styles.quizCtaText, { color: colors.textInverse }]}>Responder preguntas</Text>
              <View style={styles.quizCtaRight}>
                <Text style={[styles.quizCtaCount, { color: colors.textInverse }]}>{totalQuestions} preguntas</Text>
                <Icon name="arrow-right" size={18} color={colors.textInverse} />
              </View>
            </View>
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
  chapterCard: {
    borderRadius: Radii.lg,
    borderWidth: 1,
    overflow: 'hidden',
  },
  // Starts under the chapter names, past the checkbox column.
  chapterDivider: {
    height: 1,
    marginLeft: 56,
  },
  // Hero date strip
  hero: {
    paddingHorizontal: Spacing.xl,
    paddingTop: 24,
    paddingBottom: 24,
  },
  heroDate: {
    fontSize: 22,
    fontWeight: '600',
  },

  // Signature: a short gilt rule, like the gold edge of a Bible page.
  gilt: {
    width: 24,
    height: 2,
    borderRadius: 1,
    marginTop: 8,
  },
  giltCentered: {
    alignSelf: 'center',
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
  navDisabled: {
    opacity: 0.28,
  },
  todayPill: {
    marginTop: 8,
    borderRadius: Radii.sm,
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderWidth: 1,
  },
  todayPillText: {
    fontSize: 13,
    fontWeight: '500',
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
    gap: 8,
    marginBottom: 12,
  },
  allBtn: {
    flex: 1,
    flexDirection: 'row',
    gap: 8,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    borderRadius: Radii.md,
    borderWidth: 1,
  },
  allBtnText: {
    fontSize: 15,
    fontWeight: '600',
  },
  loadingText: {
    fontSize: 15,
    textAlign: 'center',
    marginBottom: 16,
  },
  errorWrap: {
    alignItems: 'center',
    gap: 12,
    marginBottom: 16,
  },
  errorText: {
    fontSize: 15,
    textAlign: 'center',
  },
  retryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    minHeight: 44,
    paddingHorizontal: 20,
    borderRadius: Radii.full,
    borderWidth: 1,
  },
  retryText: {
    fontSize: 15,
    fontWeight: '600',
  },

  // CTA
  ctaWrap: {
    marginHorizontal: Spacing.base,
    marginTop: 24,
  },
  quizCta: {
    borderRadius: Radii.lg,
    overflow: 'hidden',
  },
  quizCtaGradient: {
    paddingVertical: 16,
    paddingHorizontal: 20,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  quizCtaText: {
    fontSize: 17,
    fontWeight: '600',
  },
  quizCtaCount: {
    fontSize: 13,
    opacity: 0.85,
  },
  quizCtaRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  completedCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderWidth: 1,
    borderRadius: Radii.lg,
    padding: 16,
  },
  completedBody: {
    flex: 1,
  },
  completedTitle: {
    fontSize: 15,
    fontWeight: '600',
  },
  completedSub: {
    fontSize: 13,
    marginTop: 4,
  },
});
