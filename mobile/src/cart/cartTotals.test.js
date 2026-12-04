import { bookingSavings, buildCart, cartTotals } from './cartTotals';

const priced = (id, originalPrice, discountPercent = 0) => {
  const finalPrice = Math.round(originalPrice * (1 - discountPercent / 100));
  return { id, testName: id, pricing: { originalPrice, discountPercent, discountAmount: originalPrice - finalPrice, finalPrice } };
};

describe('cart totals', () => {
  it('adds up the server prices', () => {
    expect(cartTotals([priced('a', 299), priced('b', 550)])).toEqual({ count: 2, subtotal: 849, savings: 0, total: 849 });
  });

  it('includes the festival savings worked out by the server', () => {
    // 299 at 10% → 269 (saves 30); 550 at 25% → 413 (saves 137)
    expect(cartTotals([priced('a', 299, 10), priced('b', 550, 25)])).toEqual({ count: 2, subtotal: 849, savings: 167, total: 682 });
  });

  it('is zero for an empty cart', () => {
    expect(cartTotals([])).toEqual({ count: 0, subtotal: 0, savings: 0, total: 0 });
  });
});

describe('buildCart', () => {
  it('uses the latest catalogue and keeps removed tests out of the total', () => {
    const cart = buildCart(['a', 'gone', 'b'], [priced('a', 100), priced('b', 200)]);
    expect(cart.items.map(item => [item.id, Boolean(item.test)])).toEqual([['a', true], ['gone', false], ['b', true]]);
    expect(cart.unavailableIds).toEqual(['gone']);
    expect(cart.totals.total).toBe(300);
  });
});

describe('bookingSavings', () => {
  it('reads the savings from the prices stored with the booking', () => {
    const booking = { tests: [{ sellingPrice: 269, originalPrice: 299, discountPercent: 10 }, { sellingPrice: 550 }] };
    expect(bookingSavings(booking)).toBe(30);
  });
});
