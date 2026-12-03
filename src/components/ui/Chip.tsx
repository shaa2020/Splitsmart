import type { ReactNode } from 'react';
import { Pressable, StyleSheet } from 'react-native';

import { radii, spacing, useTheme } from '@/theme';

import { Icon } from './Icon';
import { Text } from './Text';

export interface ChipProps {
  label: string;
  selected?: boolean;
  onPress?: () => void;
  leading?: ReactNode;
  accessibilityRole?: 'radio' | 'checkbox' | 'button';
  testID?: string;
}

/** Selectable pill used for pickers (payer, currency, participants). */
export function Chip({ label, selected, onPress, leading, accessibilityRole = 'radio', testID }: ChipProps) {
  const { colors } = useTheme();
  return (
    <Pressable
      testID={testID}
      onPress={onPress}
      accessibilityRole={accessibilityRole}
      accessibilityState={accessibilityRole === 'button' ? undefined : { checked: !!selected, selected: !!selected }}
      accessibilityLabel={label}
      style={({ pressed }) => [
        styles.base,
        {
          backgroundColor: selected ? colors.primary : colors.surface,
          borderColor: selected ? colors.primary : colors.border,
          opacity: pressed ? 0.8 : 1,
        },
      ]}>
      {leading}
      <Text variant="captionStrong" style={{ color: selected ? colors.onPrimary : colors.text }}>
        {label}
      </Text>
      {selected && accessibilityRole === 'checkbox' ? <Icon name="checkmark" size={14} color={colors.onPrimary} /> : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs + 2,
    minHeight: 40,
    paddingHorizontal: spacing.md + 2,
    borderRadius: radii.pill,
    borderWidth: 1,
  },
});
