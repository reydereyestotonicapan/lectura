import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { useTheme, Radii } from '../theme';
import Icon from './ui/Icon';

interface Props {
  message?: string;
  onRetry?: () => void;
}

export default function ErrorState({ message = 'Ocurrió un error', onRetry }: Props) {
  const { colors } = useTheme();

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <Icon name="alert-circle" size={32} color={colors.error} style={styles.icon} />
      <Text style={[styles.message, { color: colors.textMuted }]}>{message}</Text>
      {onRetry && (
        <TouchableOpacity style={[styles.button, { backgroundColor: colors.primary }]} onPress={onRetry} activeOpacity={0.8}>
          <Text style={[styles.buttonText, { color: colors.textInverse }]}>Reintentar</Text>
        </TouchableOpacity>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 32,
  },
  iconWrap: {
    width: 72,
    height: 72,
    borderRadius: 36,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 20,
  },
  icon: { fontSize: 28 },
  message: {
    fontSize: 17,
    textAlign: 'center',
    lineHeight: 24,
    marginBottom: 24,
  },
  button: {
    paddingHorizontal: 28,
    paddingVertical: 12,
    borderRadius: Radii.lg,
  },
  buttonText: {
    fontWeight: '500',
    fontSize: 15,
  },
});
