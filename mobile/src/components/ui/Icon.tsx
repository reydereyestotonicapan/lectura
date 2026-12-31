import React from 'react';
import { StyleProp, TextStyle } from 'react-native';
import Feather from '@expo/vector-icons/Feather';
import { useTheme } from '../../theme';

export type IconName = React.ComponentProps<typeof Feather>['name'];

interface Props {
  name: IconName;
  /** 18 by default; 16 inside dense rows, 22 only for the tab bar. */
  size?: number;
  /** Defaults to the secondary text role. Icons never get their own hue. */
  color?: string;
  style?: StyleProp<TextStyle>;
}

/** The app's single line icon set (Feather). Use this instead of emoji. */
export default function Icon({ name, size = 18, color, style }: Props) {
  const { colors } = useTheme();
  return <Feather name={name} size={size} color={color ?? colors.textSecondary} style={style} />;
}
