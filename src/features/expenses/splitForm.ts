import { parseAmount, splitByShares, splitEqually, type CurrencyCode, type ExpenseShare, type Member, type SplitMethod } from '@/domain';

export interface SplitFormValues {
  description: string;
  amountText: string;
  paidBy: string;
  method: SplitMethod;
  /** Member ids included in an equal split. */
  participants: string[];
  /** Raw text per member for exact splits. */
  exact: Record<string, string>;
  /** Whole-number shares per member for share splits. */
  shares: Record<string, number>;
}

export interface SplitPreview {
  amount: number | null;
  shares: ExpenseShare[];
  /** Exact mode only: total minus the entered amounts. */
  remaining: number;
  errors: {
    description?: string;
    amount?: string;
    split?: string;
    exact?: Record<string, string>;
  };
  isValid: boolean;
}

export function initialSplitValues(members: Member[], currentUserId: string): SplitFormValues {
  return {
    description: '',
    amountText: '',
    paidBy: members.some((m) => m.id === currentUserId) ? currentUserId : (members[0]?.id ?? ''),
    method: 'equal',
    participants: members.map((m) => m.id),
    exact: {},
    shares: Object.fromEntries(members.map((m) => [m.id, 1])),
  };
}

/** Empty or zero counts as 0; otherwise must be a valid amount. Returns null if invalid. */
function parseOptional(text: string | undefined, currency: CurrencyCode): number | null {
  const t = (text ?? '').trim();
  if (!t || /^0+([.,]0*)?$/.test(t)) return 0;
  return parseAmount(t, currency);
}

export function computeSplitPreview(values: SplitFormValues, members: Member[], currency: CurrencyCode): SplitPreview {
  const errors: SplitPreview['errors'] = {};
  const amount = parseAmount(values.amountText, currency);
  if (!values.description.trim()) errors.description = 'Add a short description';
  if (amount === null) errors.amount = values.amountText.trim() ? 'Enter a valid amount' : 'Enter the bill amount';

  let shares: ExpenseShare[] = [];
  let remaining = 0;
  const memberOrder = members.map((m) => m.id);

  if (values.method === 'equal') {
    const included = memberOrder.filter((id) => values.participants.includes(id));
    if (included.length === 0) errors.split = 'Choose at least one person to split with';
    else if (amount !== null) shares = splitEqually(amount, included);
  } else if (values.method === 'shares') {
    const entries = memberOrder.map((memberId) => ({ memberId, shares: Math.max(0, Math.floor(values.shares[memberId] ?? 0)) }));
    if (entries.every((e) => e.shares === 0)) errors.split = 'Give at least one person a share';
    else if (amount !== null) shares = splitByShares(amount, entries);
  } else {
    const exactErrors: Record<string, string> = {};
    let sum = 0;
    for (const memberId of memberOrder) {
      const parsed = parseOptional(values.exact[memberId], currency);
      if (parsed === null) exactErrors[memberId] = 'Invalid amount';
      else if (parsed > 0) {
        sum += parsed;
        shares.push({ memberId, amount: parsed });
      }
    }
    if (Object.keys(exactErrors).length) errors.exact = exactErrors;
    if (amount !== null) {
      remaining = amount - sum;
      if (!errors.exact && remaining !== 0) errors.split = remaining > 0 ? 'Assign the remaining amount' : 'Amounts add up to more than the total';
    }
    if (amount === null || errors.exact) shares = [];
  }

  if (!members.some((m) => m.id === values.paidBy)) errors.split = errors.split ?? 'Choose who paid';

  return { amount, shares, remaining, errors, isValid: Object.keys(errors).length === 0 && amount !== null && shares.length > 0 };
}
