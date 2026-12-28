/**
 * Tests for ProfileScreen — sign out asks first.
 */
import React from 'react';
import { Alert } from 'react-native';
import { render, fireEvent, screen } from '@testing-library/react-native';
import ProfileScreen from '../../screens/ProfileScreen';
import { ThemeProvider } from '../../theme';

const mockSignOut = jest.fn();

jest.mock('../../auth/AuthContext', () => ({
  useAuth: () => ({
    signOut: mockSignOut,
    user: { id: 1, name: 'Usuario Prueba', email: 'prueba@example.com' },
    setUser: jest.fn(),
  }),
}));

jest.mock('../../api/client', () => ({ get: jest.fn() }));

jest.mock('../../components/ui/AnimatedFade', () => {
  const { View } = require('react-native');
  return ({ children, style }: any) => <View style={style}>{children}</View>;
});

const navigation = { navigate: jest.fn() } as any;
const route = { key: 'Profile', name: 'Profile' } as any;

const renderProfile = () =>
  render(
    <ThemeProvider>
      <ProfileScreen navigation={navigation} route={route} />
    </ThemeProvider>
  );

describe('ProfileScreen sign out', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('asks before signing out instead of signing out at once', async () => {
    const alertSpy = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
    renderProfile();

    fireEvent.press(await screen.findByText('Cerrar sesión'));

    expect(mockSignOut).not.toHaveBeenCalled();
    expect(alertSpy).toHaveBeenCalledWith('¿Cerrar sesión?', expect.any(String), expect.any(Array));
  });

  it('signs out only when the destructive option is chosen', async () => {
    const alertSpy = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
    renderProfile();
    fireEvent.press(await screen.findByText('Cerrar sesión'));

    const buttons = alertSpy.mock.calls[0][2] as { text: string; onPress?: () => void }[];
    buttons.find((b) => b.text === 'Cancelar')?.onPress?.();
    expect(mockSignOut).not.toHaveBeenCalled();

    buttons.find((b) => b.text === 'Cerrar sesión')?.onPress?.();
    expect(mockSignOut).toHaveBeenCalledTimes(1);
  });
});
