import { computeReceiptSplit, itemTotal, NO_ADJUSTMENT, receiptShares, type Receipt, type ReceiptItem } from '../receipt';

const members = ['me', 'ana', 'ben'];

function item(id: string, unitPrice: number, claimedBy: string[], extra: Partial<ReceiptItem> = {}): ReceiptItem {
  return { id, name: id, quantity: 1, unitPrice, addOns: [], claimedBy, ...extra };
}

function receipt(items: ReceiptItem[], extra: Partial<Receipt> = {}): Receipt {
  return { items, tax: NO_ADJUSTMENT, serviceCharge: NO_ADJUSTMENT, tip: NO_ADJUSTMENT, discount: NO_ADJUSTMENT, ...extra };
}

describe('itemTotal', () => {
  it('multiplies quantity and adds add-ons once', () => {
    expect(itemTotal({ quantity: 2, unitPrice: 450, addOns: [{ id: 'a', name: 'Mayo', price: 50 }] })).toBe(950);
  });
});

describe('computeReceiptSplit', () => {
  it('charges add-ons to whoever had the dish', () => {
    const fries = item('fries', 600, ['me'], {
      addOns: [
        { id: 'mayo', name: 'Truffle mayo', price: 150 },
        { id: 'cheese', name: 'Extra cheese', price: 200 },
      ],
    });
    const split = computeReceiptSplit(receipt([fries, item('burger', 1400, ['ana'])]), members);
    expect(split.shares).toEqual([
      { memberId: 'me', amount: 950 },
      { memberId: 'ana', amount: 1400 },
    ]);
  });

  it('splits a shared dish and its add-ons between the people who shared it', () => {
    const nachos = item('nachos', 1000, ['me', 'ana'], { addOns: [{ id: 'guac', name: 'Guacamole', price: 301 }] });
    const split = computeReceiptSplit(receipt([nachos]), members);
    expect(split.itemShares.nachos).toEqual([
      { memberId: 'me', amount: 651 },
      { memberId: 'ana', amount: 650 },
    ]);
    expect(split.total).toBe(1301);
  });

  it('shares tax, service and tip in proportion to what each person ordered', () => {
    const r = receipt([item('steak', 3000, ['me']), item('salad', 1000, ['ana'])], {
      serviceCharge: { mode: 'percent', basisPoints: 1000 }, // 10%
      tip: { mode: 'amount', amount: 400 },
    });
    const split = computeReceiptSplit(r, members);
    expect(split.subtotal).toBe(4000);
    expect(split.serviceCharge).toBe(400);
    expect(split.total).toBe(4800);
    expect(split.people).toEqual([
      { memberId: 'me', items: 3000, extras: 600, total: 3600 },
      { memberId: 'ana', items: 1000, extras: 200, total: 1200 },
    ]);
  });

  it('subtracts discounts proportionally and always sums to the total', () => {
    const r = receipt([item('a', 1001, ['me']), item('b', 999, ['ana']), item('c', 333, ['ben'])], {
      tax: { mode: 'percent', basisPoints: 825 },
      discount: { mode: 'amount', amount: 500 },
    });
    const split = computeReceiptSplit(r, members);
    expect(split.shares.reduce((s, x) => s + x.amount, 0)).toBe(split.total);
    expect(split.total).toBe(2333 + Math.round(2333 * 0.0825) - 500);
  });

  it('reports unclaimed items', () => {
    const split = computeReceiptSplit(receipt([item('a', 500, ['me']), item('b', 700, [])]), members);
    expect(split.unclaimedItemIds).toEqual(['b']);
    expect(split.subtotal).toBe(1200);
  });
});

describe('receiptShares (open bills)', () => {
  it('keeps unclaimed items, and their part of the service charge, with the payer', () => {
    const r = receipt([item('pizza', 1000, ['ana']), item('wine', 1000, [])], {
      serviceCharge: { mode: 'percent', basisPoints: 1000 },
    });
    const shares = receiptShares(r, members, 'me');
    expect(shares).toEqual(expect.arrayContaining([
      { memberId: 'ana', amount: 1100 },
      { memberId: 'me', amount: 1100 },
    ]));
    expect(shares.reduce((s, x) => s + x.amount, 0)).toBe(2200);
  });

  it('matches computeReceiptSplit once everything is claimed', () => {
    const r = receipt([item('pizza', 1001, ['ana', 'ben'])], { tip: { mode: 'amount', amount: 99 } });
    expect(receiptShares(r, members, 'me')).toEqual(computeReceiptSplit(r, members).shares);
  });

  it('gives the whole bill to the payer when nobody has claimed yet', () => {
    expect(receiptShares(receipt([item('a', 500, []), item('b', 250, [])]), members, 'ben')).toEqual([{ memberId: 'ben', amount: 750 }]);
  });
});
