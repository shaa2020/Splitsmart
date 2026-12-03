import { emptyReceiptDraft, evaluateReceipt, parsePercent, type ReceiptDraft } from '../receiptForm';

const members = ['me', 'ana'];

function draft(overrides: Partial<ReceiptDraft> = {}): ReceiptDraft {
  return {
    ...emptyReceiptDraft(),
    description: 'Burger Bar',
    items: [
      {
        id: 'fries',
        name: 'Truffle fries',
        quantity: 1,
        priceText: '6.00',
        addOns: [
          { id: 'mayo', name: 'Mayo', priceText: '1.50' },
          { id: 'cheese', name: 'Extra cheese', priceText: '2' },
        ],
        claimedBy: ['me'],
      },
      { id: 'burger', name: 'Burger', quantity: 1, priceText: '14', addOns: [], claimedBy: ['ana'] },
    ],
    ...overrides,
  };
}

describe('parsePercent', () => {
  it.each([
    ['', 0],
    ['10', 1000],
    ['12.5', 1250],
    ['12,5%', 1250],
    ['100', 10000],
  ])('parses %p', (text, expected) => expect(parsePercent(text)).toBe(expected));

  it.each(['abc', '101', '1.234', '-5'])('rejects %p', (text) => expect(parsePercent(text)).toBeNull());
});

describe('evaluateReceipt', () => {
  it('builds a receipt with add-ons attached to their dish', () => {
    const result = evaluateReceipt(draft(), 'EUR', members);
    expect(result.canSave).toBe(true);
    expect(result.receipt?.items[0].addOns.map((a) => a.price)).toEqual([150, 200]);
    expect(result.split?.shares).toEqual([
      { memberId: 'me', amount: 950 },
      { memberId: 'ana', amount: 1400 },
    ]);
  });

  it('requires prices and names, but allows free add-ons', () => {
    const d = draft();
    d.items[0].priceText = '';
    d.items[0].addOns[0].priceText = '';
    d.items[1].name = ' ';
    const result = evaluateReceipt(d, 'EUR', members);
    expect(result.errors.items.fries).toEqual({ price: 'Price required' });
    expect(result.errors.items.burger).toEqual({ name: 'Name required' });
    expect(result.canSave).toBe(false);
  });

  it('cannot be saved until every item is claimed', () => {
    const d = draft();
    d.items[1].claimedBy = [];
    const result = evaluateReceipt(d, 'EUR', members);
    expect(result.itemsReady).toBe(true);
    expect(result.canSave).toBe(false);
    expect(result.split?.unclaimedItemIds).toEqual(['burger']);
  });

  it('applies percentage service charge and compares with the printed total', () => {
    const d = draft({ printedTotalText: '25.85' });
    d.adjustments.serviceCharge = { mode: 'percent', text: '10' };
    const result = evaluateReceipt(d, 'EUR', members);
    expect(result.split?.total).toBe(2585);
    expect(result.printedTotalDifference).toBe(0);

    const typo = evaluateReceipt({ ...d, printedTotalText: '26.85' }, 'EUR', members);
    expect(typo.printedTotalDifference).toBe(-100);
  });

  it('flags invalid adjustments', () => {
    const d = draft();
    d.adjustments.tax = { mode: 'percent', text: '150' };
    const result = evaluateReceipt(d, 'EUR', members);
    expect(result.errors.adjustments.tax).toBeDefined();
    expect(result.canSave).toBe(false);
  });
});
