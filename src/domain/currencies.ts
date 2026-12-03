import type { CurrencyCode } from './types';

export interface CurrencyInfo {
  code: CurrencyCode;
  name: string;
  /** Number of minor-unit digits (ISO 4217 exponent). */
  decimals: number;
  flag: string;
}

/** Curated list for the first release. Extend as markets are added. */
export const CURRENCIES: readonly CurrencyInfo[] = [
  { code: 'USD', name: 'US Dollar', decimals: 2, flag: '🇺🇸' },
  { code: 'EUR', name: 'Euro', decimals: 2, flag: '🇪🇺' },
  { code: 'GBP', name: 'British Pound', decimals: 2, flag: '🇬🇧' },
  { code: 'BDT', name: 'Bangladeshi Taka', decimals: 2, flag: '🇧🇩' },
  { code: 'INR', name: 'Indian Rupee', decimals: 2, flag: '🇮🇳' },
  { code: 'AED', name: 'UAE Dirham', decimals: 2, flag: '🇦🇪' },
  { code: 'SAR', name: 'Saudi Riyal', decimals: 2, flag: '🇸🇦' },
  { code: 'CAD', name: 'Canadian Dollar', decimals: 2, flag: '🇨🇦' },
  { code: 'AUD', name: 'Australian Dollar', decimals: 2, flag: '🇦🇺' },
  { code: 'SGD', name: 'Singapore Dollar', decimals: 2, flag: '🇸🇬' },
  { code: 'MYR', name: 'Malaysian Ringgit', decimals: 2, flag: '🇲🇾' },
  { code: 'CHF', name: 'Swiss Franc', decimals: 2, flag: '🇨🇭' },
  { code: 'JPY', name: 'Japanese Yen', decimals: 0, flag: '🇯🇵' },
  { code: 'KRW', name: 'South Korean Won', decimals: 0, flag: '🇰🇷' },
  { code: 'KWD', name: 'Kuwaiti Dinar', decimals: 3, flag: '🇰🇼' },
] as const;

export const DEFAULT_CURRENCY: CurrencyCode = 'USD';

export function getCurrency(code: CurrencyCode): CurrencyInfo {
  return (
    CURRENCIES.find((c) => c.code === code) ?? { code, name: code, decimals: 2, flag: '🏳️' }
  );
}
