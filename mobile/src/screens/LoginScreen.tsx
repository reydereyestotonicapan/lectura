import React, { useState, useRef, useEffect } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  Alert,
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
import { useTheme, Radii } from '../theme';
import Icon from '../components/ui/Icon';
import { emailLogin, firebaseLogin } from '../api/auth';
import { firebaseAuth } from '../firebase';
import { AuthStackParamList } from '../navigation/types';
import { openSupportChat, SUPPORT_LABEL } from '../services/support';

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

export default function LoginScreen({ navigation }: Props) {
  const { colors } = useTheme();
  const { signIn, enterGuestMode } = useAuth();
  const [isLoading, setIsLoading] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [emailFocused, setEmailFocused] = useState(false);
  const [passwordFocused, setPasswordFocused] = useState(false);
  const [appleAvailable, setAppleAvailable] = useState(false);
  const passwordRef = useRef<TextInput>(null);

  useEffect(() => {
    AppleAuthentication.isAvailableAsync().then(setAppleAvailable);
  }, []);

  const handleEmailLogin = async () => {
    if (!email.trim() || !password.trim()) {
      setError('Por favor ingresa tu correo y contraseña');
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
      Alert.alert('No disponible', 'Google Sign-In requiere un build de desarrollo.');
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
        Alert.alert('Error', 'No se pudo iniciar sesión con Google. Inténtalo de nuevo.');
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
        Alert.alert('Error', 'No se pudo iniciar sesión con Apple. Inténtalo de nuevo.');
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
      Alert.alert('Error', 'No se pudo iniciar sesión con Apple. Inténtalo de nuevo.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={[styles.root, { backgroundColor: colors.goldDeep }]}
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
          />
          <Text style={[styles.heroTitle, { color: colors.textPrimary }]}>gRafé</Text>
          <View style={styles.verseCard}>
            <Text style={[styles.verseText, { color: colors.textSecondary }]}>
              "Toda la Escritura es inspirada por Dios, y útil para enseñar, para redargüir, para corregir, para instruir en justicia."
            </Text>
            <Text style={[styles.verseRef, { color: colors.textMuted }]}>2 Timoteo 3:16</Text>
          </View>
        </View>

        {/* Form sheet */}
        <View style={[styles.sheet, { backgroundColor: colors.background }]}>
          <Text style={[styles.sheetTitle, { color: colors.textPrimary }]}>Iniciar sesión</Text>

          {/* Email input */}
          <View style={[styles.inputWrap, { backgroundColor: colors.surface, borderColor: emailFocused ? colors.gold : colors.border }, ]}>
            <TextInput
              style={[styles.input, { color: colors.textPrimary }]}
              placeholder="Correo electrónico"
              placeholderTextColor={colors.textMuted}
              keyboardType="email-address"
              autoCapitalize="none"
              autoCorrect={false}
              returnKeyType="next"
              blurOnSubmit={false}
              onSubmitEditing={() => passwordRef.current?.focus()}
              value={email}
              onChangeText={setEmail}
              onFocus={() => setEmailFocused(true)}
              onBlur={() => setEmailFocused(false)}
            />
          </View>

          {/* Password input */}
          <View style={[styles.inputWrap, { backgroundColor: colors.surface, borderColor: passwordFocused ? colors.gold : colors.border }, ]}>
            <TextInput
              ref={passwordRef}
              style={[styles.input, { color: colors.textPrimary }]}
              placeholder="Contraseña"
              placeholderTextColor={colors.textMuted}
              secureTextEntry
              autoCapitalize="none"
              autoCorrect={false}
              returnKeyType="done"
              onSubmitEditing={handleEmailLogin}
              value={password}
              onChangeText={setPassword}
              onFocus={() => setPasswordFocused(true)}
              onBlur={() => setPasswordFocused(false)}
            />
          </View>

          {/* Forgot password */}
          <TouchableOpacity
            style={styles.forgotWrap}
            onPress={() => navigation.navigate('ForgotPassword')}
            activeOpacity={0.7}
          >
            <Text style={[styles.forgotText, { color: colors.primary }]}>¿Olvidaste tu contraseña?</Text>
          </TouchableOpacity>

          {error ? (
            <View style={[styles.errorBadge, { backgroundColor: colors.errorBg, borderColor: colors.errorBorder }]}>
              <Text style={[styles.errorText, { color: colors.error }]}>{error}</Text>
            </View>
          ) : null}

          {/* Primary login button */}
          <TouchableOpacity
            style={[styles.primaryBtn, isLoading && styles.btnDisabled]}
            onPress={handleEmailLogin}
            disabled={isLoading}
            activeOpacity={0.88}
          >
            <View style={[styles.primaryGradient, { backgroundColor: isLoading ? colors.textDisabled : colors.primary }]}>
              {isLoading ? (
                <ActivityIndicator color={colors.textInverse} />
              ) : (
                <Text style={[styles.primaryText, { color: colors.textInverse }]}>Iniciar sesión</Text>
              )}
            </View>
          </TouchableOpacity>

          {/* Create account link */}
          <TouchableOpacity
            style={styles.registerWrap}
            onPress={() => navigation.navigate('Register')}
            activeOpacity={0.7}
          >
            <Text style={[styles.registerText, { color: colors.textMuted }]}>
              ¿No tienes cuenta?{' '}
              <Text style={{ color: colors.primary, fontWeight: '500' }}>Crear cuenta</Text>
            </Text>
          </TouchableOpacity>

          {/* Divider */}
          <View style={styles.divider}>
            <View style={[styles.dividerLine, { backgroundColor: colors.border }]} />
            <Text style={[styles.dividerText, { color: colors.textMuted }]}>o continúa con</Text>
            <View style={[styles.dividerLine, { backgroundColor: colors.border }]} />
          </View>

          {/* Google */}
          <TouchableOpacity
            style={[styles.googleBtn, { backgroundColor: colors.surface, borderColor: colors.border }, isLoading && styles.btnDisabled]}
            onPress={handleGoogleSignIn}
            disabled={isLoading}
            activeOpacity={0.85}
          >
            <Text style={styles.googleIcon}>G</Text>
            <Text style={[styles.googleText, { color: colors.textPrimary }]}>Continuar con Google</Text>
          </TouchableOpacity>

          {/* Apple */}
          {appleAvailable && (
            <AppleAuthentication.AppleAuthenticationButton
              buttonType={AppleAuthentication.AppleAuthenticationButtonType.SIGN_IN}
              buttonStyle={AppleAuthentication.AppleAuthenticationButtonStyle.BLACK}
              cornerRadius={Radii.lg}
              style={styles.appleBtn}
              onPress={handleAppleSignIn}
            />
          )}

          {/* Guest option */}
          <View style={[styles.guestSep, { backgroundColor: colors.border }]} />
          <TouchableOpacity style={[styles.guestBtn, { backgroundColor: colors.surface, borderColor: colors.border }]} onPress={enterGuestMode} activeOpacity={0.8}>
            <View style={styles.guestLeft}>
              <Icon name="eye" color={colors.textSecondary} />
              <View>
                <Text style={[styles.guestTitle, { color: colors.primary }]}>Explorar como invitado</Text>
                <Text style={[styles.guestSub, { color: colors.textMuted }]}>Ve la lectura y preguntas de hoy · Sin cuenta</Text>
              </View>
            </View>
            <Icon name="chevron-right" size={16} color={colors.textMuted} />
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
    paddingTop: 64,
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
  sheetTitle: {
    fontSize: 22,
    fontWeight: '600',
    marginBottom: 24,
  },

  // Inputs
  inputWrap: {
    borderWidth: 1,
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

  // Forgot / Register links
  forgotWrap: {
    alignSelf: 'flex-end',
    marginBottom: 4,
    paddingVertical: 4,
  },
  forgotText: {
    fontSize: 13,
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
    paddingVertical: 16,
    borderRadius: Radii.lg,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  googleIcon: {
    fontSize: 17,
    fontWeight: '600',
    color: '#4285F4',
  },
  googleText: {
    fontSize: 15,
    fontWeight: '500',
  },

  // Apple
  appleBtn: {
    width: '100%',
    height: 48,
    marginTop: 12,
  },

  // Guest
  guestSep: { height: 1, marginVertical: 20 },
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
  guestTitle: { fontSize: 15, fontWeight: '500' },
  guestSub: { fontSize: 13, marginTop: 4 },
  supportLink: { alignItems: 'center', paddingVertical: 16, marginTop: 4 },
  supportText: { fontSize: 15, textAlign: 'center' },
});
