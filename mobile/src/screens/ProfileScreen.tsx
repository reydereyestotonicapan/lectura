import React, { useEffect, useState } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, ScrollView, Modal, Alert } from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import Constants from 'expo-constants';
import client from '../api/client';
import { useAuth } from '../auth/AuthContext';
import { useTheme, Radii, Spacing } from '../theme';
import Icon, { IconName } from '../components/ui/Icon';
import { ApiUser } from '../types/api';
import { AccountStackParamList } from '../navigation/types';
import LoadingState from '../components/LoadingState';
import AnimatedFade from '../components/ui/AnimatedFade';
import { openSupportChat, SUPPORT_LABEL } from '../services/support';
import { ONBOARDING_MENU_LABEL } from '../constants/onboarding';
import OnboardingScreen from './OnboardingScreen';

type Props = NativeStackScreenProps<AccountStackParamList, 'Profile'>;

function initials(name?: string) {
  if (!name) return '?';
  return name
    .split(' ')
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() ?? '')
    .join('');
}

function MenuItem({ icon, label, onPress, destructive, colors }: { icon: IconName; label: string; onPress: () => void; destructive?: boolean; colors: ReturnType<typeof useTheme>['colors'] }) {
  return (
    <TouchableOpacity style={styles.menuItem} onPress={onPress} activeOpacity={0.75}>
      <View style={styles.menuIcon}>
        <Icon name={icon} color={destructive ? colors.error : colors.textSecondary} />
      </View>
      <Text style={[styles.menuLabel, { color: destructive ? colors.error : colors.textPrimary }]}>{label}</Text>
      <Icon name="chevron-right" size={16} color={colors.textMuted} />
    </TouchableOpacity>
  );
}

export default function ProfileScreen({ navigation }: Props) {
  const { signOut, user, setUser } = useAuth();
  const { colors } = useTheme();
  const [isLoading, setIsLoading] = useState(!user);
  const [isIntroOpen, setIsIntroOpen] = useState(false);

  useEffect(() => {
    if (user) return;
    client.get('/profile').then(({ data }) => {
      setUser(data as ApiUser);
    }).finally(() => setIsLoading(false));
  }, []);

  // One tap used to sign out at once; getting back in needs the password or
  // the Google/Apple account, so ask first.
  const confirmSignOut = () => {
    Alert.alert(
      '¿Cerrar sesión?',
      'Para volver a entrar necesitarás tu correo y contraseña, o tu cuenta de Google o Apple.',
      [
        { text: 'Cancelar', style: 'cancel' },
        { text: 'Cerrar sesión', style: 'destructive', onPress: signOut },
      ]
    );
  };

  if (isLoading) return <LoadingState />;

  const dynamicStyles = createDynamicStyles(colors);

  return (
    <ScrollView style={dynamicStyles.root} showsVerticalScrollIndicator={false}>
      {/* Avatar hero */}
      <AnimatedFade>
        <View style={[styles.hero, { backgroundColor: colors.surface, borderBottomWidth: 1, borderBottomColor: colors.border }]}>
          <View style={[styles.avatar, { backgroundColor: colors.goldFaint, borderColor: colors.goldLight }]}>
            <Text style={[styles.avatarText, { color: colors.primary }]}>{initials(user?.name)}</Text>
          </View>
          <Text style={[styles.name, { color: colors.textPrimary }]}>{user?.name}</Text>
          <Text style={[styles.email, { color: colors.textSecondary }]}>{user?.email}</Text>
          <Text style={[styles.version, { color: colors.textMuted }]}>gRafé v{Constants.expoConfig?.version ?? '1.0.0'}</Text>
        </View>
      </AnimatedFade>

      {/* Menu */}
      <AnimatedFade delay={100} style={styles.menuSection}>
        <Text style={[styles.menuTitle, { color: colors.textMuted }]}>Cuenta</Text>
        <View style={[dynamicStyles.menuCard]}>
          <MenuItem
            icon="settings"
            label="Configuración"
            onPress={() => navigation.navigate('Settings')}
            colors={colors}
          />
          <View style={[styles.menuDivider, { backgroundColor: colors.border }]} />
          <MenuItem
            icon="log-out"
            label="Cerrar sesión"
            onPress={confirmSignOut}
            destructive
            colors={colors}
          />
        </View>
      </AnimatedFade>

      {/* Help */}
      <AnimatedFade delay={140} style={styles.menuSection}>
        <Text style={[styles.menuTitle, { color: colors.textMuted }]}>Ayuda</Text>
        <View style={[dynamicStyles.menuCard]}>
          <MenuItem
            icon="message-circle"
            label={SUPPORT_LABEL}
            onPress={() => openSupportChat(user?.email)}
            colors={colors}
          />
          <View style={[styles.menuDivider, { backgroundColor: colors.border }]} />
          <MenuItem
            icon="info"
            label={ONBOARDING_MENU_LABEL}
            onPress={() => setIsIntroOpen(true)}
            colors={colors}
          />
        </View>
      </AnimatedFade>

      {/* Full-screen modal so the tab bar doesn't show under the intro */}
      <Modal
        visible={isIntroOpen}
        animationType="slide"
        statusBarTranslucent
        onRequestClose={() => setIsIntroOpen(false)}
      >
        <OnboardingScreen onFinish={() => setIsIntroOpen(false)} />
      </Modal>

      {/* App info */}
      <AnimatedFade delay={180} style={styles.footer}>
        <Text style={[styles.footerText, { color: colors.textMuted }]}>Iglesia de Dios Pentecostés del Rey de Reyes</Text>
        <Text style={[styles.footerVerse, { color: colors.textMuted }]}>"Tu palabra es lámpara a mis pies" — Salmo 119:105</Text>
      </AnimatedFade>
    </ScrollView>
  );
}

const createDynamicStyles = (colors: ReturnType<typeof useTheme>['colors']) =>
  StyleSheet.create({
    root: { flex: 1, backgroundColor: colors.background },
    menuCard: {
      backgroundColor: colors.surface,
      borderRadius: Radii.lg,
      borderWidth: 1,
      borderColor: colors.border,
      overflow: 'hidden',
    },
  });

const styles = StyleSheet.create({
  // Hero
  hero: {
    alignItems: 'center',
    paddingTop: 40,
    paddingBottom: 32,
    paddingHorizontal: Spacing.xl,
  },
  avatar: {
    width: 72,
    height: 72,
    borderRadius: 36,
    borderWidth: 1,
    marginBottom: 16,
    justifyContent: 'center',
    alignItems: 'center',
  },
  avatarText: {
    fontSize: 22,
    fontWeight: '500',
  },
  name: {
    fontSize: 22,
    fontWeight: '600',
    marginBottom: 4,
  },
  email: {
    fontSize: 15,
  },
  version: {
    fontSize: 12,
    marginTop: 8,
    fontVariant: ['tabular-nums'],
  },

  // Menu
  menuSection: {
    marginHorizontal: Spacing.base,
    marginTop: 24,
  },
  menuTitle: {
    fontSize: 13,
    marginBottom: 8,
    marginLeft: 4,
  },
  menuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 16,
    paddingHorizontal: 16,
    gap: 12,
  },
  menuIcon: {
    width: 20,
    justifyContent: 'center',
    alignItems: 'center',
  },
  menuLabel: {
    flex: 1,
    fontSize: 15,
  },
  menuDivider: {
    height: 1,
    marginLeft: 48,
  },

  // Footer
  footer: {
    alignItems: 'center',
    paddingHorizontal: Spacing.xl,
    paddingVertical: 32,
    marginTop: 8,
  },
  footerText: {
    fontSize: 12,
    textAlign: 'center',
    marginBottom: 4,
  },
  footerVerse: {
    fontSize: 12,
    textAlign: 'center',
  },
});
