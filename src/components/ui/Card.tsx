import { Platform, Pressable, StyleSheet, View, type StyleProp, type ViewProps, type ViewStyle } from 'react-native';

import { radii, spacing, useTheme } from '@/theme';

export interface CardProps extends ViewProps {
  variant?: 'default' | 'muted' | 'hero' | 'outline';
  padding?: keyof typeof spacing;
  onPress?: () => void;
  accessibilityLabel?: string;
  style?: StyleProp<ViewStyle>;
}

export function Card({ variant = 'default', padding = 'xl', onPress, style, children, accessibilityLabel, ...rest }: CardProps) {
  const { colors, scheme } = useTheme();
  const variantStyle: ViewStyle = {
    default: { backgroundColor: colors.surface, borderColor: colors.border },
    muted: { backgroundColor: colors.surfaceMuted, borderColor: 'transparent' },
    hero: { backgroundColor: colors.surfaceHero, borderColor: scheme === 'dark' ? colors.borderStrong : 'transparent' },
    outline: { backgroundColor: 'transparent', borderColor: colors.border },
  }[variant];

  const shadow =
    variant === 'default' && scheme === 'light'
      ? Platform.select<ViewStyle>({
          web: { boxShadow: '0 1px 2px rgba(11,21,51,0.04), 0 8px 24px rgba(11,21,51,0.06)' } as ViewStyle,
          default: { shadowColor: colors.shadow, shadowOpacity: 0.06, shadowRadius: 16, shadowOffset: { width: 0, height: 6 }, elevation: 2 },
        })
      : undefined;

  const composed = [styles.base, variantStyle, shadow, { padding: spacing[padding] }, style];

  if (onPress) {
    return (
      <Pressable
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel}
        style={({ pressed }) => [...composed, pressed && { opacity: 0.9, transform: [{ scale: 0.99 }] }]}
        {...rest}>
        {children}
      </Pressable>
    );
  }
  return (
    <View style={composed} accessibilityLabel={accessibilityLabel} {...rest}>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  base: { borderRadius: radii.xl, borderWidth: 1, overflow: 'hidden' },
});
