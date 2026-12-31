import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { useTheme } from '../theme';
import Icon, { IconName } from './ui/Icon';

interface Props {
  message: string;
  icon?: IconName;
  detail?: string;
}

export default function EmptyState({ message, icon = 'book-open', detail }: Props) {
  const { colors } = useTheme();

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <Icon name={icon} size={32} color={colors.textMuted} style={styles.icon} />
      <Text style={[styles.message, { color: colors.textPrimary }]}>{message}</Text>
      {detail ? <Text style={[styles.detail, { color: colors.textMuted }]}>{detail}</Text> : null}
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
  icon: {
    fontSize: 28,
  },
  message: {
    fontSize: 17,
    fontWeight: '500',
    textAlign: 'center',
    lineHeight: 25,
    marginBottom: 8,
  },
  detail: {
    fontSize: 15,
    textAlign: 'center',
    lineHeight: 21,
  },
});
