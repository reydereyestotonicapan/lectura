import React from 'react';
import { View, Text, FlatList, TouchableOpacity, StyleSheet } from 'react-native';
import { useTheme, Radii, Spacing } from '../theme';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { TodayStackParamList } from '../navigation/types';
import ResultItem from '../components/ResultItem';
import AnimatedFade from '../components/ui/AnimatedFade';

type Props = NativeStackScreenProps<TodayStackParamList, 'Results'>;

function ScoreLabel({ score, total }: { score: number; total: number }) {
  const pct = total > 0 ? score / total : 0;
  if (pct === 1) return { msg: 'Todas correctas' };
  if (pct >= 0.7) return { msg: 'Muy bien, sigue así' };
  if (pct >= 0.4) return { msg: 'Buen intento, la práctica hace al maestro' };
  return { msg: 'Ánimo, cada día aprendes más' };
}

export default function ResultsScreen({ route, navigation }: Props) {
  const { colors } = useTheme();
  const { score, total, results, questions } = route.params;
  const { msg } = ScoreLabel({ score, total });
  const pct = total > 0 ? score / total : 0;
  const pending = results.filter((r) => r.is_open_question).length;
  const pendingNote =
    pending === 1 ? '1 respuesta pendiente de revisión' : `${pending} respuestas pendientes de revisión`;

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      <FlatList
        data={results}
        keyExtractor={(r) => String(r.question_id)}
        contentContainerStyle={styles.list}
        showsVerticalScrollIndicator={false}
        ListHeaderComponent={
          <AnimatedFade>
            {/* Score hero */}
            <View style={[styles.hero, { backgroundColor: colors.surface, borderColor: colors.border }]}>
              {total === 0 ? (
                <Text style={[styles.heroMsg, { color: colors.textSecondary }]}>
                  Tus respuestas quedaron enviadas y serán revisadas.
                </Text>
              ) : (
                <>
                  <Text style={[styles.heroScore, { color: colors.textPrimary }]}>
                    {score}
                    <Text style={[styles.heroTotal, { color: colors.textMuted }]}> / {total}</Text>
                  </Text>
                  <Text style={[styles.heroLabel, { color: colors.textMuted }]}>correctas</Text>
                  <Text style={[styles.heroMsg, { color: colors.textSecondary }]}>{msg}</Text>

                  {/* Score bar */}
                  <View style={[styles.scoreBar, { backgroundColor: colors.border }]}>
                    <View style={[styles.scoreBarFill, { width: `${pct * 100}%`, backgroundColor: colors.gold }]} />
                  </View>
                  {pending > 0 ? (
                    <Text style={[styles.pendingNote, { color: colors.textMuted }]}>{pendingNote}</Text>
                  ) : null}
                </>
              )}
            </View>

            <Text style={[styles.detailHeader, { color: colors.textMuted }]}>Detalle de respuestas</Text>
          </AnimatedFade>
        }
        renderItem={({ item, index }) => {
          const question = questions.find((q) => q.id === item.question_id);
          if (!question) return null;
          return (
            <AnimatedFade delay={index * 50}>
              <ResultItem question={question} result={item} />
            </AnimatedFade>
          );
        }}
        ListFooterComponent={
          <AnimatedFade delay={results.length * 50 + 80}>
            <TouchableOpacity 
              style={[styles.homeBtn, { borderColor: colors.primary }]} 
              onPress={() => navigation.popToTop()} 
              activeOpacity={0.85}
            >
              <Text style={[styles.homeBtnText, { color: colors.primary }]}>Volver al inicio</Text>
            </TouchableOpacity>
          </AnimatedFade>
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  list: { paddingBottom: 48 },

  // Hero
  hero: {
    paddingTop: 40,
    paddingBottom: 32,
    paddingHorizontal: Spacing.xl,
    alignItems: 'center',
    borderBottomWidth: 1,
  },
  heroScore: {
    fontSize: 64,
    fontWeight: '500',
    fontVariant: ['tabular-nums'],
  },
  heroTotal: {
    fontSize: 36,
    fontWeight: '500',
  },
  heroLabel: {
    fontSize: 15,
    fontWeight: '500',
    marginBottom: 12,
  },
  heroMsg: {
    fontSize: 17,
    textAlign: 'center',
    marginBottom: 20,
    lineHeight: 24,
  },
  pendingNote: { fontSize: 14, marginTop: 12, textAlign: 'center' },
  scoreBar: {
    width: '60%',
    height: 4,
    borderRadius: 2,
    overflow: 'hidden',
  },
  scoreBarFill: {
    height: '100%',
    borderRadius: 2,
  },

  detailHeader: {
    fontSize: 13,
    fontWeight: '600',
    marginTop: 24,
    marginBottom: 12,
    marginHorizontal: Spacing.base,
  },

  homeBtn: {
    marginHorizontal: Spacing.base,
    marginTop: 8,
    borderWidth: 1.5,
    paddingVertical: 16,
    borderRadius: Radii.xl,
    alignItems: 'center',
  },
  homeBtnText: {
    fontSize: 17,
    fontWeight: '500',
  },
});
