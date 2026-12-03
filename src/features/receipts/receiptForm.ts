import {
  computeReceiptSplit,
  parseAmountOrZero,
  type Adjustment,
  type CurrencyCode,
  type Receipt,
  type ReceiptItem,
  type ReceiptSplit,
} from '@/domain';
import { createId } from '@/lib/ids';

export interface AddOnDraft {
  id: string;
  name: string;
  priceText: string;
}

export interface ItemDraft {
  id: string;
  name: string;
  quantity: number;
  priceText: string;
  addOns: AddOnDraft[];
  claimedBy: string[];
}

export interface AdjustmentDraft {
  mode: 'amount' | 'percent';
  text: string;
}

export type AdjustmentKey = 'tax' | 'serviceCharge' | 'tip' | 'discount';

export interface ReceiptDraft {
  description: string;
  items: ItemDraft[];
  adjustments: Record<AdjustmentKey, AdjustmentDraft>;
  /** Optional grand total printed on the receipt, used to catch typos. */
  printedTotalText: string;
}

export interface ItemErrors {
  name?: string;
  price?: string;
  addOns?: Record<string, string>;
}

export interface ReceiptEvaluation {
  receipt: Receipt | null;
  split: ReceiptSplit | null;
  errors: {
    description?: string;
    items: Record<string, ItemErrors>;
    adjustments: Partial<Record<AdjustmentKey, string>>;
    noItems?: string;
  };
  /** Difference between the printed total and the calculated total (null if not entered). */
  printedTotalDifference: number | null;
  /** Items are valid and priced, ready to assign to people. */
  itemsReady: boolean;
  /** Everything valid and every item claimed. */
  canSave: boolean;
}

export const emptyAddOn = (): AddOnDraft => ({ id: createId('add'), name: '', priceText: '' });

export const emptyItem = (): ItemDraft => ({ id: createId('itm'), name: '', quantity: 1, priceText: '', addOns: [], claimedBy: [] });

export function emptyReceiptDraft(): ReceiptDraft {
  return {
    description: '',
    items: [emptyItem()],
    adjustments: {
      tax: { mode: 'percent', text: '' },
      serviceCharge: { mode: 'percent', text: '' },
      tip: { mode: 'amount', text: '' },
      discount: { mode: 'amount', text: '' },
    },
    printedTotalText: '',
  };
}

/** Parses "12.5" or "12,5" into basis points (1250). Empty means 0. Returns null if invalid or over 100%. */
export function parsePercent(text: string): number | null {
  const t = text.trim().replace(',', '.').replace(/%$/, '').trim();
  if (!t) return 0;
  if (!/^\d{1,3}(\.\d{1,2})?$/.test(t)) return null;
  const bp = Math.round(Number.parseFloat(t) * 100);
  return bp <= 10_000 ? bp : null;
}

function parseAdjustment(draft: AdjustmentDraft, currency: CurrencyCode): Adjustment | null {
  if (draft.mode === 'percent') {
    const basisPoints = parsePercent(draft.text);
    return basisPoints === null ? null : { mode: 'percent', basisPoints };
  }
  const amount = parseAmountOrZero(draft.text, currency);
  return amount === null ? null : { mode: 'amount', amount };
}

export function evaluateReceipt(draft: ReceiptDraft, currency: CurrencyCode, memberOrder: string[]): ReceiptEvaluation {
  const errors: ReceiptEvaluation['errors'] = { items: {}, adjustments: {} };
  if (!draft.description.trim()) errors.description = 'Add a name, e.g. the restaurant';
  if (draft.items.length === 0) errors.noItems = 'Add at least one item';

  const items: ReceiptItem[] = [];
  for (const d of draft.items) {
    const itemErrors: ItemErrors = {};
    if (!d.name.trim()) itemErrors.name = 'Name required';
    const unitPrice = d.priceText.trim() ? parseAmountOrZero(d.priceText, currency) : null;
    if (unitPrice === null) itemErrors.price = d.priceText.trim() ? 'Invalid price' : 'Price required';

    const addOns = [];
    for (const a of d.addOns) {
      const price = parseAmountOrZero(a.priceText, currency);
      if (!a.name.trim() || price === null) {
        itemErrors.addOns = { ...itemErrors.addOns, [a.id]: !a.name.trim() ? 'Name required' : 'Invalid price' };
      } else {
        addOns.push({ id: a.id, name: a.name.trim(), price });
      }
    }
    if (Object.keys(itemErrors).length) errors.items[d.id] = itemErrors;
    items.push({ id: d.id, name: d.name.trim(), quantity: Math.max(1, d.quantity), unitPrice: unitPrice ?? 0, addOns, claimedBy: d.claimedBy });
  }

  const adjustments = {} as Record<AdjustmentKey, Adjustment>;
  for (const key of Object.keys(draft.adjustments) as AdjustmentKey[]) {
    const parsed = parseAdjustment(draft.adjustments[key], currency);
    if (parsed === null) errors.adjustments[key] = draft.adjustments[key].mode === 'percent' ? 'Enter a percentage up to 100' : 'Invalid amount';
    adjustments[key] = parsed ?? { mode: 'amount', amount: 0 };
  }

  const itemsValid = Object.keys(errors.items).length === 0 && !errors.noItems;
  const adjustmentsValid = Object.keys(errors.adjustments).length === 0;
  const receipt: Receipt | null = itemsValid && adjustmentsValid ? { items, ...adjustments } : null;
  const split = receipt ? computeReceiptSplit(receipt, memberOrder) : null;
  if (split && split.total <= 0) errors.noItems = 'The bill total must be more than zero';

  const printed = draft.printedTotalText.trim() ? parseAmountOrZero(draft.printedTotalText, currency) : null;
  const printedTotalDifference = split && printed !== null && printed > 0 ? split.total - printed : null;

  const itemsReady = !!split && split.total > 0 && !errors.description;
  return {
    receipt,
    split,
    errors,
    printedTotalDifference,
    itemsReady,
    canSave: itemsReady && split.unclaimedItemIds.length === 0 && split.shares.length > 0,
  };
}
