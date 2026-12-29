import React, { useState, useRef, useEffect } from 'react';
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
  Image,
} from 'react-native';
import { StackScreenProps } from '@react-navigation/stack';
import { GoogleAuthProvider, OAuthProvider, signInWithCredential } from 'firebase/auth';
import * as AppleAuthentication from 'expo-apple-authentication';
import { generateNonce } from '../utils/generateNonce';
import { useAuth } from '../auth/AuthContext';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme, Radii } from '../theme';
import Icon from '../components/ui/Icon';
import { AuthField, FormError } from '../components/AuthField';
import { emailLogin, firebaseLogin } from '../api/auth';
import { firebaseAuth } from '../firebase';
import { AuthStackParamList } from '../navigation/types';
import { openSupportChat, SUPPORT_LABEL } from '../services/support';
import { showToast } from '../components/ui/feedback';

const APPLE_ERROR_MESSAGE = 'No se pudo iniciar sesión con Apple. Inténtalo de nuevo.';

type Props = StackScreenProps<AuthStackParamList, 'Login'>;

let GoogleSignin: any = null;
let statusCodes: any = {};

const WEB_CLIENT_ID = process.env.EXPO_PUBLIC_GOOGLE_CLIENT_ID ?? '';

try {
  const googleSignIn = require('@react-native-google-signin/google-signin');
  GoogleSignin = googleSignIn.GoogleSignin;
  statusCodes = googleSignIn.statusCodes;
  GoogleSignin.configure({ webClientId: WEB_CLIENT_ID });
} catch (e) {
  // Running in Expo Go
}

function Divider({ label }: { label: string }) {
  const { colors } = useTheme();
  return (
    <View style={styles.divider}>
      <View style={[styles.dividerLine, { backgroundColor: colors.border }]} />
      <Text style={[styles.dividerText, { color: colors.textMuted }]}>{label}</Text>
      <View style={[styles.dividerLine, { backgroundColor: colors.border }]} />
    </View>
  );
}

// Light-theme button colors from Google's sign-in branding guidelines.
const GOOGLE_BUTTON_FILL = '#FFFFFF';
const GOOGLE_BUTTON_STROKE = '#747775';
const GOOGLE_BUTTON_TEXT = '#1F1F1F';
const GOOGLE_LOGO_SIZE = 20;

/**
 * Google sign-in button with the official "G" from Google's brand assets
 * (assets/google-g.png). The SDK's own button crashes on the new architecture.
 */
function GoogleSignInButton({ onPress, disabled }: { onPress: () => void; disabled: boolean }) {
  return (
    <TouchableOpacity
      style={[styles.googleBtn, disabled && styles.btnDisabled]}
      onPress={onPress}
      disabled={disabled}
      activeOpacity={0.85}
      accessibilityRole="button"
      accessibilityLabel="Continuar con Google"
    >
      <Image source={require('../../assets/google-g.png')} style={styles.googleLogo} accessible={false} />
      <Text style={styles.googleText}>Continuar con Google</Text>
    </TouchableOpacity>
  );
}

export default function LoginScreen({ navigation }: Props) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const { signIn, enterGuestMode } = useAuth();
  const [isLoading, setIsLoading] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [appleAvailable, setAppleAvailable] = useState(false);
  const passwordRef = useRef<TextInput>(null);

  useEffect(() => {
    AppleAuthentication.isAvailableAsync().then(setAppleAvailable);
  }, []);

  const handleEmailLogin = async () => {
    if (!email.trim() || !password.trim()) {
      setError('Escribe tu correo y tu contraseña.');
      return;
    }
    setIsLoading(true);
    setError(null);
    try {
      const { token, user } = await emailLogin({ email, password });
      await signIn(token, user);
    } catch (err: any) {
      if (err.response?.status === 401) setError('Correo o contraseña incorrectos');
      else if (err.response?.status === 422) setError('Por favor verifica tus datos');
      else setError('Error de conexión. Inténtalo de nuevo.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleGoogleSignIn = async () => {
    if (!GoogleSignin) {
      showToast('Google Sign-In requiere un build de desarrollo.', { icon: 'alert-circle' });
      return;
    }
    setIsLoading(true);
    try {
      await GoogleSignin.hasPlayServices();
      const response = await GoogleSignin.signIn();
      const idToken = response.data?.idToken;
      if (!idToken) return;
      const googleCredential = GoogleAuthProvider.credential(idToken);
      const userCredential = await signInWithCredential(firebaseAuth, googleCredential);
      const firebaseIdToken = await userCredential.user.getIdToken();
      const { token, user } = await firebaseLogin(firebaseIdToken);
      await signIn(token, user);
    } catch (err: any) {
      if (err.code !== statusCodes.SIGN_IN_CANCELLED) {
        showToast('No se pudo iniciar sesión con Google. Inténtalo de nuevo.', { icon: 'alert-circle' });
      }
    } finally {
      setIsLoading(false);
    }
  };

  const handleAppleSignIn = async () => {
    setIsLoading(true);
    try {
      const { rawNonce, hashedNonce } = await generateNonce();

      const appleCredential = await AppleAuthentication.signInAsync({
        requestedScopes: [
          AppleAuthentication.AppleAuthenticationScope.FULL_NAME,
          AppleAuthentication.AppleAuthenticationScope.EMAIL,
        ],
        nonce: hashedNonce,
      });

      if (!appleCredential.identityToken) {
        showToast(APPLE_ERROR_MESSAGE, { icon: 'alert-circle' });
        return;
      }

      const oauthCredential = new OAuthProvider('apple.com').credential({
        idToken: appleCredential.identityToken,
        rawNonce,
      });

      const userCredential = await signInWithCredential(firebaseAuth, oauthCredential);
      const firebaseIdToken = await userCredential.user.getIdToken();
      const { token, user } = await firebaseLogin(firebaseIdToken);
      await signIn(token, user);
    } catch (err: any) {
      if (err.code === 'ERR_REQUEST_CANCELED') {
        return;
      }
      showToast(APPLE_ERROR_MESSAGE, { icon: 'alert-circle' });
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={[styles.root, { paddingTop: insets.top, backgroundColor: colors.background }]}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      enabled={Platform.OS === 'ios'}
    >
      <ScrollView
        contentContainerStyle={styles.scroll}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        bounces={false}
      >

        {/* Hero gradient section */}
        <View style={[styles.hero, { backgroundColor: colors.background }]}>
          <Image
            source={require('../../assets/app-icon.png')}
            style={styles.heroIcon}
            resizeMode="contain"
            accessible={false}
          />
          <Text style={[styles.heroTitle, { color: colors.textPrimary }]}>gRafé</Text>
          <View style={styles.verseCard}>
            <Text style={[styles.verseText, { color: colors.textSecondary }]}>
              "Toda la Escritura es inspirada por Dios, y útil para enseñar, para redargüir, para corregir, para instruir en justicia."
            </Text>
            <Text style={[styles.verseRef, { color: colors.textMuted }]}>2 Timoteo 3:16</Text>
          </View>
        </View>

        {/* Options, easiest first: look around, one-tap account, then email */}
        <View style={[styles.sheet, { backgroundColor: colors.background }]}>
          {/* Guest: for people who just want to see the app */}
          <TouchableOpacity
            style={[styles.guestBtn, { backgroundColor: colors.surface, borderColor: colors.border }]}
            onPress={enterGuestMode}
            activeOpacity={0.8}
            accessibilityRole="button"
          >
            <View style={styles.guestLeft}>
              <Icon name="eye" color={colors.textSecondary} />
              <View style={styles.guestBody}>
                <Text style={[styles.guestTitle, { color: colors.primary }]}>Explorar como invitado</Text>
                <Text style={[styles.guestSub, { color: colors.textMuted }]}>Lectura de hoy y para niños · Sin cuenta</Text>
              </View>
            </View>
            <Icon name="chevron-right" size={16} color={colors.textMuted} />
          </TouchableOpacity>

          <Divider label="o entra con tu cuenta" />

          {/* Official Google and Apple buttons */}
          <GoogleSignInButton onPress={handleGoogleSignIn} disabled={isLoading} />

          {appleAvailable && (
            <AppleAuthentication.AppleAuthenticationButton
              buttonType={AppleAuthentication.AppleAuthenticationButtonType.SIGN_IN}
              buttonStyle={AppleAuthentication.AppleAuthenticationButtonStyle.BLACK}
              cornerRadius={Radii.lg}
              style={styles.appleBtn}
              onPress={handleAppleSignIn}
            />
          )}

          <Divider label="o con tu correo" />

          <AuthField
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
            secureTextEntry
            autoCapitalize="none"
            autoCorrect={false}
            autoComplete="current-password"
            textContentType="password"
            returnKeyType="done"
            onSubmitEditing={handleEmailLogin}
            value={password}
            onChangeText={setPassword}
          />

          <TouchableOpacity
            style={styles.forgotWrap}
            onPress={() => navigation.navigate('ForgotPassword')}
            activeOpacity={0.7}
            accessibilityRole="button"
          >
            <Text style={[styles.forgotText, { color: colors.primary }]}>¿Olvidaste tu contraseña?</Text>
          </TouchableOpacity>

          <FormError message={error} />

          <TouchableOpacity
            style={[styles.primaryBtn, isLoading && styles.btnDisabled]}
            onPress={handleEmailLogin}
            disabled={isLoading}
            activeOpacity={0.88}
            accessibilityRole="button"
          >
            <View style={[styles.primaryGradient, { backgroundColor: isLoading ? colors.textDisabled : colors.primary }]}>
              {isLoading ? (
                <ActivityIndicator color={colors.textInverse} />
              ) : (
                <Text style={[styles.primaryText, { color: colors.textInverse }]}>Iniciar sesión</Text>
              )}
            </View>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.registerWrap}
            onPress={() => navigation.navigate('Register')}
            activeOpacity={0.7}
            accessibilityRole="button"
          >
            <Text style={[styles.registerText, { color: colors.textMuted }]}>
              ¿No tienes cuenta?{' '}
              <Text style={{ color: colors.primary, fontWeight: '500' }}>Crear cuenta</Text>
            </Text>
          </TouchableOpacity>

          {/* Help for users who can't sign in */}
          <TouchableOpacity
            style={styles.supportLink}
            onPress={() => openSupportChat()}
            accessibilityRole="button"
            accessibilityLabel={SUPPORT_LABEL}
          >
            <Text style={[styles.supportText, { color: colors.textMuted }]}>
              ¿Necesitas ayuda? <Text style={{ color: colors.primary, fontWeight: '500' }}>Escríbenos por WhatsApp</Text>
            </Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  scroll: { flexGrow: 1 },

  // Hero
  hero: {
    alignItems: 'center',
    paddingTop: 40,
    paddingBottom: 32,
    paddingHorizontal: 32,
  },
  heroIcon: {
    width: 64,
    height: 64,
    marginBottom: 12,
    borderRadius: 16,
  },
  heroTitle: {
    fontSize: 28,
    fontWeight: '500',
    marginBottom: 20,
  },
  verseCard: {
    maxWidth: 300,
  },
  verseText: {
    fontSize: 15,
    textAlign: 'center',
    lineHeight: 24,
  },
  verseRef: {
    fontSize: 13,
    marginTop: 8,
    textAlign: 'center',
  },

  // Sheet
  sheet: {
    flex: 1,
    paddingHorizontal: 24,
    paddingTop: 8,
    paddingBottom: 32,
  },

  // Forgot / Register links
  forgotWrap: {
    alignSelf: 'flex-end',
    minHeight: 44,
    justifyContent: 'center',
    marginTop: -8,
    marginBottom: 8,
  },
  forgotText: {
    fontSize: 15,
    fontWeight: '500',
  },
  registerWrap: {
    alignItems: 'center',
    paddingVertical: 12,
  },
  registerText: {
    fontSize: 15,
  },

  // Primary button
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

  // Divider
  divider: {
    flexDirection: 'row',
    alignItems: 'center',
    marginVertical: 20,
    gap: 12,
  },
  dividerLine: { flex: 1, height: 1 },
  dividerText: { fontSize: 13 },

  // Google
  googleBtn: {
    borderWidth: 1,
    borderColor: GOOGLE_BUTTON_STROKE,
    backgroundColor: GOOGLE_BUTTON_FILL,
    paddingVertical: 14,
    borderRadius: Radii.lg,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
  },
  googleLogo: {
    width: GOOGLE_LOGO_SIZE,
    height: GOOGLE_LOGO_SIZE,
  },
  googleText: {
    fontSize: 16,
    fontWeight: '500',
    color: GOOGLE_BUTTON_TEXT,
  },

  // Apple
  appleBtn: {
    width: '100%',
    height: 48,
    marginTop: 12,
  },

  // Guest
  guestBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderRadius: Radii.lg,
    padding: 16,
    borderWidth: 1,
  },
  guestLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    flex: 1,
  },
  guestBody: { flex: 1 },
  guestTitle: { fontSize: 15, fontWeight: '500' },
  guestSub: { fontSize: 13, marginTop: 4 },
  supportLink: { alignItems: 'center', paddingVertical: 16, marginTop: 4 },
  supportText: { fontSize: 15, textAlign: 'center' },
});
