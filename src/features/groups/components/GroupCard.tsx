import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { AvatarStack, Badge, Card, Icon, Text } from '@/components/ui';
import { spacing, useTheme } from '@/theme';

import type { GroupSummary } from '../selectors';
import { describeMyBalance } from './balanceCopy';
import { GroupEmoji } from './GroupEmoji';

export function GroupCard({ summary, onPress }: { summary: GroupSummary; onPress?: () => void }) {
  const { colors } = useTheme();
  const { group, myBalance } = summary;
  const balance = describeMyBalance(myBalance, group.currency);

  return (
    <Card
      padding="lg"
      onPress={onPress ?? (() => router.push({ pathname: '/groups/[groupId]', params: { groupId: group.id } }))}
      accessibilityLabel={`${group.name}. ${balance.label} ${balance.value}`}>
      <View style={styles.row}>
        <GroupEmoji emoji={group.emoji} />
        <View style={styles.body}>
          <Text variant="bodyStrong" numberOfLines={1}>
            {group.name}
          </Text>
          <View style={styles.metaRow}>
            <AvatarStack people={group.members} size={22} />
            <Text variant="caption" tone="subtle" numberOfLines={1} style={styles.flexShrink}>
              {group.members.length} {group.members.length === 1 ? 'member' : 'members'} · {group.currency}
            </Text>
            {group.isSample ? <Badge label="Sample" tone="info" /> : null}
          </View>
        </View>
        <View style={styles.amount}>
          <Text variant="caption" tone="subtle">
            {balance.label}
          </Text>
          <Text variant="bodyStrong" tone={balance.tone} numeric>
            {myBalance === 0 ? '—' : balance.value}
          </Text>
        </View>
        <Icon name="chevron-forward" size={18} color={colors.textSubtle} />
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  body: { flex: 1, gap: spacing.xs + 2, minWidth: 0 },
  flexShrink: { flexShrink: 1 },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  amount: { alignItems: 'flex-end', gap: 2 },
});
