import { useMemo, useRef } from 'react';
import { Animated, PanResponder, Dimensions, GestureResponderHandlers } from 'react-native';

/** Horizontal distance (px) that changes the day when the finger lifts. */
const COMMIT_DISTANCE = 70;
/** A fast flick changes the day from a shorter distance. */
const FLICK_DISTANCE = 35;
const FLICK_VELOCITY = 0.5;
/** Movement before the gesture is read as horizontal at all. */
const START_DISTANCE = 18;
/** Gestures that start this close to a screen edge belong to the system (Android back). */
const EDGE_GUARD = 28;
/** How far the content slides out and back in when the day changes. */
const SLIDE = 48;

type Direction = 'prev' | 'next';

interface Options {
  canPrev: boolean;
  canNext: boolean;
  /** Moves to the adjacent day; resolves once the new day is showing (or failed). */
  onSwipe: (direction: Direction) => Promise<void> | void;
}

/**
 * Swipe left for the next day, right for the previous one. The content follows
 * the finger, then slides out and the new day slides in from the other side.
 * Only clearly horizontal gestures are taken, so vertical scrolling is untouched.
 */
export function useDaySwipe({ canPrev, canNext, onSwipe }: Options): {
  handlers: GestureResponderHandlers;
  style: { transform: { translateX: Animated.Value }[]; opacity: Animated.AnimatedInterpolation<number> };
} {
  const translateX = useRef(new Animated.Value(0)).current;
  const opacity = useMemo(
    () =>
      translateX.interpolate({
        inputRange: [-SLIDE * 2, 0, SLIDE * 2],
        outputRange: [0.35, 1, 0.35],
        extrapolate: 'clamp',
      }),
    [translateX]
  );

  // The responder is created once; read the latest props through a ref.
  const latest = useRef({ canPrev, canNext, onSwipe });
  latest.current = { canPrev, canNext, onSwipe };
  const busy = useRef(false);

  const handlers = useMemo(() => {
    const isHorizontal = (dx: number, dy: number) =>
      Math.abs(dx) > START_DISTANCE && Math.abs(dx) > Math.abs(dy) * 2;

    const startsAtEdge = (x0: number) => {
      const width = Dimensions.get('window').width;
      return x0 < EDGE_GUARD || x0 > width - EDGE_GUARD;
    };

    const springBack = () =>
      Animated.spring(translateX, { toValue: 0, useNativeDriver: true, bounciness: 4 }).start();

    const allowed = (dx: number) => (dx < 0 ? latest.current.canNext : latest.current.canPrev);

    return PanResponder.create({
      // gestureState.x0 is only filled in once the responder is granted, so the
      // start point comes from the touch's current position minus the distance moved.
      onMoveShouldSetPanResponderCapture: (e, g) =>
        !busy.current && isHorizontal(g.dx, g.dy) && !startsAtEdge(e.nativeEvent.pageX - g.dx),
      onPanResponderTerminationRequest: () => false,
      onPanResponderMove: (_e, g) => {
        // Resist when there is no day in that direction.
        translateX.setValue(allowed(g.dx) ? g.dx * 0.6 : g.dx * 0.15);
      },
      onPanResponderRelease: async (_e, g) => {
        const far = Math.abs(g.dx) > COMMIT_DISTANCE;
        const flick = Math.abs(g.dx) > FLICK_DISTANCE && Math.abs(g.vx) > FLICK_VELOCITY;
        if (!(far || flick) || !allowed(g.dx)) {
          springBack();
          return;
        }
        const direction: Direction = g.dx < 0 ? 'next' : 'prev';
        const sign = g.dx < 0 ? -1 : 1;
        busy.current = true;
        // Slide out and load the new day at the same time, but only slide the
        // new day in once both are done, so the two animations never overlap.
        const slideOut = new Promise<void>((resolve) =>
          Animated.timing(translateX, { toValue: sign * SLIDE * 2, duration: 140, useNativeDriver: true }).start(
            () => resolve()
          )
        );
        try {
          await Promise.all([slideOut, latest.current.onSwipe(direction)]);
        } finally {
          translateX.stopAnimation();
          // The new day enters from the opposite side.
          translateX.setValue(-sign * SLIDE * 2);
          Animated.timing(translateX, { toValue: 0, duration: 200, useNativeDriver: true }).start(() => {
            translateX.setValue(0);
            busy.current = false;
          });
        }
      },
      onPanResponderTerminate: springBack,
    }).panHandlers;
  }, [translateX]);

  return { handlers, style: { transform: [{ translateX }], opacity } };
}
