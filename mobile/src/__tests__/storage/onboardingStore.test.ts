import * as SecureStore from 'expo-secure-store';
import { hasSeenOnboarding, markOnboardingSeen } from '../../storage/onboardingStore';
import { ONBOARDING_SLIDES } from '../../constants/onboarding';

jest.mock('expo-secure-store', () => {
  const store: Record<string, string> = {};
  return {
    getItemAsync: jest.fn(async (key: string) => store[key] ?? null),
    setItemAsync: jest.fn(async (key: string, value: string) => {
      store[key] = value;
    }),
  };
});

describe('onboardingStore', () => {
  it('is unseen until marked as seen', async () => {
    expect(await hasSeenOnboarding()).toBe(false);
    await markOnboardingSeen();
    expect(await hasSeenOnboarding()).toBe(true);
  });

  it('does not block the user when storage fails', async () => {
    (SecureStore.getItemAsync as jest.Mock).mockRejectedValueOnce(new Error('unavailable'));
    expect(await hasSeenOnboarding()).toBe(true);
  });
});

describe('ONBOARDING_SLIDES', () => {
  it('has four slides with unique keys', () => {
    expect(ONBOARDING_SLIDES).toHaveLength(4);
    expect(new Set(ONBOARDING_SLIDES.map((slide) => slide.key)).size).toBe(4);
  });
});
