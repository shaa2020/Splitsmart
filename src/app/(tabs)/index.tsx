import { router } from 'expo-router';
import { useMemo } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { Badge, Button, Card, EmptyState, Icon, IconButton, Screen, SectionHeader, Text, type IconName } from '@/components/ui';
import { formatMoney } from '@/domain';
import {
  ExpenseRow,
  GroupCard,
  SettlementRow,
  selectCurrencyTotals,
  selectGroupSummaries,
  selectRecentActivity,
  useGroups,
  type CurrencyTotals,
} from '@/features/groups';
import { useResponsive } from '@/hooks/useResponsive';
import { greetingFor } from '@/lib/dates';
import { palette, radii, spacing, useTheme } from '@/theme';

type GroupIntent = 'split' | 'settle' | 'receipt';

export default function HomeScreen() {
  const { state, loadSampleGroup } = useGroups();
  const { isTablet, isDesktop } = useResponsive();
  const summaries = useMemo(() => selectGroupSummaries(state), [state]);
  const totals = useMemo(() => selectCurrencyTotals(summaries), [summaries]);
  const activity = useMemo(() => selectRecentActivity(state, 6), [state]);
  const hasGroups = summaries.length > 0;

  /** Actions that need a group: go straight there if there's only one, otherwise let the user pick. */
  const startGroupAction = (intent: GroupIntent) => {
    if (!hasGroups) return router.push('/groups/new');
    if (summaries.length === 1) {
      const groupId = summaries[0].group.id;
      const pathname = intent === 'split' ? '/groups/[groupId]/split' : intent === 'settle' ? '/groups/[groupId]/settle' : '/groups/[groupId]/receipt';
      return router.push({ pathname, params: { groupId } });
    }
    router.push({ pathname: '/groups', params: { intent } });
  };

  return (
    <Screen edgeTop>
      <View style={styles.header}>
        <View style={styles.headerText}>
          <Text variant="callout" tone="muted">
            {greetingFor()}
          </Text>
          <Text variant={isTablet ? 'display' : 'title1'} accessibilityRole="header">
            Your money, split smart
          </Text>
        </View>
        {!isDesktop ? <IconButton icon="add" label="Create a group" onPress={() => router.push('/groups/new')} /> : null}
      </View>

      <BalanceHero totals={totals} hasGroups={hasGroups} />

      <View style={[styles.actions, isTablet && styles.actionsWide]}>
        <QuickAction icon="add-circle" label="New group" onPress={() => router.push('/groups/new')} />
        <QuickAction icon="receipt" label="Split a bill" onPress={() => startGroupAction('split')} />
        <QuickAction icon="list" label="Itemize bill" onPress={() => startGroupAction('receipt')} />
        <QuickAction icon="swap-horizontal" label="Settle up" onPress={() => startGroupAction('settle')} />
      </View>

      {hasGroups ? (
        <View style={[styles.columns, isDesktop && styles.columnsWide]}>
          <View style={[styles.column, isDesktop && { flex: 3 }]}>
            <SectionHeader title="Your groups" actionLabel="See all" onAction={() => router.push('/groups')} />
            <View style={styles.list}>
              {summaries.slice(0, 4).map((s) => (
                <GroupCard key={s.group.id} summary={s} />
              ))}
            </View>
          </View>
          <View style={[styles.column, isDesktop && { flex: 2 }]}>
            <SectionHeader title="Recent activity" />
            <Card padding="lg" style={styles.activityCard}>
              {activity.length === 0 ? (
                <Text variant="callout" tone="muted" style={styles.activityEmpty}>
                  No expenses yet. Split your first bill to see it here.
                </Text>
              ) : (
                activity.map((item) =>
                  item.kind === 'expense' ? (
                    <ExpenseRow key={item.id} expense={item.expense} group={item.group} showGroup />
                  ) : (
                    <SettlementRow key={item.id} settlement={item.settlement} group={item.group} showGroup />
                  ),
                )
              )}
            </Card>
          </View>
        </View>
      ) : (
        <Card>
          <EmptyState
            icon="people"
            title="Start your first group"
            message="Create a group for a trip, a shared flat or a dinner. Add people, log bills in any currency and see who owes what.">
            <Button label="Create a group" icon="add" onPress={() => router.push('/groups/new')} />
            <Button
              label="Explore a sample group"
              variant="ghost"
              onPress={() => {
                const id = loadSampleGroup();
                router.push({ pathname: '/groups/[groupId]', params: { groupId: id } });
              }}
            />
          </EmptyState>
        </Card>
      )}
    </Screen>
  );
}

function BalanceHero({ totals, hasGroups }: { totals: CurrencyTotals[]; hasGroups: boolean }) {
  const primary = totals[0];
  const others = totals.slice(1);
  const net = primary?.net ?? 0;
  const currency = primary?.currency ?? 'USD';

  return (
    <Card variant="hero" padding="xxl" style={styles.hero}>
      <View style={styles.heroGlow} pointerEvents="none" />
      <View style={styles.heroTop}>
        <Text variant="overline" tone="onHeroMuted">
          Net balance
        </Text>
        <Badge label="On this device" icon="phone-portrait-outline" tone="neutral" />
      </View>
      <Text variant="display" tone="onHero" numeric style={styles.heroAmount} testID="net-balance">
        {hasGroups ? formatMoney(net, currency, { signed: true }) : formatMoney(0, currency)}
      </Text>
      <Text variant="callout" tone="onHeroMuted">
        {!hasGroups
          ? 'Create a group to start tracking shared expenses.'
          : net > 0
            ? 'Overall, friends owe you money.'
            : net < 0
              ? 'Overall, you owe your friends.'
              : "You're all square."}
      </Text>

      {primary ? (
        <View style={styles.heroStats}>
          <HeroStat label="You're owed" value={formatMoney(primary.owedToMe, currency)} dot={palette.green[400]} />
          <View style={styles.heroDivider} />
          <HeroStat label="You owe" value={formatMoney(primary.iOwe, currency)} dot={palette.red[400]} />
        </View>
      ) : null}

      {others.length > 0 ? (
        <View style={styles.otherCurrencies}>
          <Text variant="caption" tone="onHeroMuted">
            Other currencies (not converted):
          </Text>
          <View style={styles.otherRow}>
            {others.map((t) => (
              <View key={t.currency} style={styles.currencyPill}>
                <Text variant="captionStrong" tone="onHero" numeric>
                  {formatMoney(t.net, t.currency, { signed: true })}
                </Text>
              </View>
            ))}
          </View>
        </View>
      ) : null}
    </Card>
  );
}

function HeroStat({ label, value, dot }: { label: string; value: string; dot: string }) {
  return (
    <View style={styles.heroStat}>
      <View style={styles.heroStatLabel}>
        <View style={[styles.dot, { backgroundColor: dot }]} />
        <Text variant="caption" tone="onHeroMuted">
          {label}
        </Text>
      </View>
      <Text variant="title3" tone="onHero" numeric>
        {value}
      </Text>
    </View>
  );
}

function QuickAction({ icon, label, onPress }: { icon: IconName; label: string; onPress: () => void }) {
  const { colors } = useTheme();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={({ pressed }) => [
        styles.quickAction,
        { backgroundColor: colors.surface, borderColor: colors.border, opacity: pressed ? 0.8 : 1 },
      ]}>
      <View style={[styles.quickIcon, { backgroundColor: colors.accentSoft }]}>
        <Icon name={icon} size={22} color={colors.onAccentSoft} />
      </View>
      <Text variant="captionStrong" align="center" numberOfLines={1}>
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.lg },
  headerText: { flex: 1, gap: spacing.xs },
  hero: { gap: spacing.sm, position: 'relative' },
  heroGlow: {
    position: 'absolute',
    width: 260,
    height: 260,
    borderRadius: 130,
    right: -90,
    top: -110,
    backgroundColor: palette.green[500],
    opacity: 0.16,
  },
  heroTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  heroAmount: { marginTop: spacing.xs },
  heroStats: {
    flexDirection: 'row',
    marginTop: spacing.lg,
    paddingTop: spacing.lg,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: 'rgba(255,255,255,0.16)',
  },
  heroStat: { flex: 1, gap: spacing.xs },
  heroStatLabel: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs + 2 },
  heroDivider: { width: StyleSheet.hairlineWidth, backgroundColor: 'rgba(255,255,255,0.16)', marginHorizontal: spacing.lg },
  dot: { width: 8, height: 8, borderRadius: 4 },
  otherCurrencies: { marginTop: spacing.md, gap: spacing.sm },
  otherRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  currencyPill: { paddingHorizontal: spacing.md, paddingVertical: spacing.xs + 2, borderRadius: radii.pill, backgroundColor: 'rgba(255,255,255,0.1)' },
  actions: { flexDirection: 'row', gap: spacing.sm },
  actionsWide: { gap: spacing.lg },
  quickAction: {
    flex: 1,
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.lg,
    paddingHorizontal: spacing.xs,
    borderRadius: radii.lg,
    borderWidth: 1,
  },
  quickIcon: { width: 44, height: 44, borderRadius: radii.md, alignItems: 'center', justifyContent: 'center' },
  columns: { gap: spacing.xxl },
  columnsWide: { flexDirection: 'row', alignItems: 'flex-start' },
  column: { minWidth: 0 },
  list: { gap: spacing.md },
  activityCard: { paddingVertical: spacing.xs },
  activityEmpty: { paddingVertical: spacing.lg },
});
