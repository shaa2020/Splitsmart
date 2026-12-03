import { router, useLocalSearchParams } from 'expo-router';
import Stack from 'expo-router/stack';
import { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Avatar, AvatarStack, Badge, Button, Card, EmptyState, IconButton, Screen, SegmentedControl, Text, TextField } from '@/components/ui';
import { formatMoney } from '@/domain';
import {
  describeMyBalance,
  ExpenseRow,
  GroupEmoji,
  GroupNotFound,
  SettlementRow,
  useGroupDetails,
  useGroups,
  useLiveGroup,
  type GroupDetails,
} from '@/features/groups';
import { useResponsive } from '@/hooks/useResponsive';
import { palette, radii, spacing, useTheme } from '@/theme';

type Tab = 'activity' | 'balances' | 'members';

export default function GroupDetailsScreen() {
  const { groupId } = useLocalSearchParams<{ groupId: string }>();
  const details = useGroupDetails(groupId);
  const [tab, setTab] = useState<Tab>('activity');
  const { isDesktop } = useResponsive();
  useLiveGroup(details?.group.id, !!details?.group.remote);

  if (!details) return <GroupNotFound />;
  const { group } = details;

  return (
    <>
      <Stack.Screen options={{ title: group.name }} />
      <Screen>
        <GroupHero details={details} />
        <View style={[styles.layout, isDesktop && styles.layoutWide]}>
          <View style={[styles.main, isDesktop && { flex: 3 }]}>
            <SegmentedControl<Tab>
              accessibilityLabel="Group sections"
              value={tab}
              onChange={setTab}
              options={[
                { value: 'activity', label: 'Activity' },
                { value: 'balances', label: 'Balances' },
                { value: 'members', label: `Members (${group.members.length})` },
              ]}
            />
            {tab === 'activity' ? <ActivityList details={details} /> : null}
            {tab === 'balances' ? <BalancesList details={details} /> : null}
            {tab === 'members' ? <MembersList details={details} /> : null}
          </View>
        </View>
        {!group.remote || group.remote.role === 'owner' ? <DangerZone groupId={group.id} shared={!!group.remote} /> : null}
      </Screen>
    </>
  );
}

function GroupHero({ details }: { details: GroupDetails }) {
  const { group, myBalance, totalSpent } = details;
  const balance = describeMyBalance(myBalance, group.currency);
  const params = { groupId: group.id };

  return (
    <Card variant="hero" padding="xxl" style={styles.hero}>
      <View style={styles.heroGlow} pointerEvents="none" />
      <View style={styles.heroHead}>
        <GroupEmoji emoji={group.emoji} size={52} />
        <View style={styles.flex}>
          <View style={styles.row}>
            <Text variant="title2" tone="onHero" numberOfLines={2} style={styles.shrink}>
              {group.name}
            </Text>
            {group.isSample ? <Badge label="Sample" tone="info" /> : null}
            {group.remote ? <Badge label="Shared online" tone="positive" /> : null}
          </View>
          <View style={styles.row}>
            <AvatarStack people={group.members} size={22} ringColor={palette.navy[900]} />
            <Text variant="caption" tone="onHeroMuted">
              {group.members.length} members · {group.currency}
            </Text>
          </View>
        </View>
        <IconButton icon="qr-code-outline" label="Invite with QR code" tone="onHero" onPress={() => router.push({ pathname: '/groups/[groupId]/invite', params })} />
      </View>

      <View style={styles.heroStats}>
        <View style={styles.flex}>
          <Text variant="caption" tone="onHeroMuted">
            {balance.label}
          </Text>
          <Text
            variant="title1"
            numeric
            style={{ color: myBalance > 0 ? palette.green[300] : myBalance < 0 ? palette.red[400] : palette.slate[0] }}>
            {balance.value}
          </Text>
        </View>
        <View style={styles.alignEnd}>
          <Text variant="caption" tone="onHeroMuted">
            Total spent
          </Text>
          <Text variant="title3" tone="onHero" numeric>
            {formatMoney(totalSpent, group.currency)}
          </Text>
        </View>
      </View>

      <View style={styles.heroActions}>
        <Button label="Add expense" icon="add" variant="accent" style={styles.flex} onPress={() => router.push({ pathname: '/groups/[groupId]/split', params })} testID="add-expense" />
        <Button label="Settle up" icon="swap-horizontal" variant="onHero" style={styles.flex} onPress={() => router.push({ pathname: '/groups/[groupId]/settle', params })} />
      </View>
      <Button
        label="Split a receipt by items"
        icon="receipt-outline"
        variant="onHero"
        onPress={() => router.push({ pathname: '/groups/[groupId]/receipt', params })}
        testID="itemize-bill"
      />
    </Card>
  );
}

function ActivityList({ details }: { details: GroupDetails }) {
  const { group, expenses, settlements } = details;
  const items = useMemo(
    () =>
      [
        ...expenses.map((e) => ({ kind: 'expense' as const, id: e.id, createdAt: e.createdAt, expense: e })),
        ...settlements.map((s) => ({ kind: 'settlement' as const, id: s.id, createdAt: s.createdAt, settlement: s })),
      ].sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    [expenses, settlements],
  );

  if (items.length === 0) {
    return (
      <Card>
        <EmptyState icon="receipt-outline" title="No expenses yet" message="Add the first bill and SplitSmart will work out who owes what.">
          <Button label="Add expense" icon="add" onPress={() => router.push({ pathname: '/groups/[groupId]/split', params: { groupId: group.id } })} />
        </EmptyState>
      </Card>
    );
  }
  return (
    <Card padding="lg" style={styles.listCard}>
      {items.map((item) =>
        item.kind === 'expense' ? (
          <ExpenseRow key={item.id} expense={item.expense} group={group} />
        ) : (
          <SettlementRow key={item.id} settlement={item.settlement} group={group} />
        ),
      )}
    </Card>
  );
}

function BalancesList({ details }: { details: GroupDetails }) {
  const { colors } = useTheme();
  const { group, balances } = details;
  const max = Math.max(1, ...Object.values(balances).map(Math.abs));

  return (
    <Card padding="lg" style={styles.balancesCard}>
      {group.members.map((m) => {
        const value = balances[m.id] ?? 0;
        const tone = value > 0 ? 'positive' : value < 0 ? 'negative' : 'subtle';
        return (
          <View key={m.id} style={styles.balanceRow}>
            <Avatar name={m.name} seed={m.id} size={36} />
            <View style={styles.flex}>
              <View style={styles.spread}>
                <Text variant="callout">{m.name}</Text>
                <Text variant="captionStrong" tone={tone} numeric>
                  {value === 0 ? 'Settled' : formatMoney(value, group.currency, { signed: true })}
                </Text>
              </View>
              <View style={[styles.track, { backgroundColor: colors.surfaceMuted }]}>
                <View
                  style={[
                    styles.bar,
                    { width: `${(Math.abs(value) / max) * 100}%`, backgroundColor: value >= 0 ? colors.positive : colors.negative },
                  ]}
                />
              </View>
            </View>
          </View>
        );
      })}
      <Text variant="caption" tone="subtle">
        Positive means the group owes them; negative means they owe the group.
      </Text>
    </Card>
  );
}

function MembersList({ details }: { details: GroupDetails }) {
  const { addMember } = useGroups();
  const { group } = details;
  const [draft, setDraft] = useState('');
  const [error, setError] = useState<string | null>(null);
  const name = draft.trim();
  const duplicate = group.members.some((m) => m.name.toLowerCase() === name.toLowerCase());

  const submit = () => {
    if (!name || duplicate) return;
    setError(null);
    setDraft('');
    addMember(group.id, name).catch((e: unknown) => {
      setDraft(name);
      setError(e instanceof Error ? e.message : 'Could not add that person.');
    });
  };

  return (
    <Card padding="lg" style={styles.balancesCard}>
      {group.members.map((m) => (
        <View key={m.id} style={styles.memberRow}>
          <Avatar name={m.name} seed={m.id} size={36} />
          <Text variant="callout" style={styles.flex}>
            {m.name}
          </Text>
          {m.isCurrentUser ? (
            <Badge label="You" tone="positive" />
          ) : group.remote ? (
            <Badge label={m.joined ? 'Joined' : 'Not joined yet'} tone={m.joined ? 'info' : 'neutral'} />
          ) : (
            <Badge label="Added by you" />
          )}
        </View>
      ))}
      <View style={styles.addRow}>
        <View style={styles.flex}>
          <TextField
            label="Add someone"
            placeholder="Name"
            value={draft}
            onChangeText={setDraft}
            onSubmitEditing={submit}
            maxLength={40}
            error={name && duplicate ? 'Already in this group' : error}
          />
        </View>
        <Button label="Add" variant="secondary" onPress={submit} disabled={!name || duplicate} style={styles.addButton} />
      </View>
      <Button
        label="Invite with QR code"
        icon="qr-code-outline"
        variant="ghost"
        onPress={() => router.push({ pathname: '/groups/[groupId]/invite', params: { groupId: group.id } })}
      />
    </Card>
  );
}

function DangerZone({ groupId, shared }: { groupId: string; shared: boolean }) {
  const { deleteGroup } = useGroups();
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState<string | null>(null);
  if (!confirming) {
    return <Button label="Delete group" icon="trash-outline" variant="ghost" size="sm" style={styles.center} onPress={() => setConfirming(true)} />;
  }
  return (
    <Card variant="muted" padding="lg" style={styles.balancesCard}>
      <Text variant="captionStrong">
        {shared ? 'Delete this group and all its bills for everyone in it?' : 'Delete this group and all its expenses from this device?'}
      </Text>
      {error ? (
        <Text variant="caption" tone="negative">
          {error}
        </Text>
      ) : null}
      <View style={styles.row}>
        <Button label="Cancel" variant="secondary" size="sm" onPress={() => setConfirming(false)} />
        <Button
          label="Delete group"
          variant="danger"
          size="sm"
          onPress={() => {
            deleteGroup(groupId)
              .then(() => router.replace('/groups'))
              .catch((e: unknown) => setError(e instanceof Error ? e.message : 'Could not delete the group.'));
          }}
        />
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  shrink: { flexShrink: 1 },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, flexWrap: 'wrap' },
  spread: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.sm },
  alignEnd: { alignItems: 'flex-end' },
  center: { alignSelf: 'center' },
  hero: { gap: spacing.lg },
  heroGlow: { position: 'absolute', width: 220, height: 220, borderRadius: 110, right: -80, bottom: -120, backgroundColor: palette.green[500], opacity: 0.14 },
  heroHead: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  heroStats: { flexDirection: 'row', alignItems: 'flex-end', gap: spacing.lg },
  heroActions: { flexDirection: 'row', gap: spacing.sm },
  layout: { gap: spacing.xxl },
  layoutWide: { flexDirection: 'row' },
  main: { gap: spacing.lg, minWidth: 0, flex: 1 },
  listCard: { paddingVertical: spacing.xs },
  balancesCard: { gap: spacing.lg },
  balanceRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  track: { height: 6, borderRadius: radii.pill, marginTop: spacing.xs + 2, overflow: 'hidden' },
  bar: { height: 6, borderRadius: radii.pill },
  memberRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  addRow: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm },
  addButton: { marginTop: 24 },
});
