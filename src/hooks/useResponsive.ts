import { useWindowDimensions } from 'react-native';

import { breakpoints } from '@/theme';

export function useResponsive() {
  const { width } = useWindowDimensions();
  const isDesktop = width >= breakpoints.desktop;
  const isTablet = width >= breakpoints.tablet;
  return {
    width,
    isPhone: !isTablet,
    isTablet,
    isDesktop,
    /** Horizontal page padding for the current size. */
    gutter: isDesktop ? 40 : isTablet ? 28 : 20,
  };
}
