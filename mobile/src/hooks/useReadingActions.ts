import { useCallback } from 'react';
import { Alert } from 'react-native';
import { ChapterWithProgress, BibleSource } from '../types/chapter';
import { openChapter, openAllChapters } from '../services/deepLink';
import { showToast } from '../components/ui/feedback';

interface UseReadingActionsParams {
  bibleSource: BibleSource;
  isGuest: boolean;
  toggleChapter: (chapterId: number) => void;
  exitGuestMode: () => void;
}

/**
 * Shared chapter actions (open reading, watch video, toggle read progress) used
 * by both the Today screen and the day-detail screen so past/future days behave
 * exactly like the current day.
 */
export function useReadingActions({
  bibleSource,
  isGuest,
  toggleChapter,
  exitGuestMode,
}: UseReadingActionsParams) {
  const handleRead = useCallback(
    async (chapter: ChapterWithProgress) => {
      try {
        await openChapter(
          chapter.book,
          chapter.chapter_number,
          bibleSource,
          chapter.verse_start,
          chapter.verse_end
        );
        if (!chapter.is_read && !isGuest) toggleChapter(chapter.id);
      } catch {
        showToast('No se pudo abrir el capítulo. Inténtalo de nuevo.', { icon: 'alert-circle' });
      }
    },
    [bibleSource, toggleChapter, isGuest]
  );

  // Opens every chapter of the day on one BibleGateway page (YouVersion can only
  // open one chapter at a time) and marks them read, like a single "Leer" does.
  const handleReadAll = useCallback(
    async (chapters: ChapterWithProgress[]) => {
      try {
        await openAllChapters(
          chapters.map((c) => ({
            book: c.book,
            chapter: c.chapter_number,
            verseStart: c.verse_start,
            verseEnd: c.verse_end,
          }))
        );
        if (!isGuest) {
          chapters.filter((c) => !c.is_read).forEach((c) => toggleChapter(c.id));
        }
      } catch {
        showToast('No se pudieron abrir los capítulos. Inténtalo de nuevo.', { icon: 'alert-circle' });
      }
    },
    [toggleChapter, isGuest]
  );

  // The video now plays in the in-app player; mark the chapter read once it ends.
  const handleWatched = useCallback(
    (chapter: ChapterWithProgress) => {
      if (!chapter.is_read && !isGuest) toggleChapter(chapter.id);
    },
    [toggleChapter, isGuest]
  );

  const handleToggle = useCallback(
    (chapterId: number) => {
      if (isGuest) {
        Alert.alert('Inicia sesión', 'Registra tu progreso de lectura creando una cuenta.', [
          { text: 'Ahora no', style: 'cancel' },
          { text: 'Iniciar sesión', onPress: exitGuestMode },
        ]);
        return;
      }
      toggleChapter(chapterId);
    },
    [isGuest, exitGuestMode, toggleChapter]
  );

  return { handleRead, handleReadAll, handleWatched, handleToggle };
}

export default useReadingActions;
