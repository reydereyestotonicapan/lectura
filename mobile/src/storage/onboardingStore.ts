import * as SecureStore from 'expo-secure-store';

const ONBOARDING_SEEN_KEY = 'onboarding_seen';

export async function hasSeenOnboarding(): Promise<boolean> {
  try {
    return (await SecureStore.getItemAsync(ONBOARDING_SEEN_KEY)) === 'true';
  } catch {
    // If storage fails, don't block the user behind the intro.
    return true;
  }
}

export async function markOnboardingSeen(): Promise<void> {
  try {
    await SecureStore.setItemAsync(ONBOARDING_SEEN_KEY, 'true');
  } catch {
    // Worst case the intro shows again on the next launch.
  }
}
