// Cart totals. Every price comes from the server (each test's `pricing`, already including any
// festival discount); the app only adds them up, as the website does. The booking total is worked out
// again by the server, which is the one that counts.

const EMPTY_TOTALS = { count: 0, subtotal: 0, savings: 0, total: 0 };

export function cartTotals(tests) {
  return tests.reduce(
    (totals, test) => ({
      count: totals.count + 1,
      subtotal: totals.subtotal + test.pricing.originalPrice,
      savings: totals.savings + test.pricing.discountAmount,
      total: totals.total + test.pricing.finalPrice,
    }),
    EMPTY_TOTALS
  );
}

/**
 * Matches the saved test IDs with the latest catalogue. Tests the lab no longer offers are kept
 * apart, so they are never counted in a total or sent with a booking.
 */
export function buildCart(ids, tests) {
  const byId = new Map(tests.map(test => [test.id, test]));
  const items = ids.map(id => ({ id, test: byId.get(id) ?? null }));
  const available = items.filter(item => item.test).map(item => item.test);
  return {
    items,
    available,
    unavailableIds: items.filter(item => !item.test).map(item => item.id),
    totals: cartTotals(available),
  };
}

// How much a booking saved, from the prices the server stored with it (the website's popup rule)
export const bookingSavings = booking =>
  booking.tests.reduce((sum, test) => sum + Math.max(0, (test.originalPrice ?? test.sellingPrice) - test.sellingPrice), 0);
