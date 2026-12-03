import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { Icon, Text } from '@/components/ui';
import { formatMoney, type Expense, type Group, type Settlement } from '@/domain';
import { formatRelativeDay } from '@/lib/dates';
import { radii, spacing, useTheme } from '@/theme';

import { currentMemberId } from '../state';

function nameOf(group: Group, id: string) {
  return group.members.find((m) => m.id === id)?.name ?? 'Former member';
}

export function ExpenseRow({ expense, group, showGroup }: { expense: Expense; group: Group; showGroup?: boolean }) {
  const { colors } = useTheme();
  const payer = nameOf(group, expense.paidBy);
  const meId = currentMemberId(group);
  const myShare = expense.shares.find((s) => s.memberId === meId)?.amount ?? 0;
  const iPaid = expense.paidBy === meId;
  const myImpact = (iPaid ? expense.amount : 0) - myShare;

  return (
    <Pressable
      style={({ pressed }) => [styles.row, pressed && { opacity: 0.7 }]}
      onPress={() => router.push({ pathname: '/groups/[groupId]/expenses/[expenseId]', params: { groupId: group.id, expenseId: expense.id } })}
      accessibilityRole="button"
      accessibilityLabel={`${expense.description}, ${formatMoney(expense.amount, expense.currency)}, paid by ${payer}. Open details`}>
      <View style={[styles.icon, { backgroundColor: colors.surfaceMuted }]}>
        <Icon name={expense.receipt ? 'list-outline' : 'receipt-outline'} size={18} color={colors.textMuted} />
      </View>
      <View style={styles.body}>
        <Text variant="callout" numberOfLines={1}>
          {expense.description}
        </Text>
        <Text variant="caption" tone="subtle" numberOfLines={1}>
          {showGroup ? `${group.emoji} ${group.name} · ` : ''}
          {payer} paid {formatMoney(expense.amount, expense.currency)}
          {expense.receipt ? ` · ${expense.receipt.items.length} items` : ''} · {formatRelativeDay(expense.createdAt)}
        </Text>
      </View>
      <View style={styles.amount}>
        {myImpact === 0 ? (
          <Text variant="caption" tone="subtle">
            Not involved
          </Text>
        ) : (
          <>
            <Text variant="caption" tone="subtle">
              {myImpact > 0 ? 'You lent' : 'You borrowed'}
            </Text>
            <Text variant="captionStrong" tone={myImpact > 0 ? 'positive' : 'negative'} numeric>
              {formatMoney(Math.abs(myImpact), expense.currency)}
            </Text>
          </>
        )}
      </View>
    </Pressable>
  );
}

export function SettlementRow({ settlement, group, showGroup }: { settlement: Settlement; group: Group; showGroup?: boolean }) {
  const { colors } = useTheme();
  const from = nameOf(group, settlement.fromMemberId);
  const to = nameOf(group, settlement.toMemberId);
  return (
    <View style={styles.row} accessible accessibilityLabel={`${from} paid ${to} ${formatMoney(settlement.amount, settlement.currency)}, recorded manually`}>
      <View style={[styles.icon, { backgroundColor: colors.accentSoft }]}>
        <Icon name="swap-horizontal" size={18} color={colors.onAccentSoft} />
      </View>
      <View style={styles.body}>
        <Text variant="callout" numberOfLines={1}>
          {from} paid {to}
        </Text>
        <Text variant="caption" tone="subtle" numberOfLines={1}>
          {showGroup ? `${group.emoji} ${group.name} · ` : ''}Recorded manually · {formatRelativeDay(settlement.createdAt)}
        </Text>
      </View>
      <Text variant="captionStrong" numeric>
        {formatMoney(settlement.amount, settlement.currency)}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingVertical: spacing.md },
  icon: { width: 40, height: 40, borderRadius: radii.md, alignItems: 'center', justifyContent: 'center' },
  body: { flex: 1, gap: 2, minWidth: 0 },
  amount: { alignItems: 'flex-end', gap: 2 },
});
