import { getCurrency } from './currencies';
import type { CurrencyCode, MinorUnits } from './types';

const MAX_MAJOR_DIGITS = 12;

/**
 * Parses user-entered text into integer minor units.
 * Accepts "12", "12.5", "12,50", "1,234.56", "1.234,56" and "1 234,56".
 * Returns `null` for anything that isn't a valid positive amount for the currency.
 */
export function parseAmount(input: string, currency: CurrencyCode): MinorUnits | null {
  const { decimals } = getCurrency(currency);
  let text = input.trim().replace(/[\s ']/g, '');
  if (!text || !/^[0-9.,]+$/.test(text)) return null;

  const lastDot = text.lastIndexOf('.');
  const lastComma = text.lastIndexOf(',');
  let decimalSep: '.' | ',' | null = null;

  if (lastDot >= 0 && lastComma >= 0) {
    decimalSep = lastDot > lastComma ? '.' : ',';
  } else if (lastDot >= 0 || lastComma >= 0) {
    const sep = lastDot >= 0 ? '.' : ',';
    const parts = text.split(sep);
    const tail = parts[parts.length - 1];
    // A single separator is a decimal point, except a comma followed by exactly
    // three digits in a currency with fewer decimals ("1,000" -> one thousand).
    // A lone dot is always decimal, so ambiguous input like "12.345" USD is
    // rejected instead of silently read as twelve thousand.
    // Repeated separators ("1,000,000") always group thousands.
    if (parts.length === 2 && !(sep === ',' && tail.length === 3 && decimals < 3)) {
      decimalSep = sep;
    }
  }

  let whole = text;
  let fraction = '';
  if (decimalSep) {
    const idx = text.lastIndexOf(decimalSep);
    whole = text.slice(0, idx);
    fraction = text.slice(idx + 1);
  }
  whole = whole.replace(/[.,]/g, '');
  if (fraction.includes('.') || fraction.includes(',')) return null;
  if (fraction.length > decimals) return null;
  if (!whole && !fraction) return null;
  if (whole.length > MAX_MAJOR_DIGITS) return null;

  text = (whole || '0') + fraction.padEnd(decimals, '0');
  const value = Number.parseInt(text, 10);
  return Number.isSafeInteger(value) && value > 0 ? value : null;
}

/** Converts minor units into a major-unit number. Use only for display/formatting. */
export function toMajor(amount: MinorUnits, currency: CurrencyCode): number {
  return amount / 10 ** getCurrency(currency).decimals;
}

export interface FormatOptions {
  /** Prefix positive values with "+". */
  signed?: boolean;
  locale?: string;
}

export function formatMoney(amount: MinorUnits, currency: CurrencyCode, options: FormatOptions = {}): string {
  const { decimals } = getCurrency(currency);
  const major = toMajor(Math.abs(amount), currency);
  let body: string;
  try {
    body = new Intl.NumberFormat(options.locale, {
      style: 'currency',
      currency,
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals,
    }).format(major);
  } catch {
    body = `${currency} ${major.toFixed(decimals)}`;
  }
  if (amount < 0) return `−${body}`;
  if (amount > 0 && options.signed) return `+${body}`;
  return body;
}

/** Formats minor units as plain editable text, e.g. 1250 USD -> "12.50". */
export function toInputString(amount: MinorUnits, currency: CurrencyCode): string {
  const { decimals } = getCurrency(currency);
  return (amount / 10 ** decimals).toFixed(decimals);
}

/** Like `parseAmount`, but empty input or zero is accepted as 0. Returns null if invalid. */
export function parseAmountOrZero(input: string | undefined, currency: CurrencyCode): MinorUnits | null {
  const t = (input ?? '').trim();
  if (!t || /^0+([.,]0*)?$/.test(t)) return 0;
  return parseAmount(t, currency);
}
