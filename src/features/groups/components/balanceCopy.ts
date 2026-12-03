import { formatMoney, type CurrencyCode } from '@/domain';
import type { TextTone } from '@/components/ui';

export function describeMyBalance(amount: number, currency: CurrencyCode): { label: string; value: string; tone: TextTone } {
  if (amount > 0) return { label: "You're owed", value: formatMoney(amount, currency), tone: 'positive' };
  if (amount < 0) return { label: 'You owe', value: formatMoney(-amount, currency), tone: 'negative' };
  return { label: 'All settled', value: formatMoney(0, currency), tone: 'subtle' };
}
