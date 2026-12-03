import { StyleSheet, View } from 'react-native';

import { fontFamilies, useTheme } from '@/theme';

import { Text } from './Text';

const AVATAR_COLORS = ['#12B76A', '#4C7DFF', '#F79009', '#E04F9E', '#7A5AF8', '#0BA5EC', '#EF6820', '#15B79E'];

export function initialsFor(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  const first = parts[0][0] ?? '';
  const last = parts.length > 1 ? (parts[parts.length - 1][0] ?? '') : '';
  return (first + last).toUpperCase();
}

function colorFor(seed: string): string {
  let hash = 0;
  for (let i = 0; i < seed.length; i++) hash = (hash * 31 + seed.charCodeAt(i)) | 0;
  return AVATAR_COLORS[Math.abs(hash) % AVATAR_COLORS.length];
}

export interface AvatarProps {
  name: string;
  seed?: string;
  size?: number;
  /** Ring colour, usually the surface behind the avatar (for stacks). */
  ringColor?: string;
}

export function Avatar({ name, seed, size = 36, ringColor }: AvatarProps) {
  return (
    <View
      accessibilityLabel={name}
      style={[
        styles.base,
        {
          width: size,
          height: size,
          borderRadius: size / 2,
          backgroundColor: colorFor(seed ?? name),
          borderWidth: ringColor ? 2 : 0,
          borderColor: ringColor,
        },
      ]}>
      <Text style={{ fontFamily: fontFamilies.bodySemiBold, fontSize: size * 0.38, color: '#FFFFFF' }}>
        {initialsFor(name)}
      </Text>
    </View>
  );
}

export function AvatarStack({ people, size = 28, max = 4, ringColor }: { people: { id: string; name: string }[]; size?: number; max?: number; ringColor?: string }) {
  const { colors } = useTheme();
  const shown = people.slice(0, max);
  const extra = people.length - shown.length;
  return (
    <View style={styles.stack} accessibilityLabel={`${people.length} members`}>
      {shown.map((p, i) => (
        <View key={p.id} style={{ marginLeft: i === 0 ? 0 : -size * 0.3 }}>
          <Avatar name={p.name} seed={p.id} size={size} ringColor={ringColor ?? colors.surface} />
        </View>
      ))}
      {extra > 0 ? (
        <View
          style={[
            styles.base,
            { width: size, height: size, borderRadius: size / 2, marginLeft: -size * 0.3, backgroundColor: colors.surfaceMuted, borderWidth: 2, borderColor: ringColor ?? colors.surface },
          ]}>
          <Text variant="captionStrong" tone="muted" style={{ fontSize: size * 0.36 }}>
            +{extra}
          </Text>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  base: { alignItems: 'center', justifyContent: 'center' },
  stack: { flexDirection: 'row', alignItems: 'center' },
});
