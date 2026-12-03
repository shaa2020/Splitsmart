import { splitByShares, splitEqually } from './split';
import type { ExpenseShare, MinorUnits } from './types';

/**
 * An extra attached to a dish on the receipt, e.g. "Extra cheese" under
 * "Truffle fries". Its cost is always shared by the people who share the dish.
 */
export interface ReceiptAddOn {
  id: string;
  name: string;
  /** Price as printed on the receipt line (may be 0 for free modifiers). */
  price: MinorUnits;
}

export interface ReceiptItem {
  id: string;
  name: string;
  quantity: number;
  /** Price of one unit, excluding add-ons. */
  unitPrice: MinorUnits;
  addOns: ReceiptAddOn[];
  /** Members who had this item. Shared items are split equally between them. */
  claimedBy: string[];
}

/** A charge or discount entered either as a fixed amount or a percentage of the subtotal. */
export type Adjustment = { mode: 'amount'; amount: MinorUnits } | { mode: 'percent'; basisPoints: number };

export interface Receipt {
  items: ReceiptItem[];
  tax: Adjustment;
  serviceCharge: Adjustment;
  tip: Adjustment;
  discount: Adjustment;
}

export const NO_ADJUSTMENT: Adjustment = { mode: 'amount', amount: 0 };

export interface PersonBreakdown {
  memberId: string;
  /** Items and add-ons this person had. */
  items: MinorUnits;
  /** Their proportional share of tax + service + tip − discount. */
  extras: MinorUnits;
  total: MinorUnits;
}

export interface ReceiptSplit {
  subtotal: MinorUnits;
  tax: MinorUnits;
  serviceCharge: MinorUnits;
  tip: MinorUnits;
  discount: MinorUnits;
  total: MinorUnits;
  people: PersonBreakdown[];
  shares: ExpenseShare[];
  unclaimedItemIds: string[];
  /** Per item, the amount each claimant pays for it (item + add-ons). */
  itemShares: Record<string, ExpenseShare[]>;
}

export function itemTotal(item: Pick<ReceiptItem, 'quantity' | 'unitPrice' | 'addOns'>): MinorUnits {
  return item.quantity * item.unitPrice + item.addOns.reduce((sum, a) => sum + a.price, 0);
}

export function resolveAdjustment(adjustment: Adjustment, subtotal: MinorUnits): MinorUnits {
  return adjustment.mode === 'amount' ? adjustment.amount : Math.round((subtotal * adjustment.basisPoints) / 10_000);
}

/** Distributes `amount` (may be negative) in proportion to `weights`, summing exactly to `amount`. */
function distribute(amount: number, weights: { memberId: string; weight: number }[]): Record<string, number> {
  const result: Record<string, number> = {};
  for (const w of weights) result[w.memberId] = 0;
  if (amount === 0) return result;
  const parts = splitByShares(Math.abs(amount), weights.map((w) => ({ memberId: w.memberId, shares: w.weight })));
  for (const p of parts) result[p.memberId] = Math.sign(amount) * p.amount;
  return result;
}

/**
 * Works out what each member owes for an itemised receipt.
 * `memberOrder` fixes the order used for rounding so results are deterministic.
 */
export function computeReceiptSplit(receipt: Receipt, memberOrder: string[]): ReceiptSplit {
  const itemsByPerson: Record<string, number> = Object.fromEntries(memberOrder.map((id) => [id, 0]));
  const itemShares: Record<string, ExpenseShare[]> = {};
  const unclaimedItemIds: string[] = [];
  let subtotal = 0;

  for (const item of receipt.items) {
    const total = itemTotal(item);
    subtotal += total;
    const claimants = memberOrder.filter((id) => item.claimedBy.includes(id));
    if (claimants.length === 0) {
      unclaimedItemIds.push(item.id);
      itemShares[item.id] = [];
      continue;
    }
    const shares = splitEqually(total, claimants);
    itemShares[item.id] = shares;
    for (const s of shares) itemsByPerson[s.memberId] += s.amount;
  }

  const tax = resolveAdjustment(receipt.tax, subtotal);
  const serviceCharge = resolveAdjustment(receipt.serviceCharge, subtotal);
  const tip = resolveAdjustment(receipt.tip, subtotal);
  const discount = resolveAdjustment(receipt.discount, subtotal);
  const total = subtotal + tax + serviceCharge + tip - discount;

  // Extras follow what each person ordered, so a light eater pays less service charge.
  const weights = memberOrder.map((memberId) => ({ memberId, weight: itemsByPerson[memberId] })).filter((w) => w.weight > 0);
  const extras = distribute(tax + serviceCharge + tip - discount, weights);

  const people = memberOrder
    .filter((id) => itemsByPerson[id] > 0 || (extras[id] ?? 0) !== 0)
    .map((memberId) => {
      const personExtras = extras[memberId] ?? 0;
      return { memberId, items: itemsByPerson[memberId], extras: personExtras, total: itemsByPerson[memberId] + personExtras };
    });

  return {
    subtotal,
    tax,
    serviceCharge,
    tip,
    discount,
    total,
    people,
    shares: people.filter((p) => p.total > 0).map((p) => ({ memberId: p.memberId, amount: p.total })),
    unclaimedItemIds,
    itemShares,
  };
}

const OPEN_CLAIM = '__unclaimed__';

/**
 * Shares for a saved itemised bill, including one that is still open because
 * not everyone has picked their items yet. Unclaimed items (with their part of
 * tax, service, tip and discount) stay with the person who paid until someone
 * claims them, so balances always add up to the bill total.
 */
export function receiptShares(receipt: Receipt, memberOrder: string[], paidBy: string): ExpenseShare[] {
  const items = receipt.items.map((item) =>
    item.claimedBy.some((id) => memberOrder.includes(id)) ? item : { ...item, claimedBy: [OPEN_CLAIM] },
  );
  const split = computeReceiptSplit({ ...receipt, items }, [...memberOrder, OPEN_CLAIM]);
  const byMember = new Map<string, number>();
  for (const share of split.shares) {
    const id = share.memberId === OPEN_CLAIM ? paidBy : share.memberId;
    byMember.set(id, (byMember.get(id) ?? 0) + share.amount);
  }
  return [...byMember].map(([memberId, amount]) => ({ memberId, amount }));
}
