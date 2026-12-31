import React, { useCallback, useRef, useState } from 'react';
import {
  FlatList,
  NativeScrollEvent,
  NativeSyntheticEvent,
  StatusBar,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  useWindowDimensions,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme, Radii, Spacing } from '../theme';
import Icon from '../components/ui/Icon';
import {
  ONBOARDING_DONE_LABEL,
  ONBOARDING_NEXT_LABEL,
  ONBOARDING_SKIP_LABEL,
  ONBOARDING_SLIDES,
  OnboardingSlide,
} from '../constants/onboarding';

type Props = {
  /** Called when the user finishes or skips the intro. */
  onFinish: () => void;
};

const EMOJI_CIRCLE_SIZE = 160;
const DOT_SIZE = 8;
const ACTIVE_DOT_WIDTH = 24;

export default function OnboardingScreen({ onFinish }: Props) {
  const { colors, isDark } = useTheme();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const listRef = useRef<FlatList<OnboardingSlide>>(null);
  const [index, setIndex] = useState(0);

  const isLast = index === ONBOARDING_SLIDES.length - 1;

  const handleScrollEnd = useCallback(
    (event: NativeSyntheticEvent<NativeScrollEvent>) => {
      setIndex(Math.round(event.nativeEvent.contentOffset.x / width));
    },
    [width]
  );

  const handleNext = useCallback(() => {
    if (isLast) {
      onFinish();
      return;
    }
    const next = index + 1;
    listRef.current?.scrollToIndex({ index: next, animated: true });
    setIndex(next);
  }, [index, isLast, onFinish]);

  return (
    <View style={[styles.root, { backgroundColor: colors.background, paddingTop: insets.top, paddingBottom: insets.bottom }]}>
      <StatusBar barStyle={isDark ? 'light-content' : 'dark-content'} />

      <View style={styles.topBar}>
        {!isLast && (
          <TouchableOpacity onPress={onFinish} accessibilityRole="button" hitSlop={12} style={styles.skipBtn}>
            <Text style={[styles.skipText, { color: colors.textMuted }]}>{ONBOARDING_SKIP_LABEL}</Text>
          </TouchableOpacity>
        )}
      </View>

      <FlatList
        ref={listRef}
        data={ONBOARDING_SLIDES}
        keyExtractor={(slide) => slide.key}
        horizontal
        pagingEnabled
        bounces={false}
        showsHorizontalScrollIndicator={false}
        onMomentumScrollEnd={handleScrollEnd}
        getItemLayout={(_, i) => ({ length: width, offset: width * i, index: i })}
        renderItem={({ item }) => (
          <View style={[styles.slide, { width }]}>
            <View style={[styles.emojiCircle, { backgroundColor: colors.goldFaint, borderColor: colors.goldLight }]}>
              <Icon name={item.icon} size={48} color={colors.primary} />
            </View>
            <Text style={[styles.title, { color: colors.textPrimary }]}>{item.title}</Text>
            <Text style={[styles.body, { color: colors.textSecondary }]}>{item.body}</Text>
          </View>
        )}
      />

      <View style={styles.footer}>
        <View style={styles.dots} accessibilityLabel={`Paso ${index + 1} de ${ONBOARDING_SLIDES.length}`}>
          {ONBOARDING_SLIDES.map((slide, i) => (
            <View
              key={slide.key}
              style={[
                styles.dot,
                i === index
                  ? { width: ACTIVE_DOT_WIDTH, backgroundColor: colors.gold }
                  : { backgroundColor: colors.borderStrong },
              ]}
            />
          ))}
        </View>

        <TouchableOpacity onPress={handleNext} activeOpacity={0.88} accessibilityRole="button">
          <View style={[styles.nextBtn, { backgroundColor: colors.primary }]}>
            <Text style={[styles.nextText, { color: colors.textInverse }]}>{isLast ? ONBOARDING_DONE_LABEL : ONBOARDING_NEXT_LABEL}</Text>
          </View>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  topBar: {
    height: 48,
    flexDirection: 'row',
    justifyContent: 'flex-end',
    alignItems: 'center',
    paddingHorizontal: Spacing.xl,
  },
  skipBtn: { paddingVertical: Spacing.xs },
  skipText: { fontSize: 17, fontWeight: '500' },
  slide: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: Spacing['2xl'],
  },
  emojiCircle: {
    width: EMOJI_CIRCLE_SIZE,
    height: EMOJI_CIRCLE_SIZE,
    borderRadius: EMOJI_CIRCLE_SIZE / 2,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Spacing['2xl'],
  },
  title: {
    fontSize: 28,
    fontWeight: '600',
    textAlign: 'center',
    marginBottom: Spacing.base,
  },
  body: {
    fontSize: 17,
    lineHeight: 26,
    textAlign: 'center',
  },
  footer: {
    paddingHorizontal: Spacing.xl,
    paddingBottom: Spacing.xl,
    gap: Spacing.xl,
  },
  dots: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: Spacing.sm,
  },
  dot: {
    width: DOT_SIZE,
    height: DOT_SIZE,
    borderRadius: DOT_SIZE / 2,
  },
  nextBtn: {
    paddingVertical: Spacing.base,
    borderRadius: Radii.lg,
    alignItems: 'center',
  },
  nextText: { fontSize: 17, fontWeight: '600' },
});
