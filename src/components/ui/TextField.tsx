import { forwardRef, useState, type ComponentRef } from 'react';
import { StyleSheet, TextInput, View, type TextInputProps } from 'react-native';

import { fontFamilies, radii, spacing, useTheme } from '@/theme';

import { Text } from './Text';

export interface TextFieldProps extends Omit<TextInputProps, 'style'> {
  label: string;
  hint?: string;
  error?: string | null;
  prefix?: string;
  /** Larger, display-style input for money amounts. */
  large?: boolean;
}

export const TextField = forwardRef<ComponentRef<typeof TextInput>, TextFieldProps>(function TextField(
  { label, hint, error, prefix, large, onFocus, onBlur, ...rest },
  ref,
) {
  const { colors } = useTheme();
  const [focused, setFocused] = useState(false);
  const borderColor = error ? colors.negative : focused ? colors.focus : colors.border;

  return (
    <View style={styles.wrapper}>
      <Text variant="captionStrong" tone="muted">
        {label}
      </Text>
      <View
        style={[
          styles.field,
          { backgroundColor: colors.surface, borderColor, minHeight: large ? 68 : 52 },
          focused && { borderWidth: 2, paddingHorizontal: spacing.lg - 1 },
        ]}>
        {prefix ? (
          <Text variant={large ? 'title2' : 'bodyStrong'} tone="subtle">
            {prefix}
          </Text>
        ) : null}
        <TextInput
          ref={ref}
          accessibilityLabel={label}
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
              fontFamily: large ? fontFamilies.displayExtraBold : fontFamilies.body,
              fontSize: large ? 28 : 16,
            },
          ]}
          {...rest}
        />
      </View>
      {error ? (
        <Text variant="caption" tone="negative" accessibilityLiveRegion="polite">
          {error}
        </Text>
      ) : hint ? (
        <Text variant="caption" tone="subtle">
          {hint}
        </Text>
      ) : null}
    </View>
  );
});

const styles = StyleSheet.create({
  wrapper: { gap: spacing.xs + 2 },
  field: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    borderWidth: 1,
    borderRadius: radii.md,
    paddingHorizontal: spacing.lg,
  },
  input: { flex: 1, minWidth: 0, paddingVertical: spacing.md, outlineStyle: 'none' } as never,
});
