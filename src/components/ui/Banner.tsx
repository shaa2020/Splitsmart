import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { radii, spacing, useTheme } from '@/theme';

import { Icon, type IconName } from './Icon';
import { Text } from './Text';

export interface BannerProps {
  title: string;
  message?: string;
  tone?: 'info' | 'warning' | 'positive';
  icon?: IconName;
  action?: ReactNode;
}

/** Inline notice. Used to be explicit about what is and isn't live yet. */
export function Banner({ title, message, tone = 'info', icon, action }: BannerProps) {
  const { colors } = useTheme();
  const map = {
    info: { bg: colors.infoSoft, fg: colors.info, icon: 'information-circle' as IconName },
    warning: { bg: colors.warningSoft, fg: colors.warning, icon: 'alert-circle' as IconName },
    positive: { bg: colors.accentSoft, fg: colors.onAccentSoft, icon: 'checkmark-circle' as IconName },
  }[tone];
  return (
    <View style={[styles.base, { backgroundColor: map.bg }]} accessibilityRole="summary">
      <Icon name={icon ?? map.icon} size={20} color={map.fg} />
      <View style={styles.body}>
        <Text variant="captionStrong">{title}</Text>
        {message ? (
          <Text variant="caption" tone="muted">
            {message}
          </Text>
        ) : null}
        {action}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  base: { flexDirection: 'row', gap: spacing.md, padding: spacing.lg, borderRadius: radii.lg, alignItems: 'flex-start' },
  body: { flex: 1, gap: spacing.xxs },
});
