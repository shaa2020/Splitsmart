import { router } from 'expo-router';
import Stack from 'expo-router/stack';

import { Button, EmptyState, Screen } from '@/components/ui';

export default function NotFoundScreen() {
  return (
    <>
      <Stack.Screen options={{ title: 'Not found' }} />
      <Screen>
        <EmptyState icon="compass-outline" title="Page not found" message="The page you're looking for doesn't exist.">
          <Button label="Back to home" onPress={() => router.replace('/')} />
        </EmptyState>
      </Screen>
    </>
  );
}
