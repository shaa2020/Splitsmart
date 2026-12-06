import { Pressable, StyleSheet, View } from 'react-native';

import { Icon, Text } from '@/components/ui';
import { formatMoney, itemTotal, parseAmountOrZero, type CurrencyCode } from '@/domain';
import { spacing, useTheme } from '@/theme';

import type { ItemDraft, ItemErrors } from '../receiptForm';

interface ReceiptItemRowProps {
  item: ItemDraft;
  index: number;
  currency: CurrencyCode;
  errors?: ItemErrors;
  showErrors: boolean;
  onPress: () => void;
}

/** One receipt line, read-only and easy to scan: full name, "2 × €4.50", add-ons, line total. Tap to edit. */
export function ReceiptItemRow({ item, index, currency, errors, showErrors, onPress }: ReceiptItemRowProps) {
  const { colors } = useTheme();
  const unit = parseAmountOrZero(item.priceText, currency);
  const addOnPrices = item.addOns.map((a) => parseAmountOrZero(a.priceText, currency));
  const priced = !!item.priceText.trim() && unit !== null && addOnPrices.every((p) => p !== null);
  const total = priced
    ? itemTotal({ quantity: item.quantity, unitPrice: unit ?? 0, addOns: addOnPrices.map((price, i) => ({ id: String(i), name: '', price: price ?? 0 })) })
    : null;
  const name = item.name.trim() || `Item ${index + 1}`;
  const problem = showErrors && errors ? (errors.name ? 'Add a name' : errors.price ? 'Add the price' : 'Check the add-ons') : null;

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${item.quantity > 1 ? `${item.quantity} × ` : ''}${name}, ${total === null ? 'no price yet' : formatMoney(total, currency)}`}
      accessibilityHint="Opens this item to change it"
      testID={`item-row-${index}`}
      style={({ pressed }) => [styles.row, pressed && { backgroundColor: colors.surfaceMuted }]}>
      <View style={[styles.qty, { backgroundColor: colors.surfaceMuted }]}>
        <Text variant="captionStrong" numeric>
          {item.quantity}×
        </Text>
      </View>
      <View style={styles.body}>
        <Text variant="callout" tone={item.name.trim() ? 'default' : 'subtle'}>
          {name}
        </Text>
        {item.quantity > 1 && unit !== null && item.priceText.trim() ? (
          <Text variant="caption" tone="subtle" numeric>
            {formatMoney(unit, currency)} each
          </Text>
        ) : null}
        {item.addOns.map((a, i) => (
          <View key={a.id} style={styles.addOn}>
            <Text variant="caption" tone="muted" style={styles.flex}>
              + {a.name.trim() || 'Add-on'}
            </Text>
            <Text variant="caption" tone="muted" numeric>
              {addOnPrices[i] === null ? '?' : addOnPrices[i] === 0 ? 'free' : formatMoney(addOnPrices[i] ?? 0, currency)}
            </Text>
          </View>
        ))}
        {problem ? (
          <Text variant="captionStrong" tone="negative">
            {problem} — tap to fix
          </Text>
        ) : null}
      </View>
      <View style={styles.end}>
        <Text variant="bodyStrong" numeric tone={total === null ? 'subtle' : 'default'}>
          {total === null ? '—' : formatMoney(total, currency)}
        </Text>
        <Icon name="create-outline" size={16} color={colors.textSubtle} />
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.md, paddingVertical: spacing.md, paddingHorizontal: spacing.lg },
  qty: { minWidth: 32, paddingHorizontal: 6, paddingVertical: 2, borderRadius: 6, alignItems: 'center', marginTop: 1 },
  body: { flex: 1, minWidth: 0, gap: 2 },
  addOn: { flexDirection: 'row', gap: spacing.sm },
  flex: { flex: 1 },
  end: { alignItems: 'flex-end', gap: spacing.xs },
});
