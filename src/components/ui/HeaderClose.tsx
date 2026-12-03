import { router } from 'expo-router';

import { IconButton } from './IconButton';

/** Close button for modal screens. Falls back to home when there's no history (e.g. a refreshed web page). */
export function HeaderClose() {
  return (
    <IconButton
      icon="close"
      label="Close"
      size={36}
      onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))}
    />
  );
}
