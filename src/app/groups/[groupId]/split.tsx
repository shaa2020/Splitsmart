import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { Platform, Pressable, StyleSheet, TextInput, View } from 'react-native';

import { Avatar, Banner, Button, Card, Chip, Icon, Screen, SegmentedControl, Text, TextField } from '@/components/ui';
import { formatMoney, getCurrency, type Member, type SplitMethod } from '@/domain';
import { computeSplitPreview, initialSplitValues, type SplitFormValues } from '@/features/expenses/splitForm';
import { GroupNotFound, useGroupDetails, useGroups } from '@/features/groups';
import { fontFamilies, radii, spacing, useTheme } from '@/theme';

export default function SplitBillScreen() {
  const { groupId } = useLocalSearchParams<{ groupId: string }>();
  const details = useGroupDetails(groupId);
  if (!details) return <GroupNotFound />;
  return <SplitBillForm groupId={details.group.id} members={details.group.members} currency={details.group.currency} meId={details.meId} />;
}

function SplitBillForm({ groupId, members, currency, meId }: { groupId: string; members: Member[]; currency: string; meId: string }) {
  const { addExpense } = useGroups();
  const { colors } = useTheme();
  const [values, setValues] = useState<SplitFormValues>(() => initialSplitValues(members, meId));
  const [submitted, setSubmitted] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const preview = useMemo(() => computeSplitPreview(values, members, currency), [values, members, currency]);
  const set = <K extends keyof SplitFormValues>(key: K, value: SplitFormValues[K]) => setValues((v) => ({ ...v, [key]: value }));
  const shareFor = (memberId: string) => preview.shares.find((s) => s.memberId === memberId)?.amount ?? 0;
  const show = (message?: string) => (submitted ? message : undefined);

  const save = async () => {
    setSubmitted(true);
    if (!preview.isValid || preview.amount === null || saving) return;
    setSaving(true);
    setSaveError(null);
    try {
      await addExpense({
        groupId,
        description: values.description,
        amount: preview.amount,
        paidBy: values.paidBy,
        splitMethod: values.method,
        shares: preview.shares,
      });
    } catch (e) {
      setSaveError(e instanceof Error ? e.message : 'Could not save the expense.');
      setSaving(false);
      return;
    }
    if (router.canGoBack()) router.back();
    else router.replace({ pathname: '/groups/[groupId]', params: { groupId } });
  };

  const summary = (() => {
    if (preview.amount === null) return 'Enter an amount to see the split';
    if (values.method === 'equal') {
      const n = values.participants.length;
      return n === 0 ? 'Nobody selected' : `Split between ${n} · about ${formatMoney(Math.floor(preview.amount / n), currency)} each`;
    }
    if (values.method === 'exact') {
      return preview.remaining === 0
        ? 'Everything is assigned'
        : preview.remaining > 0
          ? `${formatMoney(preview.remaining, currency)} left to assign`
          : `${formatMoney(-preview.remaining, currency)} over the total`;
    }
    const total = Object.values(values.shares).reduce((s, n) => s + n, 0);
    return `${total} ${total === 1 ? 'share' : 'shares'} in total`;
  })();
  const summaryWarn = values.method === 'exact' && preview.amount !== null && preview.remaining !== 0;

  return (
    <Screen
      narrow
      footer={
        <View style={styles.footer}>
          <View style={styles.flex}>
            <Text variant="caption" tone={summaryWarn || saveError ? 'negative' : 'muted'} numberOfLines={3}>
              {saveError ?? summary}
            </Text>
          </View>
          <Button label="Save expense" icon="checkmark" size="lg" onPress={save} loading={saving} testID="save-expense" />
        </View>
      }>
      <Card padding="md" onPress={() => router.replace({ pathname: '/groups/[groupId]/receipt', params: { groupId } })} accessibilityLabel="Have a receipt? Split it item by item">
        <View style={styles.receiptLink}>
          <Icon name="receipt-outline" size={20} color={colors.onAccentSoft} />
          <View style={styles.flex}>
            <Text variant="captionStrong">Have a receipt with several dishes?</Text>
            <Text variant="caption" tone="muted">
              Split it item by item, including add-ons
            </Text>
          </View>
          <Icon name="chevron-forward" size={18} color={colors.textSubtle} />
        </View>
      </Card>

      <View style={styles.section}>
        <TextField
          label="Amount"
          large
          prefix={getCurrency(currency).code}
          placeholder={getCurrency(currency).decimals ? '0.00' : '0'}
          keyboardType="decimal-pad"
          value={values.amountText}
          onChangeText={(t) => set('amountText', t)}
          error={show(preview.errors.amount)}
          // On web, focusing during the stack transition scrolls the page sideways.
          autoFocus={Platform.OS !== 'web'}
          testID="amount-input"
        />
        <TextField
          label="Description"
          placeholder="e.g. Team dinner, Taxi to airport"
          value={values.description}
          onChangeText={(t) => set('description', t)}
          maxLength={80}
          error={show(preview.errors.description)}
          testID="description-input"
        />
      </View>

      <View style={styles.section}>
        <Text variant="captionStrong" tone="muted">
          Paid by
        </Text>
        <View style={styles.wrap} accessibilityRole="radiogroup">
          {members.map((m) => (
            <Chip
              key={m.id}
              label={m.name}
              selected={values.paidBy === m.id}
              onPress={() => set('paidBy', m.id)}
              leading={<Avatar name={m.name} seed={m.id} size={22} />}
            />
          ))}
        </View>
      </View>

      <View style={styles.section}>
        <Text variant="captionStrong" tone="muted">
          Split
        </Text>
        <SegmentedControl<SplitMethod>
          accessibilityLabel="Split method"
          value={values.method}
          onChange={(m) => set('method', m)}
          options={[
            { value: 'equal', label: 'Equally' },
            { value: 'exact', label: 'Exact amounts' },
            { value: 'shares', label: 'By shares' },
          ]}
        />
        {submitted && preview.errors.split ? <Banner tone="warning" title={preview.errors.split} /> : null}
        <Card padding="sm">
          {members.map((m, index) => (
            <MemberSplitRow
              key={m.id}
              member={m}
              last={index === members.length - 1}
              method={values.method}
              currency={currency}
              share={shareFor(m.id)}
              included={values.participants.includes(m.id)}
              onToggle={() =>
                set(
                  'participants',
                  values.participants.includes(m.id) ? values.participants.filter((id) => id !== m.id) : [...values.participants, m.id],
                )
              }
              exactText={values.exact[m.id] ?? ''}
              exactError={submitted ? preview.errors.exact?.[m.id] : undefined}
              onExactChange={(t) => set('exact', { ...values.exact, [m.id]: t })}
              shares={values.shares[m.id] ?? 0}
              onSharesChange={(n) => set('shares', { ...values.shares, [m.id]: Math.max(0, Math.min(99, n)) })}
            />
          ))}
        </Card>
      </View>
    </Screen>
  );
}

interface MemberSplitRowProps {
  member: Member;
  last: boolean;
  method: SplitMethod;
  currency: string;
  share: number;
  included: boolean;
  onToggle: () => void;
  exactText: string;
  exactError?: string;
  onExactChange: (text: string) => void;
  shares: number;
  onSharesChange: (n: number) => void;
}

function MemberSplitRow(props: MemberSplitRowProps) {
  const { colors } = useTheme();
  const { member, method, currency, share } = props;
  const rowStyle = [styles.memberRow, !props.last && { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border }];

  if (method === 'equal') {
    return (
      <Pressable
        onPress={props.onToggle}
        accessibilityRole="checkbox"
        accessibilityState={{ checked: props.included }}
        accessibilityLabel={`Include ${member.name}`}
        style={rowStyle}>
        <View style={[styles.checkbox, { borderColor: props.included ? colors.accent : colors.borderStrong, backgroundColor: props.included ? colors.accent : 'transparent' }]}>
          {props.included ? <Icon name="checkmark" size={14} color="#FFFFFF" /> : null}
        </View>
        <Avatar name={member.name} seed={member.id} size={32} />
        <Text variant="callout" style={styles.flex}>
          {member.name}
        </Text>
        <Text variant="captionStrong" tone={props.included ? 'default' : 'subtle'} numeric>
          {props.included ? formatMoney(share, currency) : 'Not included'}
        </Text>
      </Pressable>
    );
  }

  if (method === 'exact') {
    return (
      <View style={rowStyle}>
        <Avatar name={member.name} seed={member.id} size={32} />
        <Text variant="callout" style={styles.flex}>
          {member.name}
        </Text>
        <View style={[styles.exactField, { borderColor: props.exactError ? colors.negative : colors.border, backgroundColor: colors.surface }]}>
          <TextInput
            value={props.exactText}
            onChangeText={props.onExactChange}
            keyboardType="decimal-pad"
            placeholder="0"
            placeholderTextColor={colors.textSubtle}
            accessibilityLabel={`Amount for ${member.name}`}
            style={[styles.exactInput, { color: colors.text }]}
          />
        </View>
      </View>
    );
  }

  return (
    <View style={rowStyle}>
      <Avatar name={member.name} seed={member.id} size={32} />
      <View style={styles.flex}>
        <Text variant="callout">{member.name}</Text>
        <Text variant="caption" tone="subtle" numeric>
          {formatMoney(share, currency)}
        </Text>
      </View>
      <View style={styles.stepper}>
        <StepperButton icon="remove" label={`Fewer shares for ${member.name}`} onPress={() => props.onSharesChange(props.shares - 1)} disabled={props.shares <= 0} />
        <Text variant="bodyStrong" numeric style={styles.stepperValue} accessibilityLabel={`${props.shares} shares`}>
          {props.shares}
        </Text>
        <StepperButton icon="add" label={`More shares for ${member.name}`} onPress={() => props.onSharesChange(props.shares + 1)} />
      </View>
    </View>
  );
}

function StepperButton({ icon, label, onPress, disabled }: { icon: 'add' | 'remove'; label: string; onPress: () => void; disabled?: boolean }) {
  const { colors } = useTheme();
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={({ pressed }) => [styles.stepBtn, { backgroundColor: colors.surfaceMuted, opacity: disabled ? 0.4 : pressed ? 0.7 : 1 }]}>
      <Icon name={icon} size={16} color={colors.text} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  section: { gap: spacing.md },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  footer: { flexDirection: 'row', alignItems: 'center', gap: spacing.lg },
  receiptLink: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  memberRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingVertical: spacing.md, paddingHorizontal: spacing.sm, minHeight: 56 },
  checkbox: { width: 22, height: 22, borderRadius: 6, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
  exactField: { width: 110, borderWidth: 1, borderRadius: radii.sm, paddingHorizontal: spacing.md },
  exactInput: { fontFamily: fontFamilies.bodySemiBold, fontSize: 15, paddingVertical: spacing.sm, textAlign: 'right', outlineStyle: 'none' } as never,
  stepper: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  stepperValue: { minWidth: 24, textAlign: 'center' },
  stepBtn: { width: 34, height: 34, borderRadius: radii.pill, alignItems: 'center', justifyContent: 'center' },
});
