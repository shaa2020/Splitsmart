import { Pressable, StyleSheet, View } from 'react-native';

import { Button, CompactInput, Icon, Text } from '@/components/ui';
import { formatMoney, itemTotal, parseAmountOrZero, type CurrencyCode } from '@/domain';
import { radii, spacing, useTheme } from '@/theme';

import { emptyAddOn, type ItemDraft, type ItemErrors } from '../receiptForm';

interface ItemEditorProps {
  item: ItemDraft;
  index: number;
  currency: CurrencyCode;
  errors?: ItemErrors;
  showErrors: boolean;
  onChange: (item: ItemDraft) => void;
  onRemove: () => void;
  /** Collapses the editor back to a read-only row. */
  onDone?: () => void;
}

/** Edits one receipt line with its add-ons nested underneath (e.g. fries → mayo, extra cheese). */
export function ItemEditor({ item, index, currency, errors, showErrors, onChange, onRemove, onDone }: ItemEditorProps) {
  const { colors } = useTheme();
  const set = (patch: Partial<ItemDraft>) => onChange({ ...item, ...patch });
  const unit = parseAmountOrZero(item.priceText, currency);
  const addOnPrices = item.addOns.map((a) => parseAmountOrZero(a.priceText, currency));
  const total =
    unit !== null && addOnPrices.every((p) => p !== null)
      ? itemTotal({ quantity: item.quantity, unitPrice: unit, addOns: addOnPrices.map((price, i) => ({ id: String(i), name: '', price: price ?? 0 })) })
      : null;
  const label = item.name.trim() || `Item ${index + 1}`;

  return (
    <View style={[styles.card, { backgroundColor: colors.surfaceMuted }]} testID={`item-editor-${index}`}>
      <View style={styles.row}>
        <CompactInput
          value={item.name}
          onChangeText={(name) => set({ name })}
          placeholder="Item, e.g. Truffle fries"
          accessibilityLabel={`Item ${index + 1} name`}
          invalid={showErrors && !!errors?.name}
          style={[styles.flex, styles.name]}
          maxLength={80}
          multiline
          blurOnSubmit
          testID={`item-name-${index}`}
        />
        <Pressable onPress={onRemove} accessibilityRole="button" accessibilityLabel={`Remove ${label}`} hitSlop={8} style={styles.iconBtn}>
          <Icon name="trash-outline" size={18} color={colors.textSubtle} />
        </Pressable>
      </View>

      <View style={styles.row}>
        <View style={styles.qty}>
          <QtyButton icon="remove" label={`Decrease quantity of ${label}`} disabled={item.quantity <= 1} onPress={() => set({ quantity: Math.max(1, item.quantity - 1) })} />
          <Text variant="bodyStrong" numeric style={styles.qtyValue} accessibilityLabel={`Quantity ${item.quantity}`}>
            {item.quantity}×
          </Text>
          <QtyButton icon="add" label={`Increase quantity of ${label}`} onPress={() => set({ quantity: Math.min(99, item.quantity + 1) })} />
        </View>
        <CompactInput
          value={item.priceText}
          onChangeText={(priceText) => set({ priceText })}
          placeholder="Price each"
          keyboardType="decimal-pad"
          accessibilityLabel={`${label} price each`}
          invalid={showErrors && !!errors?.price}
          align="right"
          style={styles.price}
          testID={`item-price-${index}`}
        />
      </View>

      {item.addOns.map((addOn, i) => (
        <View key={addOn.id} style={styles.addOnRow}>
          <View style={[styles.connector, { borderColor: colors.borderStrong }]} />
          <CompactInput
            value={addOn.name}
            onChangeText={(name) => set({ addOns: item.addOns.map((a) => (a.id === addOn.id ? { ...a, name } : a)) })}
            placeholder="Add-on, e.g. Extra cheese"
            accessibilityLabel={`Add-on ${i + 1} for ${label}`}
            invalid={showErrors && !!errors?.addOns?.[addOn.id] && !addOn.name.trim()}
            style={styles.flex}
            maxLength={60}
            testID={`addon-name-${index}-${i}`}
          />
          <CompactInput
            value={addOn.priceText}
            onChangeText={(priceText) => set({ addOns: item.addOns.map((a) => (a.id === addOn.id ? { ...a, priceText } : a)) })}
            placeholder="0.00"
            keyboardType="decimal-pad"
            accessibilityLabel={`Price of add-on ${i + 1} for ${label}`}
            invalid={showErrors && !!errors?.addOns?.[addOn.id] && !!addOn.name.trim()}
            align="right"
            style={styles.addOnPrice}
            testID={`addon-price-${index}-${i}`}
          />
          <Pressable
            onPress={() => set({ addOns: item.addOns.filter((a) => a.id !== addOn.id) })}
            accessibilityRole="button"
            accessibilityLabel={`Remove add-on ${addOn.name || i + 1}`}
            hitSlop={8}
            style={styles.iconBtn}>
            <Icon name="close" size={16} color={colors.textSubtle} />
          </Pressable>
        </View>
      ))}

      <View style={styles.footer}>
        <Button
          label="Add-on"
          icon="add"
          variant="ghost"
          size="sm"
          onPress={() => set({ addOns: [...item.addOns, emptyAddOn()] })}
          accessibilityHint={`Adds an extra like sauce or cheese to ${label}`}
          testID={`add-addon-${index}`}
        />
        <View style={styles.footerEnd}>
          <Text variant="captionStrong" tone={total === null ? 'subtle' : 'default'} numeric>
            {total === null ? '—' : formatMoney(total, currency)}
          </Text>
          {onDone ? <Button label="Done" size="sm" variant="secondary" onPress={onDone} testID={`item-done-${index}`} /> : null}
        </View>
      </View>
      {showErrors && errors ? (
        <Text variant="caption" tone="negative">
          {[errors.name, errors.price, ...Object.values(errors.addOns ?? {}).map((e) => `Add-on: ${e}`)].filter(Boolean).join(' · ')}
        </Text>
      ) : null}
    </View>
  );
}

function QtyButton({ icon, label, onPress, disabled }: { icon: 'add' | 'remove'; label: string; onPress: () => void; disabled?: boolean }) {
  const { colors } = useTheme();
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={({ pressed }) => [styles.qtyBtn, { backgroundColor: colors.surface, opacity: disabled ? 0.4 : pressed ? 0.7 : 1 }]}>
      <Icon name={icon} size={16} color={colors.text} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: { gap: spacing.sm, padding: spacing.md, borderRadius: radii.md },
  name: { paddingVertical: spacing.sm, textAlignVertical: 'top' },
  footerEnd: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  flex: { flex: 1 },
  iconBtn: { width: 32, height: 32, alignItems: 'center', justifyContent: 'center' },
  qty: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  qtyValue: { minWidth: 32, textAlign: 'center' },
  qtyBtn: { width: 32, height: 32, borderRadius: radii.pill, alignItems: 'center', justifyContent: 'center' },
  price: { flex: 1 },
  addOnRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingLeft: spacing.xs },
  connector: { width: 14, height: 22, borderLeftWidth: 1.5, borderBottomWidth: 1.5, borderBottomLeftRadius: 6, marginTop: -18 },
  addOnPrice: { width: 88 },
  footer: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginLeft: -spacing.md },
});
