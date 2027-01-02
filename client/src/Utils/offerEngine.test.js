import { calculateExchangeCartWithOffers, getLockedExchangeReturn, rebalanceExchangeQty, getReopenedOfferValues } from './offerEngine';

const offer = {
  id: 7, name: '20% Off', discountType: 'Percentage', discountValue: 20,
  scopeMode: 'Item', OfferScope: [{ refId: 1 }], OfferRule: [], OfferTier: [],
};
const key = '1-0-0-';
const newItem = { id: 1, itemId: 1, qty: 1, price: 500, salesPrice: 500 };
const otherReturn = { id: 2, itemId: 2, qty: 1, originalQty: 1, price: 300, originalPrice: 300, originalSalesPrice: 300, isReturn: true };
const sameReturn = {
  id: 1, itemId: 1, qty: 1, originalQty: 2, price: 400, originalPrice: 400, originalSalesPrice: 500,
  isReturn: true, originalOfferId: 7, appliedOfferSnapshot: offer,
};

const run = (cart, selection) => calculateExchangeCartWithOffers(cart, [offer], selection).cartWithOffers;
const soldItem = (rows) => rows.find((i) => !i.isReturn);

describe('calculateExchangeCartWithOffers - offer removed by the user', () => {
  beforeAll(() => jest.spyOn(console, 'log').mockImplementation(() => {}));
  afterAll(() => console.log.mockRestore());

  it.each([
    ['a different item is returned', otherReturn, newItem],
    ['the same item is returned', sameReturn, newItem],
    ['an exchange item has no matching return', otherReturn, { ...newItem, isExchangeItem: true }],
    ['a saved bill is edited', otherReturn, { ...newItem, price: 400, originalSalesPrice: 500, originalOfferId: 7, appliedOfferId: 7, appliedOfferName: '20% Off', appliedOfferSnapshot: offer }],
  ])('restores the normal price when %s', (_, returned, item) => {
    expect(soldItem(run([returned, item], { [key]: null }))).toMatchObject({
      price: 500, priceType: 'SalesPrice', appliedOfferName: null, appliedOfferId: null, appliedOfferSnapshot: null,
    });
  });

  it('still applies offers that are selected or not yet chosen', () => {
    expect(soldItem(run([otherReturn, newItem], { [key]: 7 }))).toMatchObject({ price: 400, appliedOfferId: 7 });
    expect(soldItem(run([otherReturn, newItem], {}))).toMatchObject({ price: 400, appliedOfferId: 7 });
  });

  it('does not change the returned item', () => {
    const returned = (selection) => run([sameReturn, newItem], selection).find((i) => i.isReturn);
    expect(returned({ [key]: null })).toEqual(returned({}));
  });
});

describe('like-for-like exchange', () => {
  beforeAll(() => jest.spyOn(console, 'log').mockImplementation(() => {}));
  afterAll(() => console.log.mockRestore());

  const five = { ...offer, name: '5 % OFFER', discountValue: 5 };
  const returned = { id: 1, itemId: 1, qty: 1, originalQty: 1, price: 152, originalPrice: 152, originalSalesPrice: 160, isReturn: true, originalOfferId: 7, appliedOfferSnapshot: five };
  const extra = { id: 1, itemId: 1, qty: 1, price: 160, salesPrice: 160 };
  const exchange = { ...extra, isExchangeItem: true };
  const prices = (cart, active, selection) =>
    calculateExchangeCartWithOffers(cart, active, selection).cartWithOffers.map((i) => i.price);

  it('applies the offer to the extra item by default and removes it from that item only', () => {
    const cart = [extra, exchange, returned];
    expect(prices(cart, [five], {})).toEqual([152, 152, 152]);
    expect(prices(cart, [five], { [key]: 7 })).toEqual([152, 152, 152]);
    expect(prices(cart, [five], { [key]: null })).toEqual([160, 152, 152]);
  });

  it('keeps the exchange price for return 1, take 3', () => {
    expect(prices([{ ...extra, qty: 2 }, exchange, returned], [five], { [key]: null })).toEqual([160, 152, 152]);
  });

  it.each([
    ['switched off', five],
    ['expired', { ...five, validTo: '2020-01-01' }],
  ])('keeps the exchange price when the offer is %s', (_, snapshot) => {
    expect(prices([extra, exchange, { ...returned, appliedOfferSnapshot: snapshot }], [], {})).toEqual([160, 152, 152]);
  });

  it('leaves old bills without saved offer details unlocked', () => {
    expect(getLockedExchangeReturn(exchange, [{ ...returned, appliedOfferSnapshot: null }])).toBeNull();
  });

  it('locks only the same variant, up to the returned quantity', () => {
    expect(getLockedExchangeReturn(exchange, [returned])).toBe(returned);
    expect(getLockedExchangeReturn(extra, [returned])).toBeNull();
    expect(getLockedExchangeReturn({ ...exchange, sizeId: 9 }, [returned])).toBeNull();
    expect(getLockedExchangeReturn({ ...exchange, qty: 2 }, [returned])).toBeNull();
    expect(getLockedExchangeReturn(exchange, [{ ...returned, originalOfferId: null, appliedOfferSnapshot: null }])).toBeNull();
  });

  it('moves quantity between the exchange and extra rows when the returned quantity changes', () => {
    const allocate = (qty) => [{ storeId: 1, qty }];
    const split = (cart) => cart.filter((i) => !i.isReturn).map((i) => [!!i.isExchangeItem, i.qty, i.fulfillments[0].qty]);
    const reducedReturn = { ...returned, qty: 1, originalQty: 3 };
    const reduced = rebalanceExchangeQty([{ ...exchange, qty: 3 }, reducedReturn], reducedReturn, allocate);
    expect(split(reduced)).toEqual([[false, 2, 2], [true, 1, 1]]);

    const fullReturn = { ...reducedReturn, qty: 3 };
    expect(split(rebalanceExchangeQty(reduced, fullReturn, allocate))).toEqual([[true, 3, 3]]);

    const untouched = [extra, reducedReturn];
    expect(rebalanceExchangeQty(untouched, reducedReturn, allocate)).toBe(untouched);
  });
});

describe('reopening a saved exchange bill', () => {
  beforeAll(() => jest.spyOn(console, 'log').mockImplementation(() => {}));
  afterAll(() => console.log.mockRestore());

  const qtyOffer = {
    ...offer, discountValue: 5,
    OfferRule: [{ logic: 'AND', conditions: { rules: [{ field: 'Minimum Quantity', operator: '>=', value: 2 }] } }],
    inScopeItems: [{ id: 1, itemId: 1, qty: 2, price: 160, salesPrice: 160 }],
  };
  // Returned 1 of 2: the remaining one no longer meets the minimum quantity
  const fresh = { id: 1, itemId: 1, qty: 1, originalQty: 2, price: 152, originalPrice: 152, originalSalesPrice: 160, isReturn: true, originalOfferId: 7, appliedOfferSnapshot: qtyOffer };
  const other = { id: 2, itemId: 2, qty: 1, price: 300, salesPrice: 300 };
  const saved = { itemId: 1, qty: '1', price: '152', originalSalesPrice: null, isReturn: true };

  it('keeps the paid price and the offer reversal of a returned item', () => {
    const reopened = { ...fresh, ...saved, ...getReopenedOfferValues(saved, qtyOffer), price: 152, qty: 1 };
    const pick = ({ price, offerReversal }) => ({ price, offerReversal });
    const before = pick(run([fresh, other], {})[0]);
    expect(before).toEqual({ price: 152, offerReversal: 8 });
    expect(pick(run([reopened, other], {})[0])).toEqual(before);
  });

  it('uses the saved values for sold items and returns without snapshot details', () => {
    expect(getReopenedOfferValues({ itemId: 1, qty: '3', price: '152', originalSalesPrice: 160 }, qtyOffer))
      .toEqual({ originalQty: 3, originalPrice: 152, originalSalesPrice: 160 });
    expect(getReopenedOfferValues(saved, null)).toEqual({ originalQty: 1, originalPrice: 152, originalSalesPrice: null });
  });
});
