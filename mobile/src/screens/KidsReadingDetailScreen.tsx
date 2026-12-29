import React, { useEffect, useState, useCallback } from 'react';
import { View, Text, ScrollView, TouchableOpacity, StyleSheet, Linking } from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { KidsStackParamList } from '../navigation/types';
import { useTheme, Radii, Spacing, createShadows } from '../theme';
import Icon from '../components/ui/Icon';
import { getKidsReading, getKidsReadingDownloadUrl } from '../api/kidsReadings';
import { isNetworkError } from '../offline/store';
import { KidsReading } from '../types/api';
import LoadingState from '../components/LoadingState';
import ErrorState from '../components/ErrorState';
import AnimatedFade from '../components/ui/AnimatedFade';
import { showToast } from '../components/ui/feedback';

type Props = NativeStackScreenProps<KidsStackParamList, 'KidsReadingDetail'>;

export default function KidsReadingDetailScreen({ route }: Props) {
  const { id } = route.params;
  const { colors, isDark } = useTheme();
  const shadows = createShadows(isDark);

  const [reading, setReading] = useState<KidsReading | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isDownloading, setIsDownloading] = useState(false);

  const load = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const data = await getKidsReading(id);
      setReading(data);
    } catch (err: any) {
      if (err.response?.status === 404) {
        setError('Lectura no encontrada.');
      } else {
        setError('No se pudo cargar la lectura. Verifica tu conexión.');
      }
    } finally {
      setIsLoading(false);
    }
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  const handleDownloadPdf = async () => {
    if (!reading) return;

    setIsDownloading(true);
    try {
      const url = await getKidsReadingDownloadUrl(reading.id);
      await Linking.openURL(url);
    } catch (err: any) {
      if (err.response?.status === 404) {
        showToast('El archivo PDF no está disponible.', { icon: 'alert-circle' });
      } else if (isNetworkError(err)) {
        showToast('Sin conexión. Necesitas internet para descargar el PDF.', { icon: 'wifi-off' });
      } else {
        showToast('No se pudo descargar el PDF. Inténtalo de nuevo.', { icon: 'alert-circle' });
      }
    } finally {
      setIsDownloading(false);
    }
  };

  if (isLoading) return <LoadingState />;
  if (error) return <ErrorState message={error} onRetry={load} />;
  if (!reading) return null;

  return (
    <ScrollView
      style={[styles.root, { backgroundColor: colors.background }]}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
    >
      {/* Header with week label */}
      <AnimatedFade delay={0}>
        <View style={[styles.hero, { backgroundColor: colors.surface, borderBottomWidth: 1, borderBottomColor: colors.border }]}>
          <Text style={[styles.heroWeek, { color: colors.textPrimary }]}>{reading.week_label}</Text>
          {reading.is_current && (
            <View style={styles.currentBadge}>
              <Text style={[styles.currentBadgeText, { color: colors.primary }]}>Semana actual</Text>
            </View>
          )}
        </View>
      </AnimatedFade>

      {/* Title and passage */}
      <AnimatedFade delay={80} style={styles.mainContent}>
        <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }, shadows.sm]}>
          <Text style={[styles.title, { color: colors.textPrimary }]}>{reading.title}</Text>
          <View style={[styles.passageWrap, { backgroundColor: colors.background, borderColor: colors.border }]}>
            <Text style={[styles.passageLabel, { color: colors.textMuted }]}>Pasaje</Text>
            <Text style={[styles.passage, { color: colors.primary }]}>{reading.passage}</Text>
          </View>

          {reading.description && (
            <View style={styles.descriptionWrap}>
              <Text style={[styles.descriptionLabel, { color: colors.textMuted }]}>Descripción</Text>
              <Text style={[styles.description, { color: colors.textSecondary }]}>
                {reading.description}
              </Text>
            </View>
          )}
        </View>
      </AnimatedFade>

      {/* PDF Download button */}
      {reading.has_pdf && (
        <AnimatedFade delay={160} style={styles.downloadWrap}>
          <TouchableOpacity
            style={[styles.downloadBtn]}
            onPress={handleDownloadPdf}
            disabled={isDownloading}
            activeOpacity={0.88}
          >
            <View style={[styles.downloadGradient, { backgroundColor: isDownloading ? colors.textDisabled : colors.primary }]}>
              <Icon name="download" size={18} color={colors.textInverse} />
              <Text style={[styles.downloadText, { color: colors.textInverse }]}>
                {isDownloading ? 'Abriendo...' : 'Descargar PDF'}
              </Text>
            </View>
          </TouchableOpacity>
          <Text style={[styles.downloadHint, { color: colors.textMuted }]}>
            Actividades para completar con tus hijos
          </Text>
        </AnimatedFade>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  content: {
    paddingBottom: 48,
  },

  // Hero header
  hero: {
    paddingHorizontal: Spacing.xl,
    paddingVertical: Spacing.lg,
    paddingTop: 28,
    paddingBottom: 28,
  },
  heroWeek: {
    fontSize: 22,
    fontWeight: '600',
  },
  currentBadge: {
    marginTop: 4,
    alignSelf: 'flex-start',
  },
  currentBadgeText: {
    fontSize: 12,
    fontWeight: '500',
  },

  // Main content card
  mainContent: {
    marginHorizontal: Spacing.base,
    marginTop: -12,
  },
  card: {
    borderRadius: Radii.xl,
    padding: Spacing.lg,
    borderWidth: 1,
  },
  title: {
    fontSize: 22,
    fontWeight: '600',
    marginBottom: 16,
  },
  passageWrap: {
    padding: 16,
    borderRadius: Radii.lg,
    marginBottom: 16,
  },
  passageLabel: {
    fontSize: 12,
    fontWeight: '500',
    marginBottom: 4,
  },
  passage: {
    fontSize: 17,
    fontWeight: '600',
  },
  descriptionWrap: {
    paddingTop: 16,
    borderTopWidth: 1,
    borderTopColor: 'rgba(0,0,0,0.05)',
  },
  descriptionLabel: {
    fontSize: 12,
    fontWeight: '500',
    marginBottom: 8,
  },
  description: {
    fontSize: 17,
    lineHeight: 24,
  },

  // Download button
  downloadWrap: {
    marginHorizontal: Spacing.base,
    marginTop: 24,
    alignItems: 'center',
  },
  downloadBtn: {
    borderRadius: Radii.xl,
    overflow: 'hidden',
    width: '100%',
  },
  downloadGradient: {
    paddingVertical: 16,
    paddingHorizontal: 24,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  downloadText: {
    fontSize: 17,
    fontWeight: '600',
  },
  downloadHint: {
    fontSize: 13,
    marginTop: 12,
    textAlign: 'center',
  },
});
