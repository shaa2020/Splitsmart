import * as Clipboard from 'expo-clipboard';
import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Platform, Share, StyleSheet, View } from 'react-native';
import QRCode from 'react-native-qrcode-svg';

import { Banner, Button, Card, Screen, Text } from '@/components/ui';
import { GroupEmoji, GroupNotFound, useGroupDetails } from '@/features/groups';
import { buildInviteUrl, hasStableInviteUrl } from '@/lib/invite';
import { palette, radii, spacing } from '@/theme';

export default function InviteScreen() {
  const { groupId } = useLocalSearchParams<{ groupId: string }>();
  const details = useGroupDetails(groupId);
  const [status, setStatus] = useState<string | null>(null);

  if (!details) return <GroupNotFound />;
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
        tone="warning"
        title="Invites can't be accepted yet"
        message="Joining a group from another phone needs accounts and sync, which arrive with the Supabase backend. For now, add people by name from the group's Members tab."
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

const styles = StyleSheet.create({
  flex: { flex: 1 },
  hero: { alignItems: 'center', gap: spacing.xl },
  groupRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, alignSelf: 'stretch' },
  qrFrame: { padding: spacing.lg, backgroundColor: '#FFFFFF', borderRadius: radii.xl },
  codeBlock: { alignItems: 'center', gap: spacing.xs },
  code: { letterSpacing: 3 },
  buttons: { flexDirection: 'row', gap: spacing.sm },
});
