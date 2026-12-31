import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AppState,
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
import YoutubePlayer, { PLAYER_ERRORS, PLAYER_STATES, YoutubeIframeRef } from 'react-native-youtube-iframe';
import { useKeepAwake } from 'expo-keep-awake';
import { useTheme, Radii, Spacing, palette } from '../theme';
import Icon from './ui/Icon';
import { ChapterWithProgress } from '../types/chapter';
import { useConnectivity } from '../offline/useOfflineSync';

/**
 * Origin the local player page is served from. YouTube needs an https origin
 * (it is sent as the embed's origin/referrer); use the app's own domain.
 */
const PLAYER_BASE_URL = 'https://lectura.reydereyestotonicapan.org';

/**
 * On Android, react-native-webview delivers postMessage on `document`, but the
 * player page listens on `window` (a MessageEvent does not bubble from document
 * to window), so play/pause never reached the player. Forward them.
 */
const FORWARD_DOCUMENT_MESSAGES = `
  document.addEventListener('message', function (event) {
    window.dispatchEvent(new MessageEvent('message', { data: event.data }));
  });
  true;
`;

/**
 * Errors that mean the video itself can't be played here (blocked from
 * embedding, removed, bad id). Anything else (e.g. HTML5_error) is usually a
 * transient playback failure: the video is reloaded and resumed where it was.
 */
const PERMANENT_ERRORS: string[] = [
  PLAYER_ERRORS.EMBED_NOT_ALLOWED,
  PLAYER_ERRORS.VIDEO_NOT_FOUND,
  PLAYER_ERRORS.INVALID_PARAMETER,
];

/** Transient failures in a row, without progress, before giving up on a video. */
const MAX_RETRIES_WITHOUT_PROGRESS = 2;
/** Seconds the video must advance between failures to count as progress. */
const PROGRESS_SECONDS = 5;
/** How often the current position is saved while playing. */
const POSITION_POLL_MS = 2000;
// After returning to the app, how long to wait for the player's pause report.
const RESUME_CHECK_MS = 1000;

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
  // Bumped to remount the player (reloading the current video) on a retry.
  const [playerKey, setPlayerKey] = useState(0);

  const playerRef = useRef<YoutubeIframeRef | null>(null);
  // Last known position of the current video, saved while it plays.
  const positionRef = useRef(0);
  // Where a remounted player starts (resume point after a transient error).
  const resumeAtRef = useRef(0);
  // Transient failures of the current video: how many in a row without
  // progress, and the position of the last one.
  const retryRef = useRef({ count: 0, lastPosition: -1 });
  const [finishedAll, setFinishedAll] = useState(false);
  // Videos stream from YouTube, so they need a connection. Once a video has
  // started it keeps its buffer if the connection drops; before that, say
  // why nothing plays. The player loads by itself when the connection returns.
  const { isOffline } = useConnectivity();
  const [started, setStarted] = useState(false);

  // Keep the latest callback without re-binding player handlers on every render.
  const onFinishedRef = useRef(onChapterFinished);
  useEffect(() => {
    onFinishedRef.current = onChapterFinished;
  }, [onChapterFinished]);

  const current = queue[index];
  const isLast = index >= queue.length - 1;
  const isSingle = queue.length === 1;

  // Move to another chapter of the queue, starting it from the beginning.
  const moveTo = useCallback((next: number) => {
    positionRef.current = 0;
    resumeAtRef.current = 0;
    retryRef.current = { count: 0, lastPosition: -1 };
    setStarted(false);
    setIndex(next);
    setPlaying(true);
  }, []);

  // Leaving the app makes the system pause the video. When it was playing at
  // that moment, play it again on return; a video the user paused stays paused.
  const playingRef = useRef(playing);
  useEffect(() => {
    playingRef.current = playing;
  }, [playing]);
  const resumeOnReturnRef = useRef(false);
  const resumeTimerRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => {
    const subscription = AppState.addEventListener('change', (next) => {
      if (next === 'active') {
        if (!resumeOnReturnRef.current) return;
        resumeOnReturnRef.current = false;
        // The frozen web player may report the pause only after the app is
        // back, so check a moment later; a video that never stopped is left alone.
        resumeTimerRef.current = setTimeout(() => {
          if (!playingRef.current) setPlaying(true);
        }, RESUME_CHECK_MS);
      } else if (playingRef.current) {
        resumeOnReturnRef.current = true;
      }
    });
    return () => {
      subscription.remove();
      clearTimeout(resumeTimerRef.current);
    };
  }, []);

  // Save the position while playing, so a reload can resume from it.
  useEffect(() => {
    if (!playing) return;
    const timer = setInterval(() => {
      playerRef.current
        ?.getCurrentTime()
        .then((seconds) => {
          if (seconds > 0) positionRef.current = seconds;
        })
        .catch(() => {});
    }, POSITION_POLL_MS);
    return () => clearInterval(timer);
  }, [playing, index, playerKey]);

  const goTo = useCallback(
    (next: number) => {
      if (next < 0 || next >= queue.length) return;
      // Choosing a chapter by hand gives a failed video another chance.
      setFailed((prev) => {
        if (!prev.has(next)) return prev;
        const copy = new Set(prev);
        copy.delete(next);
        return copy;
      });
      setFinishedAll(false);
      moveTo(next);
    },
    [queue.length, moveTo]
  );

  const handleStateChange = useCallback(
    (state: PLAYER_STATES) => {
      if (state === PLAYER_STATES.PLAYING) {
        setPlaying(true);
        setStarted(true);
      } else if (state === PLAYER_STATES.PAUSED) {
        setPlaying(false);
      } else if (state === PLAYER_STATES.ENDED) {
        onFinishedRef.current(queue[index].chapter);
        if (index < queue.length - 1) {
          moveTo(index + 1);
        } else {
          setPlaying(false);
          setFinishedAll(true);
        }
      }
    },
    [index, queue, moveTo]
  );

  const handleError = useCallback(
    (error: string) => {
      if (!PERMANENT_ERRORS.includes(error)) {
        const position = positionRef.current;
        const retry = retryRef.current;
        // A failure after the video advanced is a new problem, not a repeat.
        const madeProgress = position >= retry.lastPosition + PROGRESS_SECONDS;
        const count = madeProgress ? 1 : retry.count + 1;

        if (count <= MAX_RETRIES_WITHOUT_PROGRESS) {
          // Transient playback error: reload the video and resume where it was.
          retryRef.current = { count, lastPosition: position };
          resumeAtRef.current = Math.max(0, Math.floor(position) - 1);
          setPlaying(true);
          setPlayerKey((k) => k + 1);
          return;
        }
      }

      setFailed((prev) => new Set(prev).add(index));
      // Skip a video that cannot be played so the rest of the queue continues.
      if (index < queue.length - 1) {
        moveTo(index + 1);
      } else {
        setPlaying(false);
      }
    },
    [index, queue.length, moveTo]
  );

  const openInYoutube = useCallback(() => {
    // Watching on YouTube instead: don't resume here on return.
    playingRef.current = false;
    setPlaying(false);
    Linking.openURL(`https://www.youtube.com/watch?v=${current.videoId}`);
  }, [current.videoId]);

  const currentFailed = failed.has(index);
  const waitingForConnection = isOffline && !started && !currentFailed;
  const showsPlaying = playing && !waitingForConnection;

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
          <Icon name="x" size={18} color={colors.textPrimary} />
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
        ) : waitingForConnection ? (
          <View style={styles.errorBox} accessibilityLiveRegion="polite">
            <Icon name="wifi-off" size={28} color="#fff" />
            <Text style={[styles.errorText, styles.offlineText]}>Sin conexión</Text>
            <Text style={styles.offlineDetail}>
              Los videos necesitan internet. Se reproducirá solo cuando vuelva la conexión.
            </Text>
          </View>
        ) : (
          <YoutubePlayer
            key={playerKey}
            ref={playerRef}
            height={playerHeight}
            width={width}
            videoId={current.videoId}
            play={playing}
            onChangeState={handleStateChange}
            onError={handleError}
            // No forceAndroidAutoplay: it fakes a 2019 desktop Chrome user agent,
            // and YouTube's desktop player then failed mid-video (~45 s) on Android.
            // Autoplay works without it now that play commands reach the page.
            // Use the player page bundled with the library. The default hosted page
            // (lonelycpp.github.io) is out of date with v2.4: it ignores the
            // play/pause commands, so videos never started on their own.
            useLocalHTML
            baseUrlOverride={PLAYER_BASE_URL}
            webViewProps={{ injectedJavaScriptBeforeContentLoaded: FORWARD_DOCUMENT_MESSAGES }}
            // The local page inserts playerLang into JS unquoted, so pass it pre-quoted.
            initialPlayerParams={{ rel: false, playerLang: JSON.stringify('es'), start: resumeAtRef.current }}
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
            <Icon name="skip-back" size={18} color={colors.textPrimary} />
          </TouchableOpacity>
        ) : null}

        <TouchableOpacity
          onPress={() => {
            // A tap right after returning wins over the automatic resume.
            clearTimeout(resumeTimerRef.current);
            if (finishedAll) goTo(0);
            else setPlaying((p) => !p);
          }}
          disabled={currentFailed || waitingForConnection}
          style={[
            styles.playBtn,
            { backgroundColor: colors.gold },
            (currentFailed || waitingForConnection) && styles.disabled,
          ]}
          accessibilityLabel={finishedAll ? 'Reproducir de nuevo' : showsPlaying ? 'Pausar' : 'Reproducir'}
        >
          <Icon name={finishedAll ? 'rotate-ccw' : showsPlaying ? 'pause' : 'play'} size={22} color={palette.cream900} />
        </TouchableOpacity>

        {!isSingle ? (
          <TouchableOpacity
            onPress={() => goTo(index + 1)}
            disabled={isLast}
            style={[styles.ctrlBtn, { borderColor: colors.border }, isLast && styles.disabled]}
            accessibilityLabel="Capítulo siguiente"
          >
            <Icon name="skip-forward" size={18} color={colors.textPrimary} />
          </TouchableOpacity>
        ) : null}
      </View>

      {finishedAll ? (
        <Text style={[styles.doneText, { color: colors.success }]}>
          {isSingle ? 'Capítulo terminado' : 'Terminaste todos los capítulos'}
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
                  {active && showsPlaying ? '▶' : i + 1}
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
    fontWeight: '500',
  },
  headerTitle: {
    fontSize: 17,
    fontWeight: '600',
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
    fontSize: 17,
    fontWeight: '600',
  },
  errorBox: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: Spacing.lg,
  },
  errorText: {
    color: '#fff',
    fontSize: 15,
    textAlign: 'center',
    marginBottom: 12,
  },
  offlineText: {
    fontWeight: '600',
    marginTop: 8,
    marginBottom: 4,
  },
  offlineDetail: {
    color: 'rgba(255,255,255,0.75)',
    fontSize: 13,
    textAlign: 'center',
  },
  errorBtn: {
    backgroundColor: '#CC3333',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: Radii.md,
  },
  errorBtnText: {
    color: '#fff',
    fontWeight: '600',
  },
  controls: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 24,
    paddingVertical: 16,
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
    fontSize: 17,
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
    fontWeight: '600',
  },
  disabled: {
    opacity: 0.35,
  },
  doneText: {
    textAlign: 'center',
    fontSize: 15,
    fontWeight: '600',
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
    paddingHorizontal: 16,
    marginBottom: 8,
  },
  queueIndex: {
    width: 26,
    fontSize: 13,
    fontWeight: '600',
  },
  queueTitle: {
    flex: 1,
    fontSize: 15,
    fontWeight: '500',
  },
  queueBadge: {
    fontSize: 12,
    fontWeight: '600',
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
