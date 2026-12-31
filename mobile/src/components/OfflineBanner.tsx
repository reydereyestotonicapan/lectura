import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { useTheme } from '../theme';
import Icon from './ui/Icon';
import { useConnectivity } from '../offline/useOfflineSync';

/**
 * A thin strip above the tab bar while the phone is offline or changes wait
 * to be sent, so it's clear the screens show the copy kept on the phone.
 */
export default function OfflineBanner() {
  const { colors } = useTheme();
  const { isOffline, pendingCount } = useConnectivity();

  if (!isOffline && pendingCount === 0) return null;

  const pending =
    pendingCount === 1 ? '1 cambio por enviar' : pendingCount > 1 ? `${pendingCount} cambios por enviar` : null;
  const message = isOffline
    ? ['Sin conexión · mostrando lo guardado', pending].filter(Boolean).join(' · ')
    : pending;

  return (
    <View
      style={[styles.bar, { backgroundColor: colors.surfaceElevated, borderTopColor: colors.border }]}
      accessibilityRole="text"
      accessibilityLiveRegion="polite"
    >
      <Icon name={isOffline ? 'wifi-off' : 'upload-cloud'} size={14} color={colors.textMuted} />
      <Text style={[styles.text, { color: colors.textMuted }]} numberOfLines={1}>
        {message}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  text: {
    fontSize: 12,
    fontWeight: '500',
  },
});
