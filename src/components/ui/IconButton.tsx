import { Pressable, StyleSheet } from 'react-native';

import { radii, useTheme } from '@/theme';

import { Icon, type IconName } from './Icon';

export interface IconButtonProps {
  icon: IconName;
  label: string;
  onPress?: () => void;
  tone?: 'default' | 'onHero';
  size?: number;
}

export function IconButton({ icon, label, onPress, tone = 'default', size = 44 }: IconButtonProps) {
  const { colors } = useTheme();
  const onHero = tone === 'onHero';
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={6}
      style={({ pressed }) => [
        styles.base,
        {
          width: size,
          height: size,
          backgroundColor: onHero ? 'rgba(255,255,255,0.12)' : colors.surface,
          borderColor: onHero ? 'rgba(255,255,255,0.16)' : colors.border,
          opacity: pressed ? 0.75 : 1,
        },
      ]}>
      <Icon name={icon} size={size * 0.45} color={onHero ? colors.textOnHero : colors.text} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: { borderRadius: radii.pill, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
});
