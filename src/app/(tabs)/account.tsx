import Constants from 'expo-constants';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Avatar, Badge, Banner, Button, Card, Screen, SegmentedControl, Text, TextField } from '@/components/ui';
import { useGroups } from '@/features/groups';
import { useResponsive } from '@/hooks/useResponsive';
import { getBackendStatus } from '@/lib/supabase';
import { spacing, useThemeContext, type ThemePreference } from '@/theme';

export default function AccountScreen() {
  const { preference, setPreference } = useThemeContext();
  const { state, resetAll, storageError, online, setDisplayName } = useGroups();
  const [nameDraft, setNameDraft] = useState(online.displayName);
  const onlineGroups = state.groups.filter((g) => g.remote).length;
  const shownName = online.displayName || 'You';
  const { isTablet } = useResponsive();
  const [confirmReset, setConfirmReset] = useState(false);
  const backend = getBackendStatus();

  return (
    <Screen edgeTop narrow>
      <Text variant={isTablet ? 'display' : 'title1'} accessibilityRole="header">
        Account
      </Text>

      <Card>
        <View style={styles.profile}>
          <Avatar name={shownName} seed="me" size={56} />
          <View style={styles.flex}>
            <Text variant="title3">{shownName}</Text>
            <Text variant="caption" tone="muted">
              {online.userId
                ? `Guest account on this device · ${onlineGroups} shared group${onlineGroups === 1 ? '' : 's'}`
                : 'No account needed · groups you keep on this device stay here'}
            </Text>
          </View>
        </View>
      </Card>

      <View style={styles.section}>
        <Text variant="overline" tone="subtle">
          Appearance
        </Text>
        <SegmentedControl<ThemePreference>
          accessibilityLabel="Colour theme"
          value={preference}
          onChange={setPreference}
          options={[
            { value: 'system', label: 'System' },
            { value: 'light', label: 'Light' },
            { value: 'dark', label: 'Dark' },
          ]}
        />
      </View>

      <View style={styles.section}>
        <Text variant="overline" tone="subtle">
          Sync & accounts
        </Text>
        {online.available ? (
          <Card padding="lg" style={styles.statusCard}>
            <TextField
              label="Your name in new shared groups"
              placeholder="How friends know you"
              value={nameDraft}
              onChangeText={setNameDraft}
              onBlur={() => setDisplayName(nameDraft)}
              onSubmitEditing={() => setDisplayName(nameDraft)}
              maxLength={40}
              hint="Used when you create or join a group. Your name in existing groups doesn't change."
            />
            <Text variant="caption" tone="subtle">
              Shared groups belong to a guest account saved in this app. If you clear the app&apos;s data or switch phones you lose access to them — another member can add you again with the QR code.
            </Text>
          </Card>
        ) : null}
        {online.error ? <Banner tone="warning" icon="cloud-offline-outline" title="Couldn't refresh shared groups" message={online.error} /> : null}
        <Card padding="lg" style={styles.statusCard}>
          <View style={styles.statusRow}>
            <Text variant="bodyStrong">Supabase backend</Text>
            {backend.state === 'configured' ? (
              <Badge label="Configured" tone="info" />
            ) : backend.state === 'unsafe-key' ? (
              <Badge label="Unsafe key" tone="negative" />
            ) : (
              <Badge label="Not configured" tone="warning" />
            )}
          </View>
          <Text variant="caption" tone="muted">
            {backend.state === 'configured'
              ? 'Connected. Shared groups, QR joining and picking your own items are live; device-only groups stay on this phone.'
              : backend.state === 'unsafe-key'
                ? 'A secret key was provided. It has been ignored — use the publishable key instead and rotate the secret key in Supabase.'
                : `Add ${backend.missing.join(' and ')} to your environment to prepare for sign-in and sync. See the README.`}
          </Text>
        </Card>
        <Banner
          tone="info"
          title="Coming next"
          message="Email sign-in (to keep your groups when you change phones) and currency conversion arrive in upcoming phases."
        />
      </View>

      <View style={styles.section}>
        <Text variant="overline" tone="subtle">
          Data on this device
        </Text>
        {storageError ? <Banner tone="warning" title="Storage problem" message={storageError} /> : null}
        <Card padding="lg" style={styles.statusCard}>
          <Text variant="callout" tone="muted">
            {state.groups.length} groups · {state.expenses.length} expenses · {state.settlements.length} recorded payments
          </Text>
          {confirmReset ? (
            <View style={styles.confirm}>
              <Text variant="captionStrong">Delete all groups, expenses and payments on this device? This can{"'"}t be undone.</Text>
              <View style={styles.confirmButtons}>
                <Button label="Cancel" variant="secondary" size="sm" onPress={() => setConfirmReset(false)} />
                <Button
                  label="Delete everything"
                  variant="danger"
                  size="sm"
                  onPress={() => {
                    resetAll();
                    setConfirmReset(false);
                  }}
                />
              </View>
            </View>
          ) : (
            <Button label="Reset local data" variant="danger" size="sm" icon="trash-outline" style={styles.start} onPress={() => setConfirmReset(true)} />
          )}
        </Card>
      </View>

      <Text variant="caption" tone="subtle" align="center">
        SplitSmart {Constants.expoConfig?.version ?? ''} · SplitSmart never moves money. Payments you record are notes for your group.
      </Text>
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, gap: spacing.xxs },
  profile: { flexDirection: 'row', alignItems: 'center', gap: spacing.lg },
  section: { gap: spacing.md },
  statusCard: { gap: spacing.sm },
  statusRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.md },
  confirm: { gap: spacing.md, marginTop: spacing.xs },
  confirmButtons: { flexDirection: 'row', gap: spacing.sm, flexWrap: 'wrap' },
  start: { alignSelf: 'flex-start' },
});
