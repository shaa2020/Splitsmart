import * as Clipboard from 'expo-clipboard';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Platform, Share, StyleSheet, View } from 'react-native';
import QRCode from 'react-native-qrcode-svg';

import { Banner, Button, Card, EmptyState, Screen, Text, TextField } from '@/components/ui';
import { GroupEmoji, GroupNotFound, useGroupDetails, useGroups, type GroupDetails } from '@/features/groups';
import { buildInviteUrl, hasStableInviteUrl } from '@/lib/invite';
import { palette, radii, spacing } from '@/theme';

export default function InviteScreen() {
  const { groupId } = useLocalSearchParams<{ groupId: string }>();
  const details = useGroupDetails(groupId);
  const [status, setStatus] = useState<string | null>(null);

  if (!details) return <GroupNotFound />;
  if (!details.group.remote) return <PutOnline details={details} />;
  const { group } = details;
  const url = buildInviteUrl(group.inviteCode);

  const copy = async () => {
    try {
      await Clipboard.setStringAsync(url);
      setStatus('Invite link copied');
    } catch {
      setStatus("Couldn't copy the link on this device");
    }
  };

  const share = async () => {
    const message = `Join "${group.name}" on SplitSmart: ${url}`;
    try {
      if (Platform.OS === 'web') {
        const nav = globalThis.navigator as Navigator | undefined;
        if (nav?.share) await nav.share({ title: 'SplitSmart invite', text: message, url });
        else return copy();
      } else {
        await Share.share({ message, url });
      }
    } catch {
      // Dismissing the share sheet is not an error worth surfacing.
    }
  };

  return (
    <Screen narrow>
      <Card variant="hero" padding="xxl" style={styles.hero}>
        <View style={styles.groupRow}>
          <GroupEmoji emoji={group.emoji} size={44} />
          <View style={styles.flex}>
            <Text variant="title3" tone="onHero" numberOfLines={1}>
              {group.name}
            </Text>
            <Text variant="caption" tone="onHeroMuted">
              Scan to join this group
            </Text>
          </View>
        </View>

        <View style={styles.qrFrame} accessible accessibilityLabel={`QR code for invite link ${url}`} testID="invite-qr">
          <QRCode value={url} size={208} color={palette.navy[950]} backgroundColor="#FFFFFF" ecl="M" />
        </View>

        <View style={styles.codeBlock}>
          <Text variant="overline" tone="onHeroMuted">
            Invite code
          </Text>
          <Text variant="title1" tone="onHero" selectable style={styles.code}>
            {group.inviteCode}
          </Text>
        </View>
      </Card>

      <View style={styles.buttons}>
        <Button label="Share invite" icon="share-outline" style={styles.flex} onPress={share} />
        <Button label="Copy link" icon="copy-outline" variant="secondary" style={styles.flex} onPress={copy} />
      </View>
      {status ? (
        <Text variant="captionStrong" tone="accent" align="center" accessibilityLiveRegion="polite">
          {status}
        </Text>
      ) : null}

      <Banner
        tone="info"
        icon="people-outline"
        title="How joining works"
        message="Friends scan the code with their phone camera, type their name (or tap it if you already added them) and they're in. They can pick their own items on bills and mark what they've paid. Nobody needs a password."
      />
      {!hasStableInviteUrl() ? (
        <Text variant="caption" tone="subtle" selectable>
          Link: {url}
          {'\n'}Set EXPO_PUBLIC_APP_URL to your hosted web address so invite links work outside your network.
        </Text>
      ) : null}
    </Screen>
  );
}

/** A device-only group has no working invite until it's stored online. */
function PutOnline({ details }: { details: GroupDetails }) {
  const { online, moveGroupOnline } = useGroups();
  const { group } = details;
  const [name, setName] = useState(online.displayName);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!online.available) {
    return (
      <Screen narrow>
        <Card>
          <EmptyState
            icon="cloud-offline-outline"
            title="Invites need the online backend"
            message="This copy of the app isn't connected to Supabase, so groups stay on this device. Add people by name from the Members tab instead."
          />
        </Card>
      </Screen>
    );
  }

  const submit = async () => {
    if (!name.trim() || saving) return;
    setSaving(true);
    setError(null);
    try {
      const newId = await moveGroupOnline(group.id, name);
      router.replace({ pathname: '/groups/[groupId]/invite', params: { groupId: newId } });
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not put the group online.');
      setSaving(false);
    }
  };

  return (
    <Screen narrow>
      <Card padding="xl" style={styles.moveCard}>
        <View style={styles.groupRow}>
          <GroupEmoji emoji={group.emoji} size={44} />
          <View style={styles.flex}>
            <Text variant="title3" numberOfLines={1}>
              {group.name}
            </Text>
            <Text variant="caption" tone="muted">
              Only on this device right now
            </Text>
          </View>
        </View>
        <Text variant="body">
          To invite people, SplitSmart copies this group — members, bills and payments — to the online database. Everyone who scans the code can then see it and pick their own items.
        </Text>
        <TextField label="Your name" placeholder="How friends know you" value={name} onChangeText={setName} maxLength={40} testID="move-owner-name" />
        {error ? <Banner tone="warning" title="Couldn't put the group online" message={error} /> : null}
        <Button label="Put group online & get QR code" icon="cloud-upload-outline" size="lg" loading={saving} disabled={!name.trim()} onPress={submit} />
        <Text variant="caption" tone="subtle">
          Anyone with the invite link can join, so only share it with people in the group.
        </Text>
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  moveCard: { gap: spacing.lg },
  flex: { flex: 1 },
  hero: { alignItems: 'center', gap: spacing.xl },
  groupRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, alignSelf: 'stretch' },
  qrFrame: { padding: spacing.lg, backgroundColor: '#FFFFFF', borderRadius: radii.xl },
  codeBlock: { alignItems: 'center', gap: spacing.xs },
  code: { letterSpacing: 3 },
  buttons: { flexDirection: 'row', gap: spacing.sm },
});
