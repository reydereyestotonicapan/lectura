import React, { useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  TextInput,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { StackScreenProps } from '@react-navigation/stack';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme, Radii, createShadows } from '../theme';
import Icon from '../components/ui/Icon';
import { forgotPassword } from '../api/auth';
import { AuthStackParamList } from '../navigation/types';

type Props = StackScreenProps<AuthStackParamList, 'ForgotPassword'>;

export default function ForgotPasswordScreen({ navigation }: Props) {
  const { colors, isDark } = useTheme();
  const insets = useSafeAreaInsets();
  const shadows = createShadows(isDark);

  const [email, setEmail] = useState('');
  const [emailFocused, setEmailFocused] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);

  const handleSubmit = async () => {
    if (!email.trim()) { setError('Por favor ingresa tu correo electrónico'); return; }

    setIsLoading(true);
    setError(null);
    try {
      await forgotPassword(email.trim());
      setSent(true);
    } catch {
      setError('Error de conexión. Inténtalo de nuevo.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={[styles.root, { paddingTop: insets.top, backgroundColor: colors.surface }]}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      enabled={Platform.OS === 'ios'}
    >
      <ScrollView
        contentContainerStyle={styles.scroll}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        bounces={false}
      >
        {/* Header */}
        <View style={[styles.hero, { backgroundColor: colors.surface, borderBottomWidth: 1, borderBottomColor: colors.border }]}>
          <TouchableOpacity
            style={styles.backBtn}
            onPress={() => navigation.goBack()}
            activeOpacity={0.7}
            accessibilityRole="button"
          >
            <Icon name="chevron-left" size={20} color={colors.textSecondary} />
            <Text style={[styles.backLabel, { color: colors.textSecondary }]}>Iniciar sesión</Text>
          </TouchableOpacity>
          <Text style={[styles.heroTitle, { color: colors.textPrimary }]}>¿Olvidaste tu{'\n'}contraseña?</Text>
          <Text style={[styles.heroSub, { color: colors.textMuted }]}>Te enviaremos un enlace para restablecerla</Text>
        </View>

        {/* Form sheet */}
        <View style={[styles.sheet, { backgroundColor: colors.background }]}>
          {sent ? (
            <View style={styles.successWrap}>
              <View style={[styles.successIcon, { backgroundColor: colors.goldFaint, borderColor: colors.goldLight }]}>
                <Icon name="mail" size={28} color={colors.primary} />
              </View>
              <Text style={[styles.successTitle, { color: colors.textPrimary }]}>Correo enviado</Text>
              <Text style={[styles.successBody, { color: colors.textMuted }]}>
                Si el correo <Text style={{ fontWeight: '600', color: colors.textPrimary }}>{email}</Text> está registrado, recibirás un enlace para restablecer tu contraseña en los próximos minutos.
              </Text>
              <Text style={[styles.successNote, { color: colors.textDisabled }]}>
                Revisa también tu carpeta de spam.
              </Text>
              <TouchableOpacity
                style={[styles.primaryBtn, { marginTop: 32 }]}
                onPress={() => navigation.goBack()}
                activeOpacity={0.88}
              >
                <View style={[styles.primaryGradient, { backgroundColor: colors.primary }]}>
                  <Text style={[styles.primaryText, { color: colors.textInverse }]}>Volver al inicio de sesión</Text>
                </View>
              </TouchableOpacity>
            </View>
          ) : (
            <>
              <Text style={[styles.instructions, { color: colors.textMuted }]}>
                Ingresa el correo electrónico asociado a tu cuenta y te enviaremos un enlace para restablecer tu contraseña.
              </Text>

              <View style={[styles.inputWrap, { backgroundColor: colors.surface, borderColor: emailFocused ? colors.gold : colors.border }, emailFocused && shadows.xs]}>
                <TextInput
                  style={[styles.input, { color: colors.textPrimary }]}
                  placeholder="Correo electrónico"
                  placeholderTextColor={colors.textDisabled}
                  keyboardType="email-address"
                  autoCapitalize="none"
                  autoCorrect={false}
                  returnKeyType="send"
                  onSubmitEditing={handleSubmit}
                  value={email}
                  onChangeText={setEmail}
                  onFocus={() => setEmailFocused(true)}
                  onBlur={() => setEmailFocused(false)}
                />
              </View>

              {error ? (
                <View style={[styles.errorBadge, { backgroundColor: colors.errorBg, borderColor: colors.errorBorder }]}>
                  <Text style={[styles.errorText, { color: colors.error }]}>{error}</Text>
                </View>
              ) : null}

              <TouchableOpacity
                style={[styles.primaryBtn, isLoading && styles.btnDisabled]}
                onPress={handleSubmit}
                disabled={isLoading}
                activeOpacity={0.88}
              >
                <View style={[styles.primaryGradient, { backgroundColor: isLoading ? colors.textDisabled : colors.primary }]}>
                  {isLoading ? (
                    <ActivityIndicator color={colors.textInverse} />
                  ) : (
                    <Text style={[styles.primaryText, { color: colors.textInverse }]}>Enviar enlace</Text>
                  )}
                </View>
              </TouchableOpacity>
            </>
          )}
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  scroll: { flexGrow: 1 },
  hero: {
    paddingTop: 16,
    paddingBottom: 28,
    paddingHorizontal: 28,
  },
  backBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
    gap: 4,
    alignSelf: 'flex-start',
    minHeight: 44,
  },
  backLabel: {
    fontSize: 15,
    fontWeight: '500',
  },
  heroTitle: {
    fontSize: 28,
    fontWeight: '600',
    marginBottom: 4,
  },
  heroSub: {
    fontSize: 15,
  },
  sheet: {
    flex: 1,
    padding: 28,
  },
  instructions: {
    fontSize: 15,
    lineHeight: 22,
    marginBottom: 24,
  },
  inputWrap: {
    borderWidth: 1.5,
    borderRadius: Radii.lg,
    marginBottom: 12,
  },
  input: {
    paddingHorizontal: 16,
    paddingVertical: 16,
    fontSize: 17,
  },
  errorBadge: {
    borderRadius: Radii.md,
    padding: 12,
    marginBottom: 12,
    borderWidth: 1,
  },
  errorText: {
    fontSize: 15,
    textAlign: 'center',
  },
  primaryBtn: {
    borderRadius: Radii.lg,
    overflow: 'hidden',
    marginTop: 4,
  },
  primaryGradient: {
    paddingVertical: 16,
    alignItems: 'center',
    borderRadius: Radii.lg,
  },
  primaryText: {
    fontSize: 17,
    fontWeight: '600',
  },
  btnDisabled: { opacity: 0.6 },

  // Success state
  successWrap: {
    alignItems: 'center',
    paddingTop: 16,
  },
  successIcon: {
    width: 72,
    height: 72,
    borderRadius: 36,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 20,
  },
  successEmoji: { fontSize: 28 },
  successTitle: {
    fontSize: 22,
    fontWeight: '600',
    marginBottom: 12,
  },
  successBody: {
    fontSize: 15,
    lineHeight: 23,
    textAlign: 'center',
    paddingHorizontal: 8,
  },
  successNote: {
    fontSize: 13,
    marginTop: 12,
    textAlign: 'center',
  },
});
