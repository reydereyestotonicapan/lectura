import React, { useEffect, useState } from 'react';
import { AccessibilityInfo, Animated, Easing, StyleSheet, View } from 'react-native';
import { useTheme } from '../theme';
import {
  LIVE_DOT_BORDER_WIDTH,
  LIVE_DOT_OFFSET,
  LIVE_DOT_SIZE,
  LIVE_DOT_TEST_ID,
  LIVE_INDICATOR_TEST_ID,
  LIVE_PULSE_DURATION_MS,
  LIVE_PULSE_MAX_SCALE,
  LIVE_PULSE_START_OPACITY,
  LIVE_PULSE_TEST_ID,
} from '../constants/virtualPrayer';

const PULSE_START = 0;
const PULSE_END = 1;

function useIsReduceMotionEnabled(): boolean {
  // Static until the preference is known, so a user who disabled motion never sees it start.
  const [isReduceMotionEnabled, setIsReduceMotionEnabled] = useState<boolean>(true);

  useEffect(() => {
    let isSubscribed = true;
    AccessibilityInfo.isReduceMotionEnabled()
      .then((enabled) => {
        if (isSubscribed) {
          setIsReduceMotionEnabled(enabled);
        }
      })
      .catch(() => {
        if (isSubscribed) {
          setIsReduceMotionEnabled(false);
        }
      });
    const subscription = AccessibilityInfo.addEventListener('reduceMotionChanged', setIsReduceMotionEnabled);

    return () => {
      isSubscribed = false;
      subscription.remove();
    };
  }, []);

  return isReduceMotionEnabled;
}

export default function LiveIndicator() {
  const { colors } = useTheme();
  const isReduceMotionEnabled = useIsReduceMotionEnabled();
  const [pulseProgress] = useState(() => new Animated.Value(PULSE_START));

  useEffect(() => {
    if (isReduceMotionEnabled) {
      return undefined;
    }

    const pulse = Animated.loop(
      Animated.timing(pulseProgress, {
        toValue: PULSE_END,
        duration: LIVE_PULSE_DURATION_MS,
        easing: Easing.out(Easing.ease),
        useNativeDriver: true,
      })
    );
    pulse.start();

    return () => {
      pulse.stop();
      pulseProgress.setValue(PULSE_START);
    };
  }, [isReduceMotionEnabled, pulseProgress]);

  const pulseStyle = {
    opacity: pulseProgress.interpolate({
      inputRange: [PULSE_START, PULSE_END],
      outputRange: [LIVE_PULSE_START_OPACITY, 0],
    }),
    transform: [
      {
        scale: pulseProgress.interpolate({
          inputRange: [PULSE_START, PULSE_END],
          outputRange: [1, LIVE_PULSE_MAX_SCALE],
        }),
      },
    ],
  };

  // A pulsing dot on the corner of the video icon, no text: an 8 pt "En vivo"
  // could not grow with the user's font size. The button's accessibility
  // label still says "en vivo ahora", and the icon turns gold while live.
  return (
    <View pointerEvents="none" testID={LIVE_INDICATOR_TEST_ID} style={styles.anchor}>
      {!isReduceMotionEnabled && (
        <Animated.View
          testID={LIVE_PULSE_TEST_ID}
          style={[styles.dot, styles.pulse, { backgroundColor: colors.error }, pulseStyle]}
        />
      )}
      <View
        testID={LIVE_DOT_TEST_ID}
        style={[styles.dot, styles.ring, { backgroundColor: colors.error, borderColor: colors.background }]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  anchor: {
    position: 'absolute',
    top: LIVE_DOT_OFFSET,
    right: LIVE_DOT_OFFSET,
    width: LIVE_DOT_SIZE,
    height: LIVE_DOT_SIZE,
  },
  dot: {
    width: LIVE_DOT_SIZE,
    height: LIVE_DOT_SIZE,
    borderRadius: LIVE_DOT_SIZE / 2,
  },
  ring: {
    borderWidth: LIVE_DOT_BORDER_WIDTH,
  },
  pulse: {
    position: 'absolute',
  },
});
