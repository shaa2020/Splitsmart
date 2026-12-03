import type { ReactNode } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useResponsive } from '@/hooks/useResponsive';
import { maxContentWidth, spacing, useTheme } from '@/theme';

export interface ScreenProps {
  children: ReactNode;
  /** Pinned footer, e.g. a primary action. Stays above the keyboard. */
  footer?: ReactNode;
  /** Add top safe-area padding (for screens without a navigation header). */
  edgeTop?: boolean;
  /** Narrower column for forms. */
  narrow?: boolean;
  contentStyle?: StyleProp<ViewStyle>;
  testID?: string;
}

export function Screen({ children, footer, edgeTop, narrow, contentStyle, testID }: ScreenProps) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const { gutter } = useResponsive();
  const width = narrow ? 640 : maxContentWidth;

  return (
    <KeyboardAvoidingView
      style={[styles.flex, { backgroundColor: colors.background }]}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      keyboardVerticalOffset={Platform.OS === 'ios' ? 64 : 0}>
      <ScrollView
        testID={testID}
        style={styles.flex}
        keyboardShouldPersistTaps="handled"
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={{
          paddingTop: (edgeTop ? insets.top : 0) + spacing.lg,
          paddingBottom: footer ? spacing.xl : insets.bottom + spacing.huge,
          paddingHorizontal: gutter,
        }}>
        <View style={[styles.column, { maxWidth: width }, contentStyle]}>{children}</View>
      </ScrollView>
      {footer ? (
        <View
          style={[
            styles.footer,
            {
              paddingBottom: insets.bottom + spacing.md,
              paddingHorizontal: gutter,
              backgroundColor: colors.background,
              borderTopColor: colors.border,
            },
          ]}>
          <View style={[styles.column, { maxWidth: width }]}>{footer}</View>
        </View>
      ) : null}
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  column: { width: '100%', alignSelf: 'center', gap: spacing.xxl },
  footer: { paddingTop: spacing.md, borderTopWidth: StyleSheet.hairlineWidth },
});
