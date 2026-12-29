import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { useAuth } from '../auth/AuthContext';
import { hasSeenOnboarding, markOnboardingSeen } from '../storage/onboardingStore';
import OnboardingScreen from '../screens/OnboardingScreen';
import AuthStack from './AuthStack';
import AppTabs from './AppTabs';

export default function RootNavigator() {
  const { isAuthenticated, isGuest, isLoading } = useAuth();
  // null while the stored flag is being read.
  const [onboardingSeen, setOnboardingSeen] = useState<boolean | null>(null);

  useEffect(() => {
    hasSeenOnboarding().then(setOnboardingSeen);
  }, []);

  // Users who were already signed in before the intro existed never need it.
  useEffect(() => {
    if (isAuthenticated && onboardingSeen === false) {
      markOnboardingSeen();
      setOnboardingSeen(true);
    }
  }, [isAuthenticated, onboardingSeen]);

  const finishOnboarding = useCallback(() => {
    setOnboardingSeen(true);
    markOnboardingSeen();
  }, []);

  if (isLoading || onboardingSeen === null) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
        <ActivityIndicator size="large" />
      </View>
    );
  }

  // Guests get the tabs too (Hoy and Niños); AppTabs leaves out Cuenta for them.
  if (isAuthenticated || isGuest) return <AppTabs />;
  // First app open: show the intro before the login screen.
  if (!onboardingSeen) return <OnboardingScreen onFinish={finishOnboarding} />;
  return <AuthStack />;
}
