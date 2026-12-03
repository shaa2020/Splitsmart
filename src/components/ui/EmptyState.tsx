import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { radii, spacing, useTheme } from '@/theme';

import { Icon, type IconName } from './Icon';
import { Text } from './Text';

export function EmptyState({ icon, title, message, children }: { icon: IconName; title: string; message: string; children?: ReactNode }) {
  const { colors } = useTheme();
  return (
    <View style={styles.base}>
      <View style={[styles.iconWrap, { backgroundColor: colors.accentSoft }]}>
        <Icon name={icon} size={28} color={colors.onAccentSoft} />
      </View>
      <Text variant="title3" align="center">
        {title}
      </Text>
      <Text variant="callout" tone="muted" align="center" style={styles.message}>
        {message}
      </Text>
      {children ? <View style={styles.actions}>{children}</View> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  base: { alignItems: 'center', paddingVertical: spacing.xxxl, paddingHorizontal: spacing.xl, gap: spacing.sm },
  iconWrap: { width: 64, height: 64, borderRadius: radii.xl, alignItems: 'center', justifyContent: 'center', marginBottom: spacing.sm },
  message: { maxWidth: 360 },
  actions: { marginTop: spacing.lg, gap: spacing.sm, alignSelf: 'stretch', alignItems: 'center' },
});
