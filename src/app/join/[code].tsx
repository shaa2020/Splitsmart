import { router, useLocalSearchParams } from 'expo-router';

import { Button, Card, EmptyState, Screen } from '@/components/ui';
import { useGroups } from '@/features/groups';

/**
 * Landing page for scanned invite links. Accepting invites requires the
 * backend, so this screen is honest about that instead of faking a join.
 */
export default function JoinGroupScreen() {
  const { code } = useLocalSearchParams<{ code: string }>();
  const { state } = useGroups();
  const localGroup = state.groups.find((g) => g.inviteCode === code);

  return (
    <Screen narrow>
      <Card>
        {localGroup ? (
          <EmptyState icon="people" title={`${localGroup.emoji} ${localGroup.name}`} message="This group already lives on this device.">
            <Button label="Open group" onPress={() => router.replace({ pathname: '/groups/[groupId]', params: { groupId: localGroup.id } })} />
          </EmptyState>
        ) : (
          <EmptyState
            icon="link-outline"
            title="Joining groups is coming soon"
            message={`You opened invite code ${code ?? ''}. Joining someone else's group needs accounts and sync, which aren't available yet. Ask the organiser to add you by name for now.`}>
            <Button label="Go to SplitSmart" onPress={() => router.replace('/')} />
          </EmptyState>
        )}
      </Card>
    </Screen>
  );
}
