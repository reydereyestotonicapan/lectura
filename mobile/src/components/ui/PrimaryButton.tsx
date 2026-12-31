import React, { useRef } from 'react';
import { View, TouchableOpacity, Text, ActivityIndicator, Animated, StyleSheet, ViewStyle } from 'react-native';
import { useTheme, Radii } from '../../theme';

interface Props {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  loading?: boolean;
  variant?: 'primary' | 'outline' | 'ghost';
  size?: 'sm' | 'md' | 'lg';
  style?: ViewStyle;
}

export default function PrimaryButton({
  label,
  onPress,
  disabled,
  loading,
  variant = 'primary',
  size = 'md',
  style,
}: Props) {
  const { colors } = useTheme();
  const scale = useRef(new Animated.Value(1)).current;

  const pressIn = () =>
    Animated.spring(scale, { toValue: 0.97, useNativeDriver: true, speed: 50, bounciness: 0 }).start();
  const pressOut = () =>
    Animated.spring(scale, { toValue: 1, useNativeDriver: true, speed: 50, bounciness: 0 }).start();

  const paddingVertical = size === 'lg' ? 16 : size === 'sm' ? 12 : 16;
  const fontSize = size === 'sm' ? 15 : 17;

  if (variant === 'outline') {
    return (
      <Animated.View style={[{ transform: [{ scale }] }, style]}>
        <TouchableOpacity
          style={[styles.outline, { paddingVertical, borderColor: colors.primary }, disabled && styles.dimmed]}
          onPress={onPress}
          disabled={disabled || loading}
          onPressIn={pressIn}
          onPressOut={pressOut}
          activeOpacity={1}
        >
          <Text style={[styles.outlineText, { fontSize, color: colors.primary }]}>{label}</Text>
        </TouchableOpacity>
      </Animated.View>
    );
  }

  if (variant === 'ghost') {
    return (
      <Animated.View style={[{ transform: [{ scale }] }, style]}>
        <TouchableOpacity
          style={[styles.ghost, { paddingVertical }, disabled && styles.dimmed]}
          onPress={onPress}
          disabled={disabled || loading}
          onPressIn={pressIn}
          onPressOut={pressOut}
          activeOpacity={1}
        >
          <Text style={[styles.ghostText, { fontSize, color: colors.textMuted }]}>{label}</Text>
        </TouchableOpacity>
      </Animated.View>
    );
  }

  return (
    <Animated.View style={[{ transform: [{ scale }] }, disabled && styles.dimmed, style]}>
      <TouchableOpacity
        onPress={onPress}
        disabled={disabled || loading}
        onPressIn={pressIn}
        onPressOut={pressOut}
        activeOpacity={1}
        style={{ borderRadius: Radii.lg, overflow: 'hidden' }}
      >
        <View
          style={[styles.gradient, { paddingVertical, backgroundColor: disabled ? colors.textDisabled : colors.primary }]}
        >
          {loading ? (
            <ActivityIndicator color={colors.textInverse} />
          ) : (
            <Text style={[styles.primaryText, { fontSize, color: colors.textInverse }]}>{label}</Text>
          )}
        </View>
      </TouchableOpacity>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  gradient: {
    paddingHorizontal: 24,
    borderRadius: Radii.lg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryText: {
    fontWeight: '600',
  },
  outline: {
    paddingHorizontal: 24,
    borderRadius: Radii.lg,
    alignItems: 'center',
    borderWidth: 1.5,
  },
  outlineText: {
    fontWeight: '500',
  },
  ghost: {
    paddingHorizontal: 24,
    borderRadius: Radii.lg,
    alignItems: 'center',
  },
  ghostText: {
    fontWeight: '500',
  },
  dimmed: {
    opacity: 0.55,
  },
});
