import { emptyReceiptDraft, evaluateReceipt } from '../receiptForm';
import { draftFromScan, normalizePrinted, type ScannedReceipt } from '../scan';

jest.mock('expo-image-manipulator', () => ({ ImageManipulator: {}, SaveFormat: { JPEG: 'jpeg' } }));

const scan: ScannedReceipt = {
  merchant: 'Burger Bar',
  currency: 'EUR',
  items: [
    { name: 'Truffle fries', quantity: 1, unitPrice: '6,50', addOns: [{ name: 'Truffle mayo', price: '1,50' }, { name: 'Extra cheese', price: '€2.00' }] },
    { name: 'Smash burger', quantity: 2, unitPrice: '12.50', addOns: [] },
    { name: '  ', quantity: 1, unitPrice: '1', addOns: [] },
  ],
  tax: '',
  serviceCharge: '4,10',
  tip: '0.00',
  discount: '-1.00',
  total: '€ 44,10',
};

describe('normalizePrinted', () => {
  it('handles symbols, signs and either decimal separator', () => {
    expect(normalizePrinted('€ 12,50', 'EUR')).toBe('12.50');
    expect(normalizePrinted('-2.00', 'EUR')).toBe('2.00');
    expect(normalizePrinted('1.234,00', 'EUR')).toBe('1234.00');
    expect(normalizePrinted('¥1,200', 'JPY')).toBe('1200');
    expect(normalizePrinted('', 'EUR')).toBe('');
  });
});

describe('draftFromScan', () => {
  it('turns a scan into an editable bill with add-ons under their dish', () => {
    const draft = draftFromScan(scan, 'EUR', emptyReceiptDraft());
    expect(draft.description).toBe('Burger Bar');
    expect(draft.items.map((i) => [i.name, i.quantity, i.priceText])).toEqual([
      ['Truffle fries', 1, '6.50'],
      ['Smash burger', 2, '12.50'],
    ]);
    expect(draft.items[0].addOns.map((a) => [a.name, a.priceText])).toEqual([
      ['Truffle mayo', '1.50'],
      ['Extra cheese', '2.00'],
    ]);
    expect(draft.adjustments.serviceCharge).toEqual({ mode: 'amount', text: '4.10' });
    expect(draft.adjustments.tip.text).toBe('');
    expect(draft.adjustments.discount).toEqual({ mode: 'amount', text: '1.00' });

    // 6.50 + 1.50 + 2.00 + 25.00 = 35.00; + 4.10 service − 1.00 discount = 38.10
    const evaluation = evaluateReceipt(draft, 'EUR', ['me']);
    expect(evaluation.split?.total).toBe(3810);
    expect(evaluation.printedTotalDifference).toBe(3810 - 4410);
  });

  it('keeps a description the user already typed', () => {
    const current = { ...emptyReceiptDraft(), description: 'Friday dinner' };
    expect(draftFromScan(scan, 'EUR', current).description).toBe('Friday dinner');
  });
});
