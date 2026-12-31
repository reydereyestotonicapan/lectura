import React, { useState, useRef } from 'react';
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
import { useAuth } from '../auth/AuthContext';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme, Radii } from '../theme';
import Icon from '../components/ui/Icon';
import { AuthField, FormError } from '../components/AuthField';
import { register } from '../api/auth';
import { AuthStackParamList } from '../navigation/types';

type Props = StackScreenProps<AuthStackParamList, 'Register'>;

// Catches typos like a missing @ before the request; the server has the final say.
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MIN_PASSWORD_LENGTH = 8;

export default function RegisterScreen({ navigation }: Props) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const { signIn } = useAuth();

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [passwordConfirm, setPasswordConfirm] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const emailRef = useRef<TextInput>(null);
  const passwordRef = useRef<TextInput>(null);
  const confirmRef = useRef<TextInput>(null);

  const handleRegister = async () => {
    if (!name.trim()) { setError('Escribe tu nombre.'); return; }
    if (!email.trim()) { setError('Escribe tu correo electrónico.'); return; }
    if (!EMAIL_PATTERN.test(email.trim())) { setError('Escribe un correo válido, por ejemplo nombre@correo.com.'); return; }
    if (password.length < MIN_PASSWORD_LENGTH) { setError('La contraseña debe tener al menos 8 caracteres.'); return; }
    if (password !== passwordConfirm) { setError('Las contraseñas no coinciden'); return; }

    setIsLoading(true);
    setError(null);
    try {
      const { token, user } = await register({
        name: name.trim(),
        email: email.trim(),
        password,
        password_confirmation: passwordConfirm,
      });
      await signIn(token, user);
    } catch (err: any) {
      if (err.response?.status === 422) {
        // The server words each rule in Spanish (AuthController::register).
        const errors = err.response.data?.errors ?? {};
        const first: string | undefined = errors.email?.[0] ?? errors.password?.[0] ?? errors.name?.[0];
        setError(first ?? 'Revisa tus datos e inténtalo de nuevo.');
      } else {
        setError('Error de conexión. Inténtalo de nuevo.');
      }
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
          <Text style={[styles.heroTitle, { color: colors.textPrimary }]}>Crear cuenta</Text>
          <Text style={[styles.heroSub, { color: colors.textMuted }]}>Únete al plan de lectura</Text>
        </View>

        {/* Form sheet */}
        <View style={[styles.sheet, { backgroundColor: colors.background }]}>

          <AuthField
            label="Nombre completo"
            autoCapitalize="words"
            autoCorrect={false}
            autoComplete="name"
            textContentType="name"
            returnKeyType="next"
            blurOnSubmit={false}
            onSubmitEditing={() => emailRef.current?.focus()}
            value={name}
            onChangeText={setName}
          />

          <AuthField
            ref={emailRef}
            label="Correo electrónico"
            keyboardType="email-address"
            autoCapitalize="none"
            autoCorrect={false}
            autoComplete="email"
            textContentType="emailAddress"
            returnKeyType="next"
            blurOnSubmit={false}
            onSubmitEditing={() => passwordRef.current?.focus()}
            value={email}
            onChangeText={setEmail}
          />

          <AuthField
            ref={passwordRef}
            label="Contraseña"
            placeholder="Mínimo 8 caracteres"
            secureTextEntry
            autoCapitalize="none"
            autoCorrect={false}
            autoComplete="new-password"
            textContentType="newPassword"
            returnKeyType="next"
            blurOnSubmit={false}
            onSubmitEditing={() => confirmRef.current?.focus()}
            value={password}
            onChangeText={setPassword}
          />

          <AuthField
            ref={confirmRef}
            label="Confirmar contraseña"
            secureTextEntry
            autoCapitalize="none"
            autoCorrect={false}
            autoComplete="new-password"
            textContentType="newPassword"
            returnKeyType="done"
            onSubmitEditing={handleRegister}
            value={passwordConfirm}
            onChangeText={setPasswordConfirm}
          />

          <FormError message={error} />

          <TouchableOpacity
            style={[styles.primaryBtn, isLoading && styles.btnDisabled]}
            onPress={handleRegister}
            disabled={isLoading}
            activeOpacity={0.88}
          >
            <View style={[styles.primaryGradient, { backgroundColor: isLoading ? colors.textDisabled : colors.primary }]}>
              {isLoading ? (
                <ActivityIndicator color={colors.textInverse} />
              ) : (
                <Text style={[styles.primaryText, { color: colors.textInverse }]}>Crear cuenta</Text>
              )}
            </View>
          </TouchableOpacity>

          <TouchableOpacity style={styles.loginWrap} onPress={() => navigation.goBack()} activeOpacity={0.7}>
            <Text style={[styles.loginText, { color: colors.textMuted }]}>
              ¿Ya tienes cuenta?{' '}
              <Text style={{ color: colors.primary, fontWeight: '600' }}>Iniciar sesión</Text>
            </Text>
          </TouchableOpacity>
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
  loginWrap: {
    alignItems: 'center',
    paddingVertical: 16,
  },
  loginText: {
    fontSize: 15,
  },
});
