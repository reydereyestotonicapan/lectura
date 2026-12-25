import React, { useEffect, useState } from 'react';
import { AccessibilityInfo, Animated, Easing, StyleSheet, Text, View } from 'react-native';
import { useTheme } from '../theme';
import {
  LIVE_BADGE_BORDER_WIDTH,
  LIVE_BADGE_BOTTOM_OFFSET,
  LIVE_BADGE_GAP,
  LIVE_BADGE_HORIZONTAL_PADDING,
  LIVE_BADGE_VERTICAL_PADDING,
  LIVE_DOT_SIZE,
  LIVE_DOT_TEST_ID,
  LIVE_INDICATOR_TEST_ID,
  LIVE_LABEL,
  LIVE_LABEL_FONT_SIZE,
  LIVE_LABEL_TEST_ID,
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

  return (
    <View pointerEvents="none" style={styles.anchor}>
      <View
        testID={LIVE_INDICATOR_TEST_ID}
        style={[styles.badge, { backgroundColor: colors.background, borderColor: colors.error }]}
      >
        <View style={styles.dotContainer}>
          {!isReduceMotionEnabled && (
            <Animated.View
              testID={LIVE_PULSE_TEST_ID}
              style={[styles.dot, styles.pulse, { backgroundColor: colors.error }, pulseStyle]}
            />
          )}
          <View testID={LIVE_DOT_TEST_ID} style={[styles.dot, { backgroundColor: colors.error }]} />
        </View>
        <Text testID={LIVE_LABEL_TEST_ID} allowFontScaling={false} style={[styles.label, { color: colors.error }]}>
          {LIVE_LABEL}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  anchor: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: LIVE_BADGE_BOTTOM_OFFSET,
    alignItems: 'center',
  },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: LIVE_BADGE_BORDER_WIDTH,
    borderRadius: LIVE_DOT_SIZE * 2,
    paddingHorizontal: LIVE_BADGE_HORIZONTAL_PADDING,
    paddingVertical: LIVE_BADGE_VERTICAL_PADDING,
    gap: LIVE_BADGE_GAP,
  },
  dotContainer: {
    width: LIVE_DOT_SIZE,
    height: LIVE_DOT_SIZE,
  },
  dot: {
    width: LIVE_DOT_SIZE,
    height: LIVE_DOT_SIZE,
    borderRadius: LIVE_DOT_SIZE / 2,
  },
  pulse: {
    position: 'absolute',
  },
  label: {
    fontSize: LIVE_LABEL_FONT_SIZE,
    fontWeight: '600',
  },
});
