import { StyleSheet, View } from 'react-native';

import { Text } from '@/components/ui';
import { radii, useTheme } from '@/theme';

export function GroupEmoji({ emoji, size = 48 }: { emoji: string; size?: number }) {
  const { colors } = useTheme();
  return (
    <View style={[styles.base, { width: size, height: size, borderRadius: size * 0.32, backgroundColor: colors.surfaceMuted }]}>
      <Text style={{ fontSize: size * 0.5, lineHeight: size * 0.62 }} accessible={false}>
        {emoji}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  base: { alignItems: 'center', justifyContent: 'center', borderRadius: radii.md },
});
