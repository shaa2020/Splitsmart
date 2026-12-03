import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Avatar, Banner, Button, Card, Chip, Screen, SegmentedControl, Text, TextField } from '@/components/ui';
import { formatMoney, type CurrencyCode, type Member } from '@/domain';
import { GroupNotFound, useGroupDetails, useGroups } from '@/features/groups';
import { AdjustmentRow } from '@/features/receipts/components/AdjustmentRow';
import { ClaimItemCard } from '@/features/receipts/components/ClaimItemCard';
import { ItemEditor } from '@/features/receipts/components/ItemEditor';
import { ReceiptPhoto, type ReceiptPhotoValue } from '@/features/receipts/components/ReceiptPhoto';
import { draftFromScan } from '@/features/receipts/scan';
import { emptyItem, emptyReceiptDraft, evaluateReceipt, type AdjustmentKey, type ReceiptDraft } from '@/features/receipts/receiptForm';
import { spacing } from '@/theme';

type Step = 'items' | 'assign';

const ADJUSTMENTS: { key: AdjustmentKey; label: string; negative?: boolean }[] = [
  { key: 'tax', label: 'Tax / VAT (if not included)' },
  { key: 'serviceCharge', label: 'Service charge' },
  { key: 'tip', label: 'Tip' },
  { key: 'discount', label: 'Discount', negative: true },
];

export default function ReceiptScreen() {
  const { groupId } = useLocalSearchParams<{ groupId: string }>();
  const details = useGroupDetails(groupId);
  if (!details) return <GroupNotFound />;
  return (
    <ReceiptFlow groupId={details.group.id} members={details.group.members} currency={details.group.currency} meId={details.meId} shared={!!details.group.remote} />
  );
}

interface ReceiptFlowProps {
  groupId: string;
  members: Member[];
  currency: CurrencyCode;
  meId: string;
  /** Online group: the bill can be saved before everyone has picked, and each person finishes on their own phone. */
  shared: boolean;
}

function ReceiptFlow({ groupId, members, currency, meId, shared }: ReceiptFlowProps) {
  const { addExpense } = useGroups();
  const [step, setStep] = useState<Step>('items');
  const [draft, setDraft] = useState<ReceiptDraft>(emptyReceiptDraft);
  const [photo, setPhoto] = useState<ReceiptPhotoValue | null>(null);
  const [showItemErrors, setShowItemErrors] = useState(false);
  const [activeMemberId, setActiveMemberId] = useState(members.some((m) => m.id === meId) ? meId : members[0].id);
  const [paidBy, setPaidBy] = useState(activeMemberId);
  const memberOrder = useMemo(() => members.map((m) => m.id), [members]);
  const evaluation = useMemo(() => evaluateReceipt(draft, currency, memberOrder), [draft, currency, memberOrder]);
  const { split } = evaluation;
  const nameOf = (id: string) => members.find((m) => m.id === id)?.name ?? '';

  const updateItems = (fn: (items: ReceiptDraft['items']) => ReceiptDraft['items']) => setDraft((d) => ({ ...d, items: fn(d.items) }));

  const goToAssign = () => {
    setShowItemErrors(true);
    if (evaluation.itemsReady) setStep('assign');
  };

  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const canSave = shared ? evaluation.itemsReady : evaluation.canSave;

  const save = async () => {
    if (!canSave || !split || !evaluation.receipt || saving) return;
    setSaving(true);
    setSaveError(null);
    try {
      await addExpense({
        groupId,
        description: draft.description,
        amount: split.total,
        paidBy,
        splitMethod: 'itemized',
        shares: split.shares,
        receipt: evaluation.receipt,
      });
    } catch (e) {
      setSaveError(e instanceof Error ? e.message : 'Could not save the bill.');
      setSaving(false);
      return;
    }
    if (router.canGoBack()) router.back();
    else router.replace({ pathname: '/groups/[groupId]', params: { groupId } });
  };

  const claimedCount = split ? draft.items.length - split.unclaimedItemIds.length : 0;

  const footer =
    step === 'items' ? (
      <View style={styles.footer}>
        <View style={styles.flex}>
          <Text variant="caption" tone="muted">
            Bill total
          </Text>
          <Text variant="title3" numeric>
            {split ? formatMoney(split.total, currency) : '—'}
          </Text>
        </View>
        <Button label="Next: who had what" iconRight="arrow-forward" size="lg" onPress={goToAssign} testID="receipt-next" />
      </View>
    ) : (
      <View style={styles.footer}>
        <View style={styles.flex}>
          <Text variant="caption" tone={saveError || (split?.unclaimedItemIds.length && !shared) ? 'negative' : 'muted'} numberOfLines={2}>
            {saveError ??
              (split?.unclaimedItemIds.length
                ? `${split.unclaimedItemIds.length} item${split.unclaimedItemIds.length > 1 ? 's' : ''} not picked yet${shared ? ' · others can pick on their phone' : ''}`
                : 'All items picked')}
          </Text>
          <Text variant="title3" numeric>
            {split ? formatMoney(split.total, currency) : '—'}
          </Text>
        </View>
        <Button
          label={shared && split?.unclaimedItemIds.length ? 'Save & share' : 'Save bill'}
          icon="checkmark"
          size="lg"
          disabled={!canSave}
          loading={saving}
          onPress={save}
          testID="receipt-save"
        />
      </View>
    );

  return (
    <Screen narrow footer={footer}>
      <SegmentedControl<Step>
        accessibilityLabel="Bill steps"
        value={step}
        onChange={(s) => (s === 'assign' ? goToAssign() : setStep('items'))}
        options={[
          { value: 'items', label: '1. Items' },
          { value: 'assign', label: '2. Who had what' },
        ]}
      />

      {step === 'items' ? (
        <>
          <TextField
            label="Where was it?"
            placeholder="e.g. Burger bar, Friday dinner"
            value={draft.description}
            onChangeText={(description) => setDraft((d) => ({ ...d, description }))}
            maxLength={80}
            error={showItemErrors ? evaluation.errors.description : null}
            testID="receipt-description"
          />

          <ReceiptPhoto
            photo={photo}
            onChange={setPhoto}
            currency={currency}
            onScanned={(scan) => {
              setDraft((current) => draftFromScan(scan, currency, current));
              setShowItemErrors(true);
            }}
          />

          <View style={styles.section}>
            <Text variant="title3">Items</Text>
            <Text variant="caption" tone="muted">
              Add extras like sauces or extra cheese as add-ons under their dish — they&apos;ll be paid by whoever had that dish.
            </Text>
            {draft.items.map((item, index) => (
              <ItemEditor
                key={item.id}
                item={item}
                index={index}
                currency={currency}
                errors={evaluation.errors.items[item.id]}
                showErrors={showItemErrors}
                onChange={(next) => updateItems((items) => items.map((i) => (i.id === item.id ? next : i)))}
                onRemove={() => updateItems((items) => items.filter((i) => i.id !== item.id))}
              />
            ))}
            {showItemErrors && evaluation.errors.noItems ? <Banner tone="warning" title={evaluation.errors.noItems} /> : null}
            <Button label="Add item" icon="add" variant="secondary" onPress={() => updateItems((items) => [...items, emptyItem()])} testID="add-item" />
          </View>

          <Card padding="lg" style={styles.section}>
            <Text variant="bodyStrong">Charges & discounts</Text>
            {ADJUSTMENTS.map(({ key, label, negative }) => (
              <AdjustmentRow
                key={key}
                label={label}
                draft={draft.adjustments[key]}
                currency={currency}
                negative={negative}
                resolved={split ? split[key] : null}
                error={evaluation.errors.adjustments[key]}
                onChange={(adj) => setDraft((d) => ({ ...d, adjustments: { ...d.adjustments, [key]: adj } }))}
              />
            ))}
            <Text variant="caption" tone="subtle">
              Shared in proportion to what each person ordered.
            </Text>
          </Card>

          <Card padding="lg" style={styles.section}>
            <Text variant="bodyStrong">Check against the receipt</Text>
            <TotalsTable split={split} currency={currency} />
            <TextField
              label="Total printed on the receipt (optional)"
              placeholder="0.00"
              keyboardType="decimal-pad"
              value={draft.printedTotalText}
              onChangeText={(printedTotalText) => setDraft((d) => ({ ...d, printedTotalText }))}
            />
            {evaluation.printedTotalDifference === 0 ? (
              <Banner tone="positive" title="Matches the receipt" />
            ) : evaluation.printedTotalDifference !== null ? (
              <Banner
                tone="warning"
                title={`${formatMoney(Math.abs(evaluation.printedTotalDifference), currency)} ${evaluation.printedTotalDifference > 0 ? 'more' : 'less'} than the receipt`}
                message="Check for a missing item, add-on or charge."
              />
            ) : null}
          </Card>
        </>
      ) : (
        <>
          <Card padding="lg" style={styles.section}>
            <Text variant="bodyStrong">Who&apos;s choosing?</Text>
            <Text variant="caption" tone="muted">
              {shared
                ? 'Tap what you had, then save. Everyone in the group can open the bill on their own phone and tap their items — or pass your phone around.'
                : 'Pass the phone around: pick your name, then tap everything you had. Shared dishes are split between everyone who taps them.'}
            </Text>
            <View style={styles.wrap} accessibilityRole="radiogroup">
              {members.map((m) => (
                <Chip
                  key={m.id}
                  label={m.name}
                  selected={m.id === activeMemberId}
                  onPress={() => setActiveMemberId(m.id)}
                  leading={<Avatar name={m.name} seed={m.id} size={22} />}
                  testID={`chooser-${m.id}`}
                />
              ))}
            </View>
            {shared ? null : (
              <Text variant="caption" tone="subtle">
                To let everyone pick on their own phone, put this group online from its invite page.
              </Text>
            )}
          </Card>

          <View style={styles.section}>
            <Text variant="captionStrong" tone="muted">
              {claimedCount} of {draft.items.length} items picked · choosing for {nameOf(activeMemberId)}
            </Text>
            {evaluation.receipt?.items.map((item) => (
              <ClaimItemCard
                key={item.id}
                item={item}
                currency={currency}
                members={members}
                activeMemberId={activeMemberId}
                shares={split?.itemShares[item.id] ?? []}
                onToggle={() =>
                  updateItems((items) =>
                    items.map((i) =>
                      i.id !== item.id
                        ? i
                        : { ...i, claimedBy: i.claimedBy.includes(activeMemberId) ? i.claimedBy.filter((id) => id !== activeMemberId) : [...i.claimedBy, activeMemberId] },
                    ),
                  )
                }
                onEveryone={() =>
                  updateItems((items) =>
                    items.map((i) => (i.id !== item.id ? i : { ...i, claimedBy: i.claimedBy.length === members.length ? [] : memberOrder })),
                  )
                }
              />
            ))}
          </View>

          {split && split.people.length > 0 ? (
            <Card padding="lg" style={styles.section}>
              <Text variant="bodyStrong">Each person pays</Text>
              {split.people.map((p) => (
                <View key={p.memberId} style={styles.personRow} testID={`person-total-${p.memberId}`}>
                  <Avatar name={nameOf(p.memberId)} seed={p.memberId} size={32} />
                  <View style={styles.flex}>
                    <Text variant="callout">{nameOf(p.memberId)}</Text>
                    <Text variant="caption" tone="subtle" numeric>
                      Items {formatMoney(p.items, currency)}
                      {p.extras !== 0 ? ` · ${p.extras > 0 ? 'charges +' : 'discount −'}${formatMoney(Math.abs(p.extras), currency)}` : ''}
                    </Text>
                  </View>
                  <Text variant="bodyStrong" numeric>
                    {formatMoney(p.total, currency)}
                  </Text>
                </View>
              ))}
            </Card>
          ) : null}

          <View style={styles.section}>
            <Text variant="captionStrong" tone="muted">
              Who paid the bill?
            </Text>
            <View style={styles.wrap} accessibilityRole="radiogroup">
              {members.map((m) => (
                <Chip key={m.id} label={m.name} selected={m.id === paidBy} onPress={() => setPaidBy(m.id)} leading={<Avatar name={m.name} seed={m.id} size={22} />} />
              ))}
            </View>
          </View>
        </>
      )}
    </Screen>
  );
}

function TotalsTable({ split, currency }: { split: ReturnType<typeof evaluateReceipt>['split']; currency: CurrencyCode }) {
  if (!split) {
    return (
      <Text variant="caption" tone="subtle">
        Fill in item names and prices to see the totals.
      </Text>
    );
  }
  const rows: [string, number, boolean?][] = [
    ['Items subtotal', split.subtotal],
    ['Tax', split.tax],
    ['Service charge', split.serviceCharge],
    ['Tip', split.tip],
    ['Discount', -split.discount],
  ];
  return (
    <View style={styles.totals}>
      {rows
        .filter(([label, value]) => label === 'Items subtotal' || value !== 0)
        .map(([label, value]) => (
          <View key={label} style={styles.totalRow}>
            <Text variant="callout" tone="muted">
              {label}
            </Text>
            <Text variant="callout" numeric>
              {value < 0 ? '−' : ''}
              {formatMoney(Math.abs(value), currency)}
            </Text>
          </View>
        ))}
      <View style={styles.totalRow}>
        <Text variant="bodyStrong">Total</Text>
        <Text variant="bodyStrong" numeric testID="receipt-total">
          {formatMoney(split.total, currency)}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  section: { gap: spacing.md },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  footer: { flexDirection: 'row', alignItems: 'center', gap: spacing.lg },
  personRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  totals: { gap: spacing.sm },
  totalRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
});
