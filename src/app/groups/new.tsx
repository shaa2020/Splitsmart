import { router } from 'expo-router';
import { useRef, useState, type ComponentRef } from 'react';
import { Platform, Pressable, StyleSheet, View, type TextInput } from 'react-native';

import { Avatar, Banner, Button, Chip, Icon, Screen, SegmentedControl, Text, TextField } from '@/components/ui';
import { CURRENCIES, DEFAULT_CURRENCY } from '@/domain';
import { useGroups } from '@/features/groups';
import { radii, spacing, useTheme } from '@/theme';

const EMOJIS = ['✈️', '🏖️', '🏠', '🍽️', '🎉', '🚗', '⛺', '💼', '🎓', '🛒'];
const MAX_NAME = 40;
const MAX_MEMBERS = 50;

export default function CreateGroupScreen() {
  const { createGroup, online } = useGroups();
  const [mode, setMode] = useState<'online' | 'device'>(online.available ? 'online' : 'device');
  const [ownerName, setOwnerName] = useState(online.displayName);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const isOnline = online.available && mode === 'online';
  const { colors } = useTheme();
  const [name, setName] = useState('');
  const [emoji, setEmoji] = useState(EMOJIS[0]);
  const [currency, setCurrency] = useState(DEFAULT_CURRENCY);
  const [memberDraft, setMemberDraft] = useState('');
  const [members, setMembers] = useState<string[]>([]);
  const [submitted, setSubmitted] = useState(false);
  const memberInput = useRef<ComponentRef<typeof TextInput>>(null);

  const trimmedName = name.trim();
  const nameError = submitted && !trimmedName ? 'Give your group a name' : null;
  const ownerError = submitted && isOnline && !ownerName.trim() ? 'Your friends will see this name' : null;
  const draft = memberDraft.trim();
  const duplicate = members.some((m) => m.toLowerCase() === draft.toLowerCase()) || draft.toLowerCase() === 'you';

  const addMember = () => {
    if (!draft || duplicate || members.length >= MAX_MEMBERS) return;
    setMembers((prev) => [...prev, draft]);
    setMemberDraft('');
    memberInput.current?.focus();
  };

  const submit = async () => {
    setSubmitted(true);
    if (!trimmedName || (isOnline && !ownerName.trim()) || saving) return;
    // Include a name that was typed but not yet added — easy to forget the "Add" tap.
    const allMembers = draft && !duplicate ? [...members, draft] : members;
    setSaving(true);
    setError(null);
    try {
      const group = await createGroup({ name: trimmedName, emoji, currency, memberNames: allMembers, online: isOnline, ownerName });
      router.replace({ pathname: '/groups/[groupId]', params: { groupId: group.id } });
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not create the group.');
      setSaving(false);
    }
  };

  return (
    <Screen narrow footer={<Button label="Create group" size="lg" fullWidth onPress={submit} loading={saving} testID="create-group-submit" />}>
      {online.available ? (
        <View style={styles.section}>
          <SegmentedControl
            accessibilityLabel="Where this group lives"
            options={[
              { value: 'online', label: 'Shared online' },
              { value: 'device', label: 'This device only' },
            ]}
            value={mode}
            onChange={setMode}
          />
          <Text variant="caption" tone="subtle">
            {isOnline
              ? 'Friends scan the QR code, type their name and pick their own items on their phone.'
              : 'Only you can see this group. You can put it online later to invite people.'}
          </Text>
        </View>
      ) : null}

      {error ? <Banner tone="warning" icon="cloud-offline-outline" title="Couldn't create the group" message={error} /> : null}

      <View style={styles.section}>
        <TextField
          label="Group name"
          placeholder="e.g. Bali trip, Flat 4B"
          value={name}
          onChangeText={setName}
          maxLength={MAX_NAME}
          error={nameError}
          // On web, focusing during the stack transition scrolls the page sideways.
          autoFocus={Platform.OS !== 'web'}
          returnKeyType="next"
          onSubmitEditing={() => memberInput.current?.focus()}
          testID="group-name-input"
        />
      </View>

      {isOnline ? (
        <View style={styles.section}>
          <TextField
            label="Your name"
            placeholder="How friends know you"
            value={ownerName}
            onChangeText={setOwnerName}
            maxLength={40}
            error={ownerError}
            testID="owner-name-input"
          />
        </View>
      ) : null}

      <View style={styles.section}>
        <Text variant="captionStrong" tone="muted">
          Icon
        </Text>
        <View style={styles.wrap} accessibilityRole="radiogroup">
          {EMOJIS.map((e) => {
            const selected = e === emoji;
            return (
              <Pressable
                key={e}
                onPress={() => setEmoji(e)}
                accessibilityRole="radio"
                accessibilityState={{ checked: selected }}
                accessibilityLabel={`Icon ${e}`}
                style={[
                  styles.emoji,
                  { backgroundColor: selected ? colors.accentSoft : colors.surface, borderColor: selected ? colors.accent : colors.border },
                ]}>
                <Text style={styles.emojiText}>{e}</Text>
              </Pressable>
            );
          })}
        </View>
      </View>

      <View style={styles.section}>
        <Text variant="captionStrong" tone="muted">
          Group currency
        </Text>
        <View style={styles.wrap} accessibilityRole="radiogroup">
          {CURRENCIES.map((c) => (
            <Chip key={c.code} label={c.code} selected={c.code === currency} onPress={() => setCurrency(c.code)} leading={<Text>{c.flag}</Text>} />
          ))}
        </View>
        <Text variant="caption" tone="subtle">
          Expenses in this group are recorded in {CURRENCIES.find((c) => c.code === currency)?.name}. Multi-currency expenses with live rates come later.
        </Text>
      </View>

      <View style={styles.section}>
        <View style={styles.memberRow}>
          <View style={styles.flex}>
            <TextField
              ref={memberInput}
              label="Add people"
              placeholder="Name"
              value={memberDraft}
              onChangeText={setMemberDraft}
              onSubmitEditing={addMember}
              returnKeyType="done"
              blurOnSubmit={false}
              maxLength={40}
              error={draft && duplicate ? 'That name is already in the group' : null}
              hint={isOnline ? 'Add people now, or let them join with the QR code. Someone added here can claim their name when they scan.' : 'Only names — these people won\u2019t see the group unless you put it online.'}
              testID="member-name-input"
            />
          </View>
          <Button label="Add" variant="secondary" onPress={addMember} disabled={!draft || duplicate} style={styles.addButton} testID="add-member" />
        </View>

        <View style={styles.memberList}>
          <MemberPill name={isOnline && ownerName.trim() ? `${ownerName.trim()} (you)` : 'You'} seed="me" />
          {members.map((m) => (
            <MemberPill key={m} name={m} onRemove={() => setMembers((prev) => prev.filter((x) => x !== m))} />
          ))}
        </View>
      </View>
    </Screen>
  );
}

function MemberPill({ name, seed, onRemove }: { name: string; seed?: string; onRemove?: () => void }) {
  const { colors } = useTheme();
  return (
    <View style={[styles.pill, { backgroundColor: colors.surface, borderColor: colors.border }]}>
      <Avatar name={name} seed={seed} size={26} />
      <Text variant="captionStrong">{name}</Text>
      {onRemove ? (
        <Pressable onPress={onRemove} accessibilityRole="button" accessibilityLabel={`Remove ${name}`} hitSlop={8}>
          <Icon name="close" size={16} color={colors.textSubtle} />
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  section: { gap: spacing.sm },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  emoji: { width: 48, height: 48, borderRadius: radii.md, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
  emojiText: { fontSize: 22, lineHeight: 28 },
  memberRow: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm },
  flex: { flex: 1 },
  addButton: { marginTop: 24 },
  memberList: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingLeft: spacing.xs,
    paddingRight: spacing.md,
    paddingVertical: spacing.xs,
    borderRadius: radii.pill,
    borderWidth: 1,
  },
});
