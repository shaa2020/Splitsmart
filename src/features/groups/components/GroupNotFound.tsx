import { router } from 'expo-router';

import { Button, EmptyState, Screen } from '@/components/ui';

export function GroupNotFound() {
  return (
    <Screen>
      <EmptyState
        icon="help-circle-outline"
        title="Group not found"
        message="This group doesn't exist on this device. It may have been deleted, or it was created on another device (sync isn't available yet).">
        <Button label="Go to groups" onPress={() => router.replace('/groups')} />
      </EmptyState>
    </Screen>
  );
}
