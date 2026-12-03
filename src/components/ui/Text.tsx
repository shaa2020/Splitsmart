import { Text as RNText, type TextProps as RNTextProps } from 'react-native';

import { typography, useTheme, type ThemeColors, type TypographyVariant } from '@/theme';

export type TextTone = 'default' | 'muted' | 'subtle' | 'positive' | 'negative' | 'accent' | 'onHero' | 'onHeroMuted' | 'onPrimary';

const toneToColor: Record<TextTone, keyof ThemeColors> = {
  default: 'text',
  muted: 'textMuted',
  subtle: 'textSubtle',
  positive: 'positive',
  negative: 'negative',
  accent: 'onAccentSoft',
  onHero: 'textOnHero',
  onHeroMuted: 'textOnHeroMuted',
  onPrimary: 'onPrimary',
};

export interface TextProps extends RNTextProps {
  variant?: TypographyVariant;
  tone?: TextTone;
  /** Use tabular figures so amounts line up. */
  numeric?: boolean;
  align?: 'left' | 'center' | 'right';
}

export function Text({ variant = 'body', tone = 'default', numeric, align, style, ...rest }: TextProps) {
  const { colors } = useTheme();
  return (
    <RNText
      {...rest}
      style={[
        typography[variant],
        { color: colors[toneToColor[tone]] },
        numeric && { fontVariant: ['tabular-nums'] },
        align && { textAlign: align },
        style,
      ]}
    />
  );
}
