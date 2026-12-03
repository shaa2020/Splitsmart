import { formatMoney, parseAmount, toInputString } from '../money';

describe('parseAmount', () => {
  it.each([
    ['12', 'USD', 1200],
    ['12.5', 'USD', 1250],
    ['12.50', 'USD', 1250],
    ['12,50', 'EUR', 1250],
    ['1,234.56', 'USD', 123456],
    ['1.234,56', 'EUR', 123456],
    ['1 234,56', 'EUR', 123456],
    ['1,000', 'USD', 100000],
    ['1,000,000', 'USD', 100000000],
    ['0.01', 'USD', 1],
    ['1500', 'JPY', 1500],
    ['1,500', 'JPY', 1500],
    ['1.500.000', 'JPY', 1500000],
    ['1.250', 'KWD', 1250],
  ])('parses %p in %s as %p minor units', (input, currency, expected) => {
    expect(parseAmount(input, currency)).toBe(expected);
  });

  it.each([
    ['', 'USD'],
    ['abc', 'USD'],
    ['-5', 'USD'],
    ['0', 'USD'],
    ['0.00', 'USD'],
    ['12.345', 'USD'],
    ['12.5', 'JPY'],
    ['9999999999999', 'USD'],
  ])('rejects %p in %s', (input, currency) => {
    expect(parseAmount(input, currency)).toBeNull();
  });
});

describe('formatMoney', () => {
  it('formats with the currency precision', () => {
    expect(formatMoney(123456, 'USD', { locale: 'en-US' })).toBe('$1,234.56');
    expect(formatMoney(1500, 'JPY', { locale: 'en-US' })).toBe('¥1,500');
  });

  it('marks negative and optionally positive amounts', () => {
    expect(formatMoney(-500, 'USD', { locale: 'en-US' })).toBe('−$5.00');
    expect(formatMoney(500, 'USD', { locale: 'en-US', signed: true })).toBe('+$5.00');
    expect(formatMoney(0, 'USD', { locale: 'en-US', signed: true })).toBe('$0.00');
  });
});

describe('toInputString', () => {
  it('round-trips with parseAmount', () => {
    expect(toInputString(1250, 'USD')).toBe('12.50');
    expect(parseAmount(toInputString(1250, 'USD'), 'USD')).toBe(1250);
    expect(toInputString(1500, 'JPY')).toBe('1500');
  });
});
