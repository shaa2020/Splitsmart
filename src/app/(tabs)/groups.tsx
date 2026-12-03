import { router, useLocalSearchParams } from 'expo-router';
import { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';

import { Banner, Button, Card, EmptyState, Screen, Text } from '@/components/ui';
import { GroupCard, selectGroupSummaries, useGroups } from '@/features/groups';
import { useResponsive } from '@/hooks/useResponsive';
import { spacing } from '@/theme';

const intents = {
  split: { title: 'Choose a group to split a bill in', pathname: '/groups/[groupId]/split' },
  settle: { title: 'Choose a group to settle up', pathname: '/groups/[groupId]/settle' },
  invite: { title: 'Choose a group to invite people to', pathname: '/groups/[groupId]/invite' },
  receipt: { title: 'Choose a group for this bill', pathname: '/groups/[groupId]/receipt' },
} as const;

type Intent = keyof typeof intents;

export default function GroupsScreen() {
  const { state, loadSampleGroup } = useGroups();
  const { intent: rawIntent } = useLocalSearchParams<{ intent?: string }>();
  const intent = rawIntent && rawIntent in intents ? (rawIntent as Intent) : null;
  const { isTablet } = useResponsive();
  const summaries = useMemo(() => selectGroupSummaries(state), [state]);

  return (
    <Screen edgeTop>
      <View style={styles.header}>
        <View style={styles.flex}>
          <Text variant={isTablet ? 'display' : 'title1'} accessibilityRole="header">
            Groups
          </Text>
          <Text variant="callout" tone="muted">
            {summaries.length === 0 ? 'No groups yet' : `${summaries.length} ${summaries.length === 1 ? 'group' : 'groups'} on this device`}
          </Text>
        </View>
        <Button label="New group" icon="add" size="sm" onPress={() => router.push('/groups/new')} />
      </View>

      {intent && summaries.length > 0 ? (
        <Banner
          title={intents[intent].title}
          icon="hand-left-outline"
          action={
            <Button label="Cancel" variant="ghost" size="sm" style={styles.cancel} onPress={() => router.setParams({ intent: undefined })} />
          }
        />
      ) : null}

      {summaries.length === 0 ? (
        <Card>
          <EmptyState icon="people-outline" title="No groups yet" message="Groups keep shared expenses together — one per trip, household or event.">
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
      ) : (
        <View style={[styles.grid, isTablet && styles.gridWide]}>
          {summaries.map((s) => (
            <View key={s.group.id} style={isTablet ? styles.gridItem : undefined}>
              <GroupCard
                summary={s}
                onPress={
                  intent
                    ? () => router.push({ pathname: intents[intent].pathname, params: { groupId: s.group.id } })
                    : undefined
                }
              />
            </View>
          ))}
        </View>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', gap: spacing.lg },
  flex: { flex: 1, gap: spacing.xs },
  cancel: { alignSelf: 'flex-start', marginLeft: -spacing.md, marginTop: spacing.xs },
  grid: { gap: spacing.md },
  gridWide: { flexDirection: 'row', flexWrap: 'wrap' },
  gridItem: { flexBasis: '48%', flexGrow: 1 },
});
