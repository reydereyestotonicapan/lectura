import React, { useEffect, useState, useCallback, useRef } from 'react';
import { View, Text, FlatList, TouchableOpacity, StyleSheet, ActivityIndicator } from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { KidsStackParamList } from '../navigation/types';
import { useTheme, Radii, Spacing, ThemeColors } from '../theme';
import Icon from '../components/ui/Icon';
import { KidsReading } from '../types/api';
import { getKidsReadings, getCurrentKidsReading } from '../api/kidsReadings';
import LoadingState from '../components/LoadingState';
import ErrorState from '../components/ErrorState';
import EmptyState from '../components/EmptyState';
import AnimatedFade from '../components/ui/AnimatedFade';
import SectionHeader from '../components/ui/SectionHeader';

type Props = NativeStackScreenProps<KidsStackParamList, 'KidsReadings'>;

interface ReadingCardProps {
  reading: KidsReading;
  index: number;
  colors: ThemeColors;
  onPress: () => void;
}

function ReadingCard({ reading, index, colors, onPress }: ReadingCardProps) {
  return (
    <AnimatedFade delay={Math.min(index * 40, 240)}>
      <TouchableOpacity
        style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}
        onPress={onPress}
        activeOpacity={0.8}
      >
        <View style={styles.cardHeader}>
          <Text style={[styles.weekLabel, { color: colors.textMuted }]}>{reading.week_label}</Text>
          {reading.has_pdf && (
            <View style={styles.pdfBadge}>
              <Icon name="file-text" size={14} color={colors.textMuted} />
              <Text style={[styles.pdfBadgeText, { color: colors.textMuted }]}>PDF</Text>
            </View>
          )}
        </View>
        <Text style={[styles.cardTitle, { color: colors.textPrimary }]} numberOfLines={2}>
          {reading.title}
        </Text>
        <Text style={[styles.cardPassage, { color: colors.textMuted }]} numberOfLines={1}>
          {reading.passage}
        </Text>
      </TouchableOpacity>
    </AnimatedFade>
  );
}

interface CurrentReadingCardProps {
  reading: KidsReading;
  colors: ThemeColors;
  onPress: () => void;
}

function CurrentReadingCard({ reading, colors, onPress }: CurrentReadingCardProps) {
  return (
    <AnimatedFade delay={0}>
      <TouchableOpacity onPress={onPress} activeOpacity={0.9}>
        <View style={[styles.currentCard, { backgroundColor: colors.surface, borderColor: colors.goldLight }]}>
          <Text style={[styles.currentWeekLabel, { color: colors.primary }]}>Esta semana · {reading.week_label}</Text>
          <Text style={[styles.currentTitle, { color: colors.textPrimary }]} numberOfLines={2}>
            {reading.title}
          </Text>
          <Text style={[styles.currentPassage, { color: colors.textSecondary }]} numberOfLines={1}>
            {reading.passage}
          </Text>
          {reading.has_pdf && (
            <View style={styles.currentPdfIndicator}>
              <Icon name="file-text" size={16} color={colors.textMuted} />
              <Text style={[styles.currentPdfText, { color: colors.textMuted }]}>Actividades disponibles</Text>
            </View>
          )}
          <View style={styles.currentCta}>
            <Text style={[styles.currentCtaText, { color: colors.primary }]}>Ver lectura</Text>
            <Icon name="arrow-right" size={16} color={colors.primary} />
          </View>
        </View>
      </TouchableOpacity>
    </AnimatedFade>
  );
}

export default function KidsReadingsScreen({ navigation }: Props) {
  const { colors } = useTheme();

  const [currentReading, setCurrentReading] = useState<KidsReading | null>(null);
  const [readings, setReadings] = useState<KidsReading[]>([]);
  const [page, setPage] = useState(1);
  const [lastPage, setLastPage] = useState(1);
  const [isLoading, setIsLoading] = useState(true);
  const [isFetchingMore, setIsFetchingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [refreshFailed, setRefreshFailed] = useState(false);
  // Once readings are on screen, a failed reload keeps them and shows a note
  // instead of replacing them with the error screen.
  const hasLoadedRef = useRef(false);

  const fetchReadings = useCallback(async () => {
    setError(null);
    setRefreshFailed(false);
    try {
      const [current, list] = await Promise.all([
        getCurrentKidsReading(),
        getKidsReadings(1),
      ]);
      setCurrentReading(current);
      setReadings(list.data);
      setLastPage(list.meta.last_page);
      setPage(1);
      hasLoadedRef.current = true;
    } catch {
      if (hasLoadedRef.current) setRefreshFailed(true);
      else setError('No se pudieron cargar las lecturas. Verifica tu conexión.');
    } finally {
      setIsLoading(false);
    }
  }, []);

  const loadData = useCallback(() => {
    setIsLoading(true);
    fetchReadings();
  }, [fetchReadings]);

  const pullToRefresh = useCallback(async () => {
    setIsRefreshing(true);
    await fetchReadings();
    setIsRefreshing(false);
  }, [fetchReadings]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const loadMore = async () => {
    if (isFetchingMore || page >= lastPage) return;
    setIsFetchingMore(true);
    try {
      const next = page + 1;
      const list = await getKidsReadings(next);
      setReadings((prev) => [...prev, ...list.data]);
      setPage(next);
    } catch {
      // Silently fail on pagination errors
    } finally {
      setIsFetchingMore(false);
    }
  };

  const handleReadingPress = useCallback(
    (id: number) => {
      navigation.navigate('KidsReadingDetail', { id });
    },
    [navigation]
  );

  // Filter out current reading from the list to avoid duplication
  const filteredReadings = readings.filter(
    (r) => !currentReading || r.id !== currentReading.id
  );

  if (isLoading) return <LoadingState />;
  if (error) return <ErrorState message={error} onRetry={loadData} />;
  const hasNothing = !currentReading && readings.length === 0;

  return (
    <FlatList
      style={[styles.root, { backgroundColor: colors.background }]}
      data={filteredReadings}
      keyExtractor={(r) => String(r.id)}
      contentContainerStyle={[styles.list, hasNothing && styles.emptyList]}
      refreshing={isRefreshing}
      onRefresh={pullToRefresh}
      onEndReached={loadMore}
      onEndReachedThreshold={0.3}
      showsVerticalScrollIndicator={false}
      ListHeaderComponent={
        <View>
          {refreshFailed && (
            <Text style={[styles.refreshError, { color: colors.textMuted }]}>
              No se pudo actualizar. Desliza hacia abajo para reintentar.
            </Text>
          )}

          {/* Current week's reading - highlighted */}
          {currentReading && (
            <View style={styles.currentSection}>
              <CurrentReadingCard
                reading={currentReading}
                colors={colors}
                onPress={() => handleReadingPress(currentReading.id)}
              />
            </View>
          )}

          {/* Past readings section header */}
          {filteredReadings.length > 0 && (
            <SectionHeader
              title="Lecturas anteriores"
              subtitle={`${filteredReadings.length} ${filteredReadings.length === 1 ? 'lectura' : 'lecturas'}`}
              style={styles.sectionHeader}
            />
          )}
        </View>
      }
      ListFooterComponent={
        isFetchingMore ? (
          <ActivityIndicator color={colors.gold} style={styles.footer} />
        ) : null
      }
      ListEmptyComponent={
        currentReading ? (
          <View style={styles.emptyPast}>
            <Text style={[styles.emptyPastText, { color: colors.textMuted }]}>
              No hay lecturas anteriores aún.
            </Text>
          </View>
        ) : (
          <EmptyState
            icon="smile"
            message="Sin lecturas disponibles"
            detail="Pronto habrá nuevas lecturas para niños"
          />
        )
      }
      renderItem={({ item, index }) => (
        <ReadingCard
          reading={item}
          index={index}
          colors={colors}
          onPress={() => handleReadingPress(item.id)}
        />
      )}
    />
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  list: {
    paddingBottom: 32,
  },
  emptyList: {
    flexGrow: 1,
  },
  refreshError: {
    fontSize: 13,
    textAlign: 'center',
    marginHorizontal: Spacing.base,
    marginTop: 12,
  },
  footer: {
    marginVertical: 16,
  },

  // Current reading section
  currentSection: {
    padding: Spacing.base,
    paddingBottom: Spacing.lg,
  },
  currentCard: {
    borderRadius: Radii.lg,
    borderWidth: 1,
    padding: 20,
  },
  currentWeekLabel: {
    fontSize: 13,
    fontWeight: '500',
    marginBottom: 8,
  },
  currentTitle: {
    fontSize: 22,
    fontWeight: '600',
    lineHeight: 28,
    marginBottom: 4,
  },
  currentPassage: {
    fontSize: 15,
    marginBottom: 12,
  },
  currentPdfIndicator: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 16,
  },
  currentPdfText: {
    fontSize: 13,
  },
  currentCta: {
    alignSelf: 'flex-end',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  currentCtaText: {
    fontSize: 15,
    fontWeight: '500',
  },

  // Section header
  sectionHeader: {
    marginHorizontal: Spacing.base,
    marginTop: Spacing.sm,
    marginBottom: Spacing.sm,
  },

  // Reading card
  card: {
    marginHorizontal: Spacing.base,
    marginBottom: 8,
    borderRadius: Radii.lg,
    padding: 16,
    borderWidth: 1,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  weekLabel: {
    fontSize: 13,
  },
  pdfBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  pdfBadgeText: {
    fontSize: 13,
  },
  cardTitle: {
    fontSize: 17,
    fontWeight: '600',
    lineHeight: 22,
    marginBottom: 4,
  },
  cardPassage: {
    fontSize: 15,
  },

  // Empty state for past readings
  emptyPast: {
    paddingHorizontal: Spacing.base,
    paddingVertical: Spacing.xl,
    alignItems: 'center',
  },
  emptyPastText: {
    fontSize: 15,
    textAlign: 'center',
  },
});
