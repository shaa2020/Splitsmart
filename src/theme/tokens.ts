/**
 * SplitSmart design tokens.
 *
 * Raw palette values live here. Components should never read the palette
 * directly — they consume semantic tokens from `useTheme()` so light and dark
 * modes stay consistent.
 */

export const palette = {
  navy: {
    950: '#040A1C',
    900: '#081230',
    850: '#0C1A3F',
    800: '#11224F',
    700: '#1A2F66',
    600: '#2A4280',
    500: '#3D5799',
  },
  green: {
    50: '#E9FBF2',
    100: '#C9F4DE',
    300: '#5FE0A2',
    400: '#2FD186',
    500: '#12B76A',
    600: '#079455',
    700: '#067647',
  },
  slate: {
    0: '#FFFFFF',
    25: '#FBFCFE',
    50: '#F5F7FB',
    100: '#EDF1F7',
    200: '#E1E7F0',
    300: '#C8D1DF',
    400: '#98A3B8',
    500: '#68748C',
    600: '#4A5570',
    700: '#333D55',
    800: '#1F2840',
    900: '#111830',
  },
  red: { 50: '#FEF1F0', 400: '#F97066', 500: '#F04438', 600: '#D92D20' },
  amber: { 50: '#FFF8EB', 400: '#FDB022', 500: '#F79009', 600: '#DC6803' },
  blue: { 50: '#EEF4FF', 500: '#4C7DFF' },
} as const;

export const spacing = {
  none: 0,
  xxs: 2,
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
  xxxl: 32,
  huge: 48,
} as const;

export const radii = {
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 28,
  pill: 999,
} as const;

/** Font family names as registered with expo-font in the root layout. */
export const fontFamilies = {
  displayBold: 'Manrope_700Bold',
  displayExtraBold: 'Manrope_800ExtraBold',
  displaySemiBold: 'Manrope_600SemiBold',
  body: 'Inter_400Regular',
  bodyMedium: 'Inter_500Medium',
  bodySemiBold: 'Inter_600SemiBold',
  bodyBold: 'Inter_700Bold',
} as const;

export const typography = {
  display: { fontFamily: fontFamilies.displayExtraBold, fontSize: 36, lineHeight: 42, letterSpacing: -0.8 },
  title1: { fontFamily: fontFamilies.displayExtraBold, fontSize: 28, lineHeight: 34, letterSpacing: -0.5 },
  title2: { fontFamily: fontFamilies.displayBold, fontSize: 22, lineHeight: 28, letterSpacing: -0.3 },
  title3: { fontFamily: fontFamilies.displayBold, fontSize: 18, lineHeight: 24, letterSpacing: -0.2 },
  body: { fontFamily: fontFamilies.body, fontSize: 16, lineHeight: 24 },
  bodyStrong: { fontFamily: fontFamilies.bodySemiBold, fontSize: 16, lineHeight: 24 },
  callout: { fontFamily: fontFamilies.bodyMedium, fontSize: 15, lineHeight: 22 },
  caption: { fontFamily: fontFamilies.body, fontSize: 13, lineHeight: 18 },
  captionStrong: { fontFamily: fontFamilies.bodySemiBold, fontSize: 13, lineHeight: 18 },
  overline: {
    fontFamily: fontFamilies.bodySemiBold,
    fontSize: 12,
    lineHeight: 16,
    letterSpacing: 0.8,
    textTransform: 'uppercase',
  },
} as const;

export type TypographyVariant = keyof typeof typography;

export const breakpoints = {
  tablet: 768,
  desktop: 1100,
} as const;

/** Maximum width of the main content column on large screens. */
export const maxContentWidth = 1120;
