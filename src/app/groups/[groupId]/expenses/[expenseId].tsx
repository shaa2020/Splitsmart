import { router, useLocalSearchParams } from 'expo-router';
import Stack from 'expo-router/stack';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Avatar, Badge, Banner, Button, Card, Chip, EmptyState, Icon, Screen, Text } from '@/components/ui';
import { computeReceiptSplit, formatMoney, itemTotal } from '@/domain';
import { GroupNotFound, useGroupDetails, useGroups, useLiveGroup } from '@/features/groups';
import { ClaimItemCard } from '@/features/receipts/components/ClaimItemCard';
import { formatRelativeDay } from '@/lib/dates';
import { spacing, useTheme } from '@/theme';

const METHOD_LABEL = { equal: 'Split equally', exact: 'Exact amounts', shares: 'By shares', itemized: 'By items' } as const;

export default function ExpenseDetailScreen() {
  const { groupId, expenseId } = useLocalSearchParams<{ groupId: string; expenseId: string }>();
  const details = useGroupDetails(groupId);
  const { deleteExpense, setClaim } = useGroups();
  const { colors } = useTheme();
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [chooserId, setChooserId] = useState<string | null>(null);
  useLiveGroup(details?.group.id, !!details?.group.remote);

  if (!details) return <GroupNotFound />;
  const { group, memberName, meId } = details;
  const expense = details.expenses.find((e) => e.id === expenseId);
  if (!expense) {
    return (
      <Screen>
        <EmptyState icon="receipt-outline" title="Expense not found" message="It may have been deleted.">
          <Button label="Back to group" onPress={() => router.replace({ pathname: '/groups/[groupId]', params: { groupId: group.id } })} />
        </EmptyState>
      </Screen>
    );
  }

  const receiptSplit = expense.receipt ? computeReceiptSplit(expense.receipt, group.members.map((m) => m.id)) : null;
  const openItems = receiptSplit?.unclaimedItemIds.length ?? 0;
  const isRemote = !!group.remote;
  // Online: everyone picks their own items; whoever added the bill can pick for anyone.
  const canPickForOthers = !isRemote || !!expense.createdByMe;
  const activeId = canPickForOthers ? (chooserId ?? meId) : meId;
  const canDelete = !isRemote || !!expense.createdByMe || group.remote?.role === 'owner';

  const toggle = (itemId: string, claimed: boolean, memberId = activeId) => {
    setActionError(null);
    setClaim(expense.id, itemId, memberId, claimed).catch((e: unknown) =>
      setActionError(e instanceof Error ? e.message : 'Could not update the bill.'),
    );
  };

  return (
    <>
      <Stack.Screen options={{ title: expense.description }} />
      <Screen narrow>
        <Card variant="hero" padding="xxl" style={styles.hero}>
          <Badge label={METHOD_LABEL[expense.splitMethod]} tone="neutral" />
          <Text variant="title2" tone="onHero">
            {expense.description}
          </Text>
          <Text variant="display" tone="onHero" numeric>
            {formatMoney(expense.amount, expense.currency)}
          </Text>
          <Text variant="callout" tone="onHeroMuted">
            Paid by {memberName(expense.paidBy)} · {formatRelativeDay(expense.createdAt)}
          </Text>
        </Card>

        {actionError ? <Banner tone="warning" icon="cloud-offline-outline" title="Not saved" message={actionError} /> : null}

        {expense.receipt && receiptSplit && isRemote ? (
          <View style={styles.section}>
            <Card padding="lg" style={styles.section}>
              <Text variant="bodyStrong">{activeId === meId ? 'Tap everything you had' : `Picking for ${memberName(activeId)}`}</Text>
              <Text variant="caption" tone="muted">
                Shared dishes are split between everyone who taps them. Add-ons go with their dish. Changes show up on everyone&apos;s phone.
              </Text>
              {canPickForOthers ? (
                <View style={styles.chips}>
                  {group.members.map((m) => (
                    <Chip
                      key={m.id}
                      label={m.id === meId ? `${m.name} (you)` : m.name}
                      selected={m.id === activeId}
                      onPress={() => setChooserId(m.id)}
                      leading={<Avatar name={m.name} seed={m.id} size={22} />}
                    />
                  ))}
                </View>
              ) : null}
            </Card>
            {openItems > 0 ? (
              <Banner
                tone="warning"
                title={`${openItems} item${openItems > 1 ? 's' : ''} nobody has picked yet`}
                message={`Until someone picks them, they count towards ${memberName(expense.paidBy)}, who paid.`}
              />
            ) : (
              <Banner tone="positive" title="Every item has been picked" />
            )}
            {expense.receipt.items.map((item) => (
              <ClaimItemCard
                key={item.id}
                item={item}
                currency={expense.currency}
                members={group.members}
                activeMemberId={activeId}
                shares={receiptSplit.itemShares[item.id] ?? []}
                onToggle={() => toggle(item.id, !item.claimedBy.includes(activeId))}
                onEveryone={
                  canPickForOthers
                    ? () => {
                        const all = item.claimedBy.length === group.members.length;
                        for (const m of group.members) toggle(item.id, !all, m.id);
                      }
                    : undefined
                }
              />
            ))}
          </View>
        ) : null}

        {expense.receipt && receiptSplit ? (
          <Card padding="lg" style={styles.section}>
            <Text variant="bodyStrong">{isRemote ? 'Bill' : 'Items'}</Text>
            {(isRemote ? [] : expense.receipt.items).map((item) => (
              <View key={item.id} style={styles.item}>
                <View style={styles.spread}>
                  <Text variant="callout" style={styles.flex}>
                    {item.quantity > 1 ? `${item.quantity}× ` : ''}
                    {item.name}
                  </Text>
                  <Text variant="callout" numeric>
                    {formatMoney(itemTotal(item), expense.currency)}
                  </Text>
                </View>
                {item.addOns.map((a) => (
                  <View key={a.id} style={styles.addOn}>
                    <Icon name="return-down-forward" size={14} color={colors.textSubtle} />
                    <Text variant="caption" tone="muted" style={styles.flex}>
                      {a.name}
                    </Text>
                    <Text variant="caption" tone="muted" numeric>
                      {a.price === 0 ? 'free' : `+${formatMoney(a.price, expense.currency)}`}
                    </Text>
                  </View>
                ))}
                <Text variant="caption" tone="subtle">
                  {item.claimedBy.length === group.members.length ? 'Everyone' : item.claimedBy.map(memberName).join(', ')}
                </Text>
              </View>
            ))}
            {isRemote ? null : <View style={[styles.divider, { backgroundColor: colors.border }]} />}
            {(
              [
                ['Subtotal', receiptSplit.subtotal],
                ['Tax', receiptSplit.tax],
                ['Service charge', receiptSplit.serviceCharge],
                ['Tip', receiptSplit.tip],
                ['Discount', -receiptSplit.discount],
              ] as const
            )
              .filter(([label, v]) => label === 'Subtotal' || v !== 0)
              .map(([label, v]) => (
                <View key={label} style={styles.spread}>
                  <Text variant="caption" tone="muted">
                    {label}
                  </Text>
                  <Text variant="caption" numeric>
                    {v < 0 ? '−' : ''}
                    {formatMoney(Math.abs(v), expense.currency)}
                  </Text>
                </View>
              ))}
          </Card>
        ) : null}

        <Card padding="lg" style={styles.section}>
          <Text variant="bodyStrong">Who owes what</Text>
          {expense.shares.map((s) => {
            const person = openItems === 0 ? receiptSplit?.people.find((p) => p.memberId === s.memberId) : undefined;
            return (
              <View key={s.memberId} style={styles.person}>
                <Avatar name={memberName(s.memberId)} seed={s.memberId} size={32} />
                <View style={styles.flex}>
                  <Text variant="callout">
                    {memberName(s.memberId)}
                    {s.memberId === meId && isRemote ? ' (you)' : ''}
                  </Text>
                  {person && person.extras !== 0 ? (
                    <Text variant="caption" tone="subtle" numeric>
                      Items {formatMoney(person.items, expense.currency)} · {person.extras > 0 ? 'charges +' : 'discount −'}
                      {formatMoney(Math.abs(person.extras), expense.currency)}
                    </Text>
                  ) : null}
                </View>
                <Text variant="bodyStrong" numeric>
                  {formatMoney(s.amount, expense.currency)}
                </Text>
              </View>
            );
          })}
        </Card>

        {!canDelete ? null : confirmDelete ? (
          <Card variant="muted" padding="lg" style={styles.section}>
            <Text variant="captionStrong">Delete this expense? Balances will be recalculated.</Text>
            <View style={styles.buttons}>
              <Button label="Cancel" variant="secondary" size="sm" onPress={() => setConfirmDelete(false)} />
              <Button
                label="Delete expense"
                variant="danger"
                size="sm"
                onPress={() => {
                  deleteExpense(expense.id)
                    .then(() => (router.canGoBack() ? router.back() : router.replace({ pathname: '/groups/[groupId]', params: { groupId: group.id } })))
                    .catch((e: unknown) => {
                      setConfirmDelete(false);
                      setActionError(e instanceof Error ? e.message : 'Could not delete the bill.');
                    });
                }}
              />
            </View>
          </Card>
        ) : (
          <Button label="Delete expense" icon="trash-outline" variant="ghost" size="sm" style={styles.center} onPress={() => setConfirmDelete(true)} />
        )}
      </Screen>
    </>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  hero: { gap: spacing.sm },
  section: { gap: spacing.md },
  item: { gap: spacing.xs },
  spread: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: spacing.md },
  addOn: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs, paddingLeft: spacing.xs },
  divider: { height: StyleSheet.hairlineWidth },
  person: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  buttons: { flexDirection: 'row', gap: spacing.sm },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  center: { alignSelf: 'center' },
});
