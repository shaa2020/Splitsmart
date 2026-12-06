import { Pressable, StyleSheet, View } from 'react-native';

import { Avatar, Icon, Text } from '@/components/ui';
import { formatMoney, itemTotal, type CurrencyCode, type ExpenseShare, type Member, type ReceiptItem } from '@/domain';
import { radii, spacing, useTheme } from '@/theme';

interface ClaimItemCardProps {
  item: ReceiptItem;
  currency: CurrencyCode;
  members: Member[];
  activeMemberId: string;
  shares: ExpenseShare[];
  onToggle: () => void;
  /** Omit to hide the "Everyone" shortcut (e.g. when you may only claim for yourself). */
  onEveryone?: () => void;
  disabled?: boolean;
}

/** One dish (with its add-ons). Tap to add/remove the active person. */
export function ClaimItemCard({ item, currency, members, activeMemberId, shares, onToggle, onEveryone, disabled }: ClaimItemCardProps) {
  const { colors } = useTheme();
  const mine = item.claimedBy.includes(activeMemberId);
  const unclaimed = item.claimedBy.length === 0;
  const activeName = members.find((m) => m.id === activeMemberId)?.name ?? '';
  const claimants = members.filter((m) => item.claimedBy.includes(m.id));
  const myShare = shares.find((s) => s.memberId === activeMemberId)?.amount;

  return (
    <Pressable
      onPress={onToggle}
      disabled={disabled}
      accessibilityRole="checkbox"
      accessibilityState={{ checked: mine, disabled }}
      accessibilityLabel={`${item.quantity > 1 ? `${item.quantity} × ` : ''}${item.name}${item.addOns.length ? ` with ${item.addOns.map((a) => a.name).join(', ')}` : ''}, ${formatMoney(itemTotal(item), currency)}. ${mine ? `${activeName} had this` : `Tap if ${activeName} had this`}`}
      testID={`claim-${item.id}`}
      style={({ pressed }) => [
        styles.card,
        {
          backgroundColor: mine ? colors.accentSoft : colors.surface,
          borderColor: mine ? colors.accent : unclaimed ? colors.warning : colors.border,
          borderStyle: unclaimed ? 'dashed' : 'solid',
          opacity: pressed ? 0.85 : 1,
        },
      ]}>
      <View style={styles.row}>
        <View style={[styles.check, { borderColor: mine ? colors.accent : colors.borderStrong, backgroundColor: mine ? colors.accent : 'transparent' }]}>
          {mine ? <Icon name="checkmark" size={14} color="#FFFFFF" /> : null}
        </View>
        <View style={styles.body}>
          <Text variant={mine ? 'bodyStrong' : 'body'}>
            {item.quantity > 1 ? `${item.quantity}× ` : ''}
            {item.name}
          </Text>
          {item.addOns.map((a) => (
            <View key={a.id} style={styles.addOn}>
              <Text variant="caption" tone="muted" style={styles.flex}>
                + {a.name}
              </Text>
              <Text variant="caption" tone="muted" numeric>
                {a.price === 0 ? 'free' : `+${formatMoney(a.price, currency)}`}
              </Text>
            </View>
          ))}
        </View>
        <View style={styles.amounts}>
          <Text variant="bodyStrong" numeric>
            {formatMoney(itemTotal(item), currency)}
          </Text>
          {mine && claimants.length > 1 && myShare !== undefined ? (
            <Text variant="caption" tone="accent" numeric>
              {formatMoney(myShare, currency)} each
            </Text>
          ) : null}
        </View>
      </View>

      <View style={styles.footer}>
        {unclaimed ? (
          <Text variant="caption" tone="subtle">
            Not picked yet
          </Text>
        ) : (
          <View style={styles.claimants}>
            {claimants.map((m) => (
              <Avatar key={m.id} name={m.name} seed={m.id} size={20} />
            ))}
            <Text variant="caption" tone="muted" numberOfLines={1} style={styles.flex}>
              {claimants.length === 1 ? claimants[0].name : claimants.length <= 3 ? claimants.map((m) => m.name).join(', ') : `Shared by ${claimants.length}`}
            </Text>
          </View>
        )}
        {onEveryone ? (
          <Pressable onPress={onEveryone} accessibilityRole="button" accessibilityLabel={`${item.name} was shared by everyone`} hitSlop={8}>
            <Text variant="captionStrong" tone="accent">
              Everyone
            </Text>
          </Pressable>
        ) : null}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: { borderWidth: 1.5, borderRadius: radii.lg, paddingVertical: spacing.md, paddingHorizontal: spacing.lg, gap: spacing.sm },
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.md },
  check: { width: 22, height: 22, borderRadius: 6, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center', marginTop: 1 },
  body: { flex: 1, gap: spacing.xs, minWidth: 0 },
  addOn: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  flex: { flex: 1 },
  amounts: { alignItems: 'flex-end', gap: 2 },
  footer: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.md, paddingLeft: 22 + spacing.md },
  claimants: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
});
