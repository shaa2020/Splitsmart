import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Avatar, Banner, Button, Card, EmptyState, Icon, Screen, SectionHeader, Text, TextField } from '@/components/ui';
import { formatMoney, parseAmount, toInputString, type Transfer } from '@/domain';
import { GroupNotFound, SettlementRow, useGroupDetails, useGroups, type GroupDetails } from '@/features/groups';
import { spacing, useTheme } from '@/theme';

export default function SettleUpScreen() {
  const { groupId } = useLocalSearchParams<{ groupId: string }>();
  const details = useGroupDetails(groupId);
  const [lastRecorded, setLastRecorded] = useState<string | null>(null);

  if (!details) return <GroupNotFound />;
  const { group, transfers, settlements } = details;

  return (
    <Screen narrow>
      <Banner
        tone="info"
        icon="shield-checkmark-outline"
        title="SplitSmart doesn't move money"
        message="Pay each other however you like — cash, bank transfer or a payment app. Then record the payment here so balances stay accurate."
      />

      {lastRecorded ? <Banner tone="positive" title="Payment recorded" message={lastRecorded} /> : null}

      <View>
        <SectionHeader title="Suggested payments" />
        {transfers.length === 0 ? (
          <Card>
            <EmptyState icon="checkmark-done-circle-outline" title="Everyone is settled up" message="No one owes anything in this group right now." />
          </Card>
        ) : (
          <View style={styles.list}>
            <Text variant="caption" tone="muted">
              The fewest payments needed to settle everyone in {group.name}.
            </Text>
            {transfers.map((t) => (
              <TransferCard key={`${t.from}-${t.to}`} transfer={t} details={details} onRecorded={setLastRecorded} />
            ))}
          </View>
        )}
      </View>

      {settlements.length > 0 ? (
        <View>
          <SectionHeader title="Recorded payments" />
          <Card padding="lg" style={styles.history}>
            {settlements.map((s) => (
              <SettlementRow key={s.id} settlement={s} group={group} />
            ))}
          </Card>
        </View>
      ) : null}
    </Screen>
  );
}

function TransferCard({ transfer, details, onRecorded }: { transfer: Transfer; details: GroupDetails; onRecorded: (message: string) => void }) {
  const { colors } = useTheme();
  const { recordSettlement } = useGroups();
  const { group, memberName } = details;
  const [confirming, setConfirming] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const iPay = transfer.from === details.meId;
  const [amountText, setAmountText] = useState(toInputString(transfer.amount, group.currency));
  const from = memberName(transfer.from);
  const to = memberName(transfer.to);
  const amount = parseAmount(amountText, group.currency);
  const amountError =
    amount === null ? 'Enter a valid amount' : amount > transfer.amount ? `Can't be more than ${formatMoney(transfer.amount, group.currency)}` : null;

  const record = async () => {
    if (amount === null || amountError || saving) return;
    setSaving(true);
    setError(null);
    try {
      await recordSettlement({ groupId: group.id, fromMemberId: transfer.from, toMemberId: transfer.to, amount });
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not record the payment.');
      return;
    } finally {
      setSaving(false);
    }
    setConfirming(false);
    onRecorded(`${from} → ${to}: ${formatMoney(amount, group.currency)}. Balances have been updated.`);
  };

  return (
    <Card padding="lg" style={styles.transfer}>
      <View style={styles.transferRow}>
        <View style={styles.person}>
          <Avatar name={from} seed={transfer.from} size={40} />
          <Text variant="captionStrong" numberOfLines={1}>
            {from}
          </Text>
        </View>
        <View style={styles.arrow}>
          <Text variant="title3" numeric>
            {formatMoney(transfer.amount, group.currency)}
          </Text>
          <Icon name="arrow-forward" size={18} color={colors.textSubtle} />
        </View>
        <View style={styles.person}>
          <Avatar name={to} seed={transfer.to} size={40} />
          <Text variant="captionStrong" numberOfLines={1}>
            {to}
          </Text>
        </View>
      </View>

      {confirming ? (
        <View style={styles.confirm}>
          <TextField
            label={`Amount ${from} paid ${to}`}
            prefix={group.currency}
            keyboardType="decimal-pad"
            value={amountText}
            onChangeText={setAmountText}
            error={amountError}
            hint="Record a smaller amount for a partial payment."
          />
          <Text variant="caption" tone={error ? 'negative' : 'muted'}>
            {error ?? 'Only record this once the money has actually been paid outside SplitSmart — the app does not move money.'}
          </Text>
          <View style={styles.buttons}>
            <Button label="Cancel" variant="secondary" style={styles.flex} onPress={() => setConfirming(false)} />
            <Button label={iPay ? 'Yes, I paid' : 'Record payment'} style={styles.flex} disabled={!!amountError} loading={saving} onPress={record} testID="confirm-record-payment" />
          </View>
        </View>
      ) : (
        <Button label={iPay ? `Mark as paid to ${to}` : 'Record a payment'} variant={iPay ? 'primary' : 'secondary'} icon={iPay ? 'checkmark-circle-outline' : 'create-outline'} onPress={() => {
            setAmountText(toInputString(transfer.amount, group.currency));
            setConfirming(true);
          }}
          testID="record-payment"
        />
      )}
    </Card>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  list: { gap: spacing.md },
  history: { paddingVertical: spacing.xs },
  transfer: { gap: spacing.lg },
  transferRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  person: { alignItems: 'center', gap: spacing.xs, width: 76 },
  arrow: { flex: 1, alignItems: 'center', gap: spacing.xxs },
  confirm: { gap: spacing.md },
  buttons: { flexDirection: 'row', gap: spacing.sm },
});
