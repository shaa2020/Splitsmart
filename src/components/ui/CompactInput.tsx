import { useState } from 'react';
import { StyleSheet, TextInput, type StyleProp, type TextInputProps, type ViewStyle } from 'react-native';

import { fontFamilies, radii, spacing, useTheme } from '@/theme';

export interface CompactInputProps extends Omit<TextInputProps, 'style'> {
  /** Required: compact inputs have no visible label. */
  accessibilityLabel: string;
  invalid?: boolean;
  align?: 'left' | 'right';
  style?: StyleProp<ViewStyle>;
}

/** Small bordered input for dense editors such as receipt line items. */
export function CompactInput({ invalid, align = 'left', style, onFocus, onBlur, ...rest }: CompactInputProps) {
  const { colors } = useTheme();
  const [focused, setFocused] = useState(false);
  return (
    <TextInput
      placeholderTextColor={colors.textSubtle}
      onFocus={(e) => {
        setFocused(true);
        onFocus?.(e);
      }}
      onBlur={(e) => {
        setFocused(false);
        onBlur?.(e);
      }}
      style={[
        styles.input,
        {
          color: colors.text,
          backgroundColor: colors.surface,
          borderColor: invalid ? colors.negative : focused ? colors.focus : colors.border,
          textAlign: align,
        },
        style,
      ]}
      {...rest}
    />
  );
}

const styles = StyleSheet.create({
  input: {
    minHeight: 42,
    minWidth: 0,
    borderWidth: 1,
    borderRadius: radii.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    fontFamily: fontFamilies.body,
    fontSize: 15,
    outlineStyle: 'none',
  } as never,
});
