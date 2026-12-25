import React, { useEffect, useRef } from 'react';
import { View, Text, Animated, Easing, StyleSheet } from 'react-native';
import { useTheme } from '../theme';

interface Props {
  progressCount: number;
  totalCount: number;
  label?: string;
}

export default function ProgressBar({ progressCount, totalCount, label }: Props) {
  const { colors } = useTheme();
  const pct = totalCount > 0 ? Math.min(progressCount / totalCount, 1) : 0;
  const anim = useRef(new Animated.Value(0)).current;

  // Grow with transform (scaleX from the left edge) instead of animating width.
  useEffect(() => {
    Animated.timing(anim, {
      toValue: pct,
      duration: 400,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start();
  }, [pct]);

  return (
    <View style={styles.container}>
      <View style={styles.row}>
        <Text style={[styles.label, { color: colors.textMuted }]}>{label ?? `${progressCount} de ${totalCount} capítulos`}</Text>
        <Text style={[styles.pct, { color: colors.textSecondary }]}>{Math.round(pct * 100)}%</Text>
      </View>
      <View style={[styles.track, { backgroundColor: colors.border }]}>
        <Animated.View
          style={[styles.fill, { backgroundColor: colors.gold, transform: [{ scaleX: anim }] }]}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { marginBottom: 16 },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  label: { fontSize: 13 },
  pct: { fontSize: 13, fontWeight: '500', fontVariant: ['tabular-nums'] },
  track: {
    height: 4,
    borderRadius: 2,
    overflow: 'hidden',
  },
  fill: {
    width: '100%',
    height: '100%',
    transformOrigin: 'left',
  },
});
