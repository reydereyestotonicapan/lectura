import React, { useCallback, useEffect, useLayoutEffect, useState } from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { StackScreenProps } from '@react-navigation/stack';
import Pdf from 'react-native-pdf';
import * as Sharing from 'expo-sharing';
import { KidsStackParamList } from '../navigation/types';
import { useTheme, Radii } from '../theme';
import Icon from '../components/ui/Icon';
import LoadingState from '../components/LoadingState';
import ErrorState from '../components/ErrorState';
import { showToast } from '../components/ui/feedback';
import { keepKidsPdf, shareableCopy } from '../offline/kidsPdf';
import { isNetworkError } from '../offline/store';

type Props = StackScreenProps<KidsStackParamList, 'KidsPdfViewer'>;

function messageFor(error: any): string {
  if (isNetworkError(error)) {
    return 'Sin conexión. Abre la hoja una vez con internet y después podrás verla sin conexión.';
  }
  const text = String(error?.message ?? '');
  if (error?.response?.status === 404 || /status:? (403|404)/.test(text)) {
    return 'La hoja de trabajo no está disponible.';
  }
  return 'No se pudo abrir la hoja de trabajo.';
}

export default function KidsPdfViewerScreen({ route, navigation }: Props) {
  const { id, title } = route.params;
  const { colors } = useTheme();

  const [uri, setUri] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [page, setPage] = useState({ current: 1, total: 0 });

  const load = useCallback(async () => {
    setError(null);
    setUri(null);
    try {
      setUri(await keepKidsPdf(id));
    } catch (err) {
      setError(messageFor(err));
    }
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  const share = useCallback(async () => {
    if (!uri) return;
    try {
      await Sharing.shareAsync(shareableCopy(uri, title), {
        mimeType: 'application/pdf',
        UTI: 'com.adobe.pdf',
        dialogTitle: title,
      });
    } catch {
      showToast('No se pudo compartir la hoja. Inténtalo de nuevo.', { icon: 'alert-circle' });
    }
  }, [uri, title]);

  useLayoutEffect(() => {
    navigation.setOptions({
      headerRight: () =>
        uri ? (
          <TouchableOpacity
            onPress={share}
            style={styles.headerBtn}
            accessibilityRole="button"
            accessibilityLabel="Guardar o compartir la hoja"
          >
            <Icon name="share" size={22} color={colors.primary} />
          </TouchableOpacity>
        ) : null,
    });
  }, [navigation, uri, share, colors.primary]);

  if (error) return <ErrorState message={error} onRetry={load} />;
  if (!uri) return <LoadingState />;

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      <Pdf
        source={{ uri }}
        style={[styles.pdf, { backgroundColor: colors.background }]}
        trustAllCerts={false}
        onLoadComplete={(total) => setPage({ current: 1, total })}
        onPageChanged={(current, total) => setPage({ current, total })}
        onError={() => setError('No se pudo abrir la hoja de trabajo.')}
        renderActivityIndicator={() => <LoadingState />}
      />
      {page.total > 1 && (
        <View
          pointerEvents="none"
          style={[styles.pageBadge, { backgroundColor: colors.textPrimary }]}
          accessibilityLiveRegion="polite"
        >
          <Text style={[styles.pageText, { color: colors.background }]}>
            {page.current} / {page.total}
          </Text>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  pdf: { flex: 1 },
  headerBtn: {
    minWidth: 44,
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 8,
  },
  pageBadge: {
    position: 'absolute',
    bottom: 24,
    alignSelf: 'center',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: Radii.lg,
    opacity: 0.85,
  },
  pageText: {
    fontSize: 14,
    fontWeight: '600',
  },
});
