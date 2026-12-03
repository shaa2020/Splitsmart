/** ISO 4217 currency code, e.g. "USD". */
export type CurrencyCode = string;

/**
 * Money is always stored as an integer number of minor units (cents, pence,
 * yen...) to avoid floating-point rounding errors.
 */
export type MinorUnits = number;

export interface Member {
  id: string;
  name: string;
  /** True for the person using this device. */
  isCurrentUser?: boolean;
}

export interface Group {
  id: string;
  name: string;
  emoji: string;
  currency: CurrencyCode;
  members: Member[];
  /** Locally generated code. Becomes server-issued once the backend is connected. */
  inviteCode: string;
  createdAt: string;
  isSample?: boolean;
}

export type SplitMethod = 'equal' | 'exact' | 'shares' | 'itemized';

export interface ExpenseShare {
  memberId: string;
  amount: MinorUnits;
  /** Only present for share-based splits. */
  shares?: number;
}

export interface Expense {
  id: string;
  groupId: string;
  description: string;
  amount: MinorUnits;
  currency: CurrencyCode;
  paidBy: string;
  splitMethod: SplitMethod;
  shares: ExpenseShare[];
  /** Line items, add-ons and charges for itemized expenses. */
  receipt?: import('./receipt').Receipt;
  createdAt: string;
}

/** A payment one member made to another outside the app, recorded manually. */
export interface Settlement {
  id: string;
  groupId: string;
  fromMemberId: string;
  toMemberId: string;
  amount: MinorUnits;
  currency: CurrencyCode;
  createdAt: string;
}

export interface Transfer {
  from: string;
  to: string;
  amount: MinorUnits;
}
