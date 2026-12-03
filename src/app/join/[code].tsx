import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Avatar, Banner, Button, Card, Chip, EmptyState, Screen, Text, TextField } from '@/components/ui';
import { GroupEmoji, useGroups } from '@/features/groups';
import { previewInvite, type InvitePreview } from '@/features/online/api';
import { spacing } from '@/theme';

type Load = { state: 'loading' } | { state: 'invalid' } | { state: 'error'; message: string } | { state: 'ready'; preview: InvitePreview };

/** Landing page for scanned QR codes: type your name (or tap it) and join the group. */
export default function JoinGroupScreen() {
  const { code: rawCode } = useLocalSearchParams<{ code: string }>();
  const code = (rawCode ?? '').toUpperCase();
  const { state, online, joinGroup } = useGroups();
  const existing = state.groups.find((g) => g.inviteCode === code);
  const [load, setLoad] = useState<Load>({ state: 'loading' });
  const [attempt, setAttempt] = useState(0);
  const [name, setName] = useState(online.displayName);
  const [spotId, setSpotId] = useState<string | null>(null);
  const [joining, setJoining] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!online.available || existing) return;
    let cancelled = false;
    previewInvite(code)
      .then((preview) => !cancelled && setLoad(preview ? { state: 'ready', preview } : { state: 'invalid' }))
      .catch((e: unknown) => !cancelled && setLoad({ state: 'error', message: e instanceof Error ? e.message : 'Could not check the invite.' }));
    return () => {
      cancelled = true;
    };
  }, [code, online.available, existing, attempt]);

  const retry = () => {
    setLoad({ state: 'loading' });
    setAttempt((n) => n + 1);
  };

  if (existing) {
    return (
      <Screen narrow>
        <Card>
          <EmptyState icon="people" title={`${existing.emoji} ${existing.name}`} message="You're already in this group on this device.">
            <Button label="Open group" onPress={() => router.replace({ pathname: '/groups/[groupId]', params: { groupId: existing.id } })} />
          </EmptyState>
        </Card>
      </Screen>
    );
  }

  if (!online.available) {
    return (
      <Screen narrow>
        <Card>
          <EmptyState
            icon="cloud-offline-outline"
            title="Can't join from this copy of the app"
            message={`You opened invite code ${code}. This copy of SplitSmart isn't connected to the online backend. Open the link in the web version or the latest app instead.`}>
            <Button label="Go to SplitSmart" onPress={() => router.replace('/')} />
          </EmptyState>
        </Card>
      </Screen>
    );
  }

  if (load.state !== 'ready') {
    return (
      <Screen narrow>
        <Card>
          {load.state === 'loading' ? (
            <EmptyState icon="hourglass-outline" title="Checking invite…" message={`Code ${code}`} />
          ) : load.state === 'invalid' ? (
            <EmptyState icon="close-circle-outline" title="This invite isn't valid" message="It may have expired or been typed wrongly. Ask the organiser for a new QR code.">
              <Button label="Go to SplitSmart" onPress={() => router.replace('/')} />
            </EmptyState>
          ) : (
            <EmptyState icon="cloud-offline-outline" title="Couldn't check the invite" message={load.message}>
              <Button label="Try again" onPress={retry} />
            </EmptyState>
          )}
        </Card>
      </Screen>
    );
  }

  const { preview } = load;
  const chosen = preview.openSpots.find((s) => s.id === spotId);
  const canJoin = !!chosen || name.trim().length > 0;

  const join = async () => {
    if (!canJoin || joining) return;
    setJoining(true);
    setError(null);
    try {
      const groupId = await joinGroup(code, chosen?.name ?? name, chosen?.id);
      router.replace({ pathname: '/groups/[groupId]', params: { groupId } });
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not join the group.');
      setJoining(false);
      if (chosen) {
        // The spot may have been taken by someone else: reload the list.
        setSpotId(null);
        setAttempt((n) => n + 1);
      }
    }
  };

  return (
    <Screen narrow footer={<Button label={chosen ? `Join as ${chosen.name}` : 'Join group'} size="lg" fullWidth loading={joining} disabled={!canJoin} onPress={join} testID="join-submit" />}>
      <Card variant="hero" padding="xl" style={styles.hero}>
        <GroupEmoji emoji={preview.emoji} size={56} />
        <Text variant="overline" tone="onHeroMuted">
          You&apos;re invited to
        </Text>
        <Text variant="title2" tone="onHero" align="center">
          {preview.name}
        </Text>
        <Text variant="caption" tone="onHeroMuted">
          {preview.memberCount} {preview.memberCount === 1 ? 'person' : 'people'} · {preview.currency}
        </Text>
      </Card>

      {preview.openSpots.length > 0 ? (
        <View style={styles.section}>
          <Text variant="bodyStrong">Are you one of these?</Text>
          <Text variant="caption" tone="muted">
            The organiser already added these names. Tap yours to take over your bills.
          </Text>
          <View style={styles.wrap}>
            {preview.openSpots.map((spot) => (
              <Chip
                key={spot.id}
                label={spot.name}
                selected={spot.id === spotId}
                onPress={() => setSpotId(spot.id === spotId ? null : spot.id)}
                leading={<Avatar name={spot.name} seed={spot.id} size={22} />}
                testID={`spot-${spot.name}`}
              />
            ))}
          </View>
        </View>
      ) : null}

      {chosen ? null : (
        <TextField
          label={preview.openSpots.length > 0 ? "I'm not listed — my name is" : 'Your name'}
          placeholder="How your friends know you"
          value={name}
          onChangeText={setName}
          maxLength={40}
          returnKeyType="go"
          onSubmitEditing={join}
          testID="join-name"
        />
      )}

      {error ? <Banner tone="warning" title="Couldn't join" message={error} /> : null}

      <Text variant="caption" tone="subtle">
        No password needed: SplitSmart remembers you on this device. You&apos;ll see the group&apos;s bills, can pick what you had and mark what you&apos;ve paid. SplitSmart never moves money.
      </Text>
    </Screen>
  );
}

const styles = StyleSheet.create({
  hero: { alignItems: 'center', gap: spacing.sm },
  section: { gap: spacing.sm },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
});
