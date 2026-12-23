import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Linking,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  useWindowDimensions,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import YoutubePlayer, { PLAYER_STATES } from 'react-native-youtube-iframe';
import { useKeepAwake } from 'expo-keep-awake';
import { useTheme, Radii, Spacing } from '../theme';
import { ChapterWithProgress } from '../types/chapter';

export interface PlayerQueueItem {
  chapter: ChapterWithProgress;
  videoId: string;
}

interface Props {
  visible: boolean;
  queue: PlayerQueueItem[];
  startIndex?: number;
  onClose: () => void;
  /** Called once each time a chapter's video plays through to the end. */
  onChapterFinished: (chapter: ChapterWithProgress) => void;
}

/**
 * In-app YouTube player. Plays a queue of chapter videos one after another
 * (a single ▶ tap is a queue of one). The app drives the queue itself: when a
 * video ends it reports the chapter as finished and loads the next one, and a
 * video that cannot be embedded is skipped. The screen is kept awake while the
 * player is open, because the embedded player stops when the phone locks.
 */
export default function ChapterPlayerModal({ visible, queue, startIndex = 0, onClose, onChapterFinished }: Props) {
  return (
    <Modal visible={visible} animationType="slide" presentationStyle="fullScreen" onRequestClose={onClose}>
      {visible && queue.length > 0 ? (
        <PlayerContent
          queue={queue}
          startIndex={startIndex}
          onClose={onClose}
          onChapterFinished={onChapterFinished}
        />
      ) : null}
    </Modal>
  );
}

function PlayerContent({
  queue,
  startIndex,
  onClose,
  onChapterFinished,
}: Omit<Props, 'visible'> & { startIndex: number }) {
  useKeepAwake();

  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const playerHeight = Math.round((width * 9) / 16);

  const [index, setIndex] = useState(Math.min(Math.max(startIndex, 0), queue.length - 1));
  const [playing, setPlaying] = useState(true);
  const [failed, setFailed] = useState<Set<number>>(new Set());
  const [finishedAll, setFinishedAll] = useState(false);

  // Keep the latest callback without re-binding player handlers on every render.
  const onFinishedRef = useRef(onChapterFinished);
  useEffect(() => {
    onFinishedRef.current = onChapterFinished;
  }, [onChapterFinished]);

  const current = queue[index];
  const isLast = index >= queue.length - 1;
  const isSingle = queue.length === 1;

  const goTo = useCallback(
    (next: number) => {
      if (next < 0 || next >= queue.length) return;
      setFinishedAll(false);
      setIndex(next);
      setPlaying(true);
    },
    [queue.length]
  );

  const handleStateChange = useCallback(
    (state: PLAYER_STATES) => {
      if (state === PLAYER_STATES.PLAYING) {
        setPlaying(true);
      } else if (state === PLAYER_STATES.PAUSED) {
        setPlaying(false);
      } else if (state === PLAYER_STATES.ENDED) {
        onFinishedRef.current(queue[index].chapter);
        if (index < queue.length - 1) {
          setIndex(index + 1);
          setPlaying(true);
        } else {
          setPlaying(false);
          setFinishedAll(true);
        }
      }
    },
    [index, queue]
  );

  const handleError = useCallback(() => {
    setFailed((prev) => new Set(prev).add(index));
    // Skip a video that cannot be played so the rest of the queue continues.
    if (index < queue.length - 1) {
      setIndex(index + 1);
      setPlaying(true);
    } else {
      setPlaying(false);
    }
  }, [index, queue.length]);

  const openInYoutube = useCallback(() => {
    setPlaying(false);
    Linking.openURL(`https://www.youtube.com/watch?v=${current.videoId}`);
  }, [current.videoId]);

  const currentFailed = failed.has(index);

  return (
    <View style={[styles.container, { backgroundColor: colors.background, paddingTop: insets.top }]}>
      {/* Header */}
      <View style={[styles.header, { borderBottomColor: colors.border }]}>
        <View style={styles.headerText}>
          <Text style={[styles.headerLabel, { color: colors.textMuted }]}>
            {isSingle ? 'Reproduciendo' : `Capítulo ${index + 1} de ${queue.length}`}
          </Text>
          <Text style={[styles.headerTitle, { color: colors.textPrimary }]} numberOfLines={1}>
            {current.chapter.display_name}
          </Text>
        </View>
        <TouchableOpacity
          onPress={onClose}
          style={[styles.closeBtn, { backgroundColor: colors.surface, borderColor: colors.border }]}
          accessibilityLabel="Cerrar reproductor"
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
        >
          <Text style={[styles.closeText, { color: colors.textPrimary }]}>✕</Text>
        </TouchableOpacity>
      </View>

      {/* Player */}
      <View style={{ height: playerHeight, backgroundColor: '#000' }}>
        {currentFailed ? (
          <View style={styles.errorBox}>
            <Text style={styles.errorText}>Este video no se puede reproducir dentro de la app.</Text>
            <TouchableOpacity onPress={openInYoutube} style={styles.errorBtn}>
              <Text style={styles.errorBtnText}>Abrir en YouTube</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <YoutubePlayer
            height={playerHeight}
            width={width}
            videoId={current.videoId}
            play={playing}
            onChangeState={handleStateChange}
            onError={handleError}
            forceAndroidAutoplay
            initialPlayerParams={{ rel: false, playerLang: 'es' }}
          />
        )}
      </View>

      {/* Transport controls */}
      <View style={styles.controls}>
        {!isSingle ? (
          <TouchableOpacity
            onPress={() => goTo(index - 1)}
            disabled={index === 0}
            style={[styles.ctrlBtn, { borderColor: colors.border }, index === 0 && styles.disabled]}
            accessibilityLabel="Capítulo anterior"
          >
            <Text style={[styles.ctrlText, { color: colors.textPrimary }]}>⏮</Text>
          </TouchableOpacity>
        ) : null}

        <TouchableOpacity
          onPress={() => (finishedAll ? goTo(0) : setPlaying((p) => !p))}
          disabled={currentFailed}
          style={[styles.playBtn, { backgroundColor: colors.gold }, currentFailed && styles.disabled]}
          accessibilityLabel={finishedAll ? 'Reproducir de nuevo' : playing ? 'Pausar' : 'Reproducir'}
        >
          <Text style={styles.playText}>{finishedAll ? '↺' : playing ? '❚❚' : '▶'}</Text>
        </TouchableOpacity>

        {!isSingle ? (
          <TouchableOpacity
            onPress={() => goTo(index + 1)}
            disabled={isLast}
            style={[styles.ctrlBtn, { borderColor: colors.border }, isLast && styles.disabled]}
            accessibilityLabel="Capítulo siguiente"
          >
            <Text style={[styles.ctrlText, { color: colors.textPrimary }]}>⏭</Text>
          </TouchableOpacity>
        ) : null}
      </View>

      {finishedAll ? (
        <Text style={[styles.doneText, { color: colors.success }]}>
          {isSingle ? 'Capítulo terminado ✓' : '¡Terminaste todos los capítulos! ✓'}
        </Text>
      ) : null}

      {/* Queue */}
      {!isSingle ? (
        <ScrollView
          style={styles.queue}
          contentContainerStyle={{ paddingBottom: insets.bottom + Spacing.lg }}
        >
          {queue.map((item, i) => {
            const active = i === index;
            return (
              <TouchableOpacity
                key={item.chapter.id}
                onPress={() => goTo(i)}
                style={[
                  styles.queueItem,
                  { backgroundColor: colors.surface, borderColor: colors.border },
                  active && { backgroundColor: colors.goldFaint, borderColor: colors.gold },
                ]}
                accessibilityLabel={`Reproducir ${item.chapter.display_name}`}
              >
                <Text style={[styles.queueIndex, { color: active ? colors.primary : colors.textMuted }]}>
                  {active && playing ? '▶' : i + 1}
                </Text>
                <Text
                  style={[styles.queueTitle, { color: active ? colors.primary : colors.textPrimary }]}
                  numberOfLines={1}
                >
                  {item.chapter.display_name}
                </Text>
                {failed.has(i) ? (
                  <Text style={[styles.queueBadge, { color: colors.error }]}>No disponible</Text>
                ) : null}
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      ) : (
        <View style={{ flex: 1 }} />
      )}

      <TouchableOpacity
        onPress={openInYoutube}
        style={[styles.youtubeLink, { marginBottom: insets.bottom + Spacing.base }]}
        accessibilityLabel="Abrir este video en YouTube"
      >
        <Text style={[styles.youtubeLinkText, { color: colors.textMuted }]}>Abrir este video en YouTube</Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: Spacing.base,
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  headerText: {
    flex: 1,
    marginRight: 12,
  },
  headerLabel: {
    fontSize: 12,
    fontWeight: '600',
    textTransform: 'uppercase',
    letterSpacing: 0.6,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '700',
    marginTop: 2,
  },
  closeBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  closeText: {
    fontSize: 16,
    fontWeight: '700',
  },
  errorBox: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: Spacing.lg,
  },
  errorText: {
    color: '#fff',
    fontSize: 14,
    textAlign: 'center',
    marginBottom: 12,
  },
  errorBtn: {
    backgroundColor: '#CC3333',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: Radii.md,
  },
  errorBtnText: {
    color: '#fff',
    fontWeight: '700',
  },
  controls: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 24,
    paddingVertical: 18,
  },
  ctrlBtn: {
    width: 48,
    height: 48,
    borderRadius: 24,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ctrlText: {
    fontSize: 18,
  },
  playBtn: {
    width: 64,
    height: 64,
    borderRadius: 32,
    alignItems: 'center',
    justifyContent: 'center',
  },
  playText: {
    color: '#fff',
    fontSize: 22,
    fontWeight: '800',
  },
  disabled: {
    opacity: 0.35,
  },
  doneText: {
    textAlign: 'center',
    fontSize: 14,
    fontWeight: '700',
    marginBottom: 8,
  },
  queue: {
    flex: 1,
    paddingHorizontal: Spacing.base,
  },
  queueItem: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: Radii.md,
    paddingVertical: 12,
    paddingHorizontal: 14,
    marginBottom: 8,
  },
  queueIndex: {
    width: 26,
    fontSize: 13,
    fontWeight: '700',
  },
  queueTitle: {
    flex: 1,
    fontSize: 15,
    fontWeight: '600',
  },
  queueBadge: {
    fontSize: 11,
    fontWeight: '700',
    marginLeft: 8,
  },
  youtubeLink: {
    alignItems: 'center',
    paddingTop: 8,
  },
  youtubeLinkText: {
    fontSize: 13,
    textDecorationLine: 'underline',
  },
});
