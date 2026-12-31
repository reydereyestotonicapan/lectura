import React, { useEffect, useRef } from 'react';
import { View, Text, Animated, Easing, StyleSheet } from 'react-native';
import { useTheme, Radii, Spacing } from '../theme';
import { MonthlyProgress } from '../api/readings';

function monthLabel(month: string) {
  const [y, m] = month.split('-').map(Number);
  const name = new Date(y, (m ?? 1) - 1, 1).toLocaleDateString('es-ES', { month: 'long' });
  return name.charAt(0).toUpperCase() + name.slice(1);
}

interface Props {
  progress: MonthlyProgress;
}

/**
 * Monthly progress: how many days the user has answered this month, as a big
 * figure over a gilt edge that fills as they answer more. Resets each month.
 */
export default function MonthlyProgressCard({ progress }: Props) {
  const { colors } = useTheme();
  const { days_answered: answered, days_in_month: total } = progress;
  const pct = total > 0 ? Math.min(answered / total, 1) : 0;
  const anim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.timing(anim, {
      toValue: pct,
      duration: 400,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start();
  }, [pct]);

  return (
    <View
      style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}
      accessible
      accessibilityLabel={`Días respondidos en ${monthLabel(progress.month)}: ${answered} de ${total}`}
    >
      <Text style={[styles.title, { color: colors.textMuted }]}>Días respondidos en {monthLabel(progress.month).toLowerCase()}</Text>
      <View style={styles.figureRow}>
        <Text style={[styles.figure, { color: colors.textPrimary }]}>{answered}</Text>
        <Text style={[styles.of, { color: colors.textMuted }]}>de {total} días</Text>
      </View>
      <View style={[styles.track, { backgroundColor: colors.border }]}>
        <Animated.View style={[styles.fill, { backgroundColor: colors.gold, transform: [{ scaleX: anim }] }]} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    marginHorizontal: Spacing.base,
    marginTop: 16,
    borderRadius: Radii.lg,
    padding: 16,
    borderWidth: 1,
  },
  title: {
    fontSize: 13,
  },
  figureRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 8,
    marginTop: 4,
    marginBottom: 12,
  },
  figure: {
    fontSize: 28,
    fontWeight: '500',
    fontVariant: ['tabular-nums'],
  },
  of: {
    fontSize: 15,
    fontVariant: ['tabular-nums'],
  },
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
