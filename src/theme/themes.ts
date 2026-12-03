import { palette } from './tokens';

export interface ThemeColors {
  background: string;
  surface: string;
  surfaceMuted: string;
  surfaceRaised: string;
  /** Deep navy surface used for hero cards in both modes. */
  surfaceHero: string;
  border: string;
  borderStrong: string;
  text: string;
  textMuted: string;
  textSubtle: string;
  textOnHero: string;
  textOnHeroMuted: string;
  /** Main call-to-action fill. */
  primary: string;
  onPrimary: string;
  accent: string;
  accentSoft: string;
  onAccentSoft: string;
  positive: string;
  negative: string;
  negativeSoft: string;
  warning: string;
  warningSoft: string;
  info: string;
  infoSoft: string;
  focus: string;
  overlay: string;
  shadow: string;
}

export interface Theme {
  scheme: 'light' | 'dark';
  colors: ThemeColors;
}

export const lightTheme: Theme = {
  scheme: 'light',
  colors: {
    background: palette.slate[50],
    surface: palette.slate[0],
    surfaceMuted: palette.slate[100],
    surfaceRaised: palette.slate[0],
    surfaceHero: palette.navy[900],
    border: palette.slate[200],
    borderStrong: palette.slate[300],
    text: palette.navy[950],
    textMuted: palette.slate[600],
    textSubtle: palette.slate[500],
    textOnHero: palette.slate[0],
    textOnHeroMuted: '#AAB6D3',
    primary: palette.navy[900],
    onPrimary: palette.slate[0],
    accent: palette.green[500],
    accentSoft: palette.green[50],
    onAccentSoft: palette.green[700],
    positive: palette.green[600],
    negative: palette.red[600],
    negativeSoft: palette.red[50],
    warning: palette.amber[600],
    warningSoft: palette.amber[50],
    info: palette.blue[500],
    infoSoft: palette.blue[50],
    focus: palette.green[500],
    overlay: 'rgba(4, 10, 28, 0.55)',
    shadow: '#0B1533',
  },
};

export const darkTheme: Theme = {
  scheme: 'dark',
  colors: {
    background: palette.navy[950],
    surface: palette.navy[900],
    surfaceMuted: palette.navy[850],
    surfaceRaised: palette.navy[850],
    surfaceHero: palette.navy[800],
    border: '#1C2A55',
    borderStrong: '#2A3B6E',
    text: palette.slate[0],
    textMuted: '#B4BFD8',
    textSubtle: '#8391B0',
    textOnHero: palette.slate[0],
    textOnHeroMuted: '#AAB6D3',
    primary: palette.green[400],
    onPrimary: palette.navy[950],
    accent: palette.green[400],
    accentSoft: 'rgba(47, 209, 134, 0.14)',
    onAccentSoft: palette.green[300],
    positive: palette.green[400],
    negative: palette.red[400],
    negativeSoft: 'rgba(249, 112, 102, 0.14)',
    warning: palette.amber[400],
    warningSoft: 'rgba(253, 176, 34, 0.14)',
    info: '#8AA9FF',
    infoSoft: 'rgba(76, 125, 255, 0.16)',
    focus: palette.green[400],
    overlay: 'rgba(0, 0, 0, 0.6)',
    shadow: '#000000',
  },
};
