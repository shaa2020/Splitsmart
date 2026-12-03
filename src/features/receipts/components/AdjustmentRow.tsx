import { Pressable, StyleSheet, View } from 'react-native';

import { CompactInput, Text } from '@/components/ui';
import { formatMoney, type CurrencyCode } from '@/domain';
import { radii, spacing, useTheme } from '@/theme';

import type { AdjustmentDraft } from '../receiptForm';

interface AdjustmentRowProps {
  label: string;
  draft: AdjustmentDraft;
  currency: CurrencyCode;
  /** Resolved amount, shown next to percentage inputs. */
  resolved: number | null;
  error?: string;
  negative?: boolean;
  onChange: (draft: AdjustmentDraft) => void;
}

export function AdjustmentRow({ label, draft, currency, resolved, error, negative, onChange }: AdjustmentRowProps) {
  const { colors } = useTheme();
  return (
    <View style={styles.wrap}>
      <View style={styles.row}>
        <Text variant="callout" style={styles.label}>
          {label}
        </Text>
        <View style={[styles.toggle, { backgroundColor: colors.surfaceMuted }]} accessibilityRole="radiogroup" accessibilityLabel={`${label} type`}>
          {(['percent', 'amount'] as const).map((mode) => {
            const active = draft.mode === mode;
            return (
              <Pressable
                key={mode}
                onPress={() => onChange({ mode, text: '' })}
                accessibilityRole="radio"
                accessibilityState={{ checked: active }}
                accessibilityLabel={`${label} as ${mode === 'percent' ? 'percentage' : 'amount'}`}
                style={[styles.toggleBtn, active && { backgroundColor: colors.surface }]}>
                <Text variant="captionStrong" tone={active ? 'default' : 'muted'}>
                  {mode === 'percent' ? '%' : currency}
                </Text>
              </Pressable>
            );
          })}
        </View>
        <CompactInput
          value={draft.text}
          onChangeText={(text) => onChange({ ...draft, text })}
          placeholder="0"
          keyboardType="decimal-pad"
          accessibilityLabel={`${label} ${draft.mode === 'percent' ? 'percentage' : 'amount'}`}
          invalid={!!error}
          align="right"
          style={styles.input}
        />
      </View>
      {error ? (
        <Text variant="caption" tone="negative" align="right">
          {error}
        </Text>
      ) : draft.mode === 'percent' && resolved ? (
        <Text variant="caption" tone="subtle" align="right" numeric>
          {negative ? '−' : '+'}
          {formatMoney(resolved, currency)}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 2 },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  label: { flex: 1 },
  toggle: { flexDirection: 'row', padding: 3, borderRadius: radii.sm, gap: 2 },
  toggleBtn: { paddingHorizontal: spacing.sm, paddingVertical: spacing.xs, borderRadius: 6, minWidth: 34, alignItems: 'center' },
  input: { width: 96 },
});
