import React, { forwardRef, useEffect, useState } from 'react';
import { AccessibilityInfo, StyleSheet, Text, TextInput, TextInputProps, View } from 'react-native';
import { useTheme, Radii } from '../theme';

type FieldProps = TextInputProps & {
  /** Stays visible above the field, so the user knows what it is while typing. */
  label: string;
};

/** Labelled text field for the sign-in and sign-up forms. */
export const AuthField = forwardRef<TextInput, FieldProps>(function AuthField(
  { label, onFocus, onBlur, ...inputProps },
  ref
) {
  const { colors } = useTheme();
  const [focused, setFocused] = useState(false);

  return (
    <View style={styles.field}>
      <Text style={[styles.label, { color: colors.textSecondary }]}>{label}</Text>
      <View
        style={[
          styles.inputWrap,
          { backgroundColor: colors.surface, borderColor: focused ? colors.primary : colors.border },
        ]}
      >
        <TextInput
          ref={ref}
          accessibilityLabel={label}
          placeholderTextColor={colors.textMuted}
          style={[styles.input, { color: colors.textPrimary }]}
          onFocus={(e) => {
            setFocused(true);
            onFocus?.(e);
          }}
          onBlur={(e) => {
            setFocused(false);
            onBlur?.(e);
          }}
          {...inputProps}
        />
      </View>
    </View>
  );
});

/** Form error that screen readers announce as soon as it appears. */
export function FormError({ message }: { message: string | null }) {
  const { colors } = useTheme();

  useEffect(() => {
    // Android reads the live region below; iOS needs an explicit announcement.
    if (message) AccessibilityInfo.announceForAccessibility(message);
  }, [message]);

  if (!message) return null;
  return (
    <View
      style={[styles.errorBadge, { backgroundColor: colors.errorBg, borderColor: colors.errorBorder }]}
      accessibilityLiveRegion="polite"
      accessibilityRole="alert"
    >
      <Text style={[styles.errorText, { color: colors.error }]}>{message}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  field: { marginBottom: 16 },
  label: { fontSize: 15, fontWeight: '500', marginBottom: 6 },
  inputWrap: { borderWidth: 1, borderRadius: Radii.lg },
  input: { paddingHorizontal: 16, paddingVertical: 14, fontSize: 17 },
  errorBadge: { borderRadius: Radii.md, padding: 12, marginBottom: 12, borderWidth: 1 },
  errorText: { fontSize: 15, textAlign: 'center' },
});
