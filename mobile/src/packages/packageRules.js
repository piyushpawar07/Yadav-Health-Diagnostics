// Health package rules, copied from the website and backend (frontend/src/lib/packages.ts) with the same
// limits, order and error codes, so the admin screen gives the same answers before saving.
// The server checks everything again and its answer is the one that counts.
// `npm run check-package-rules` proves this copy and the original agree.
// No React Native imports here, so the check can load this file in Node.

export const PACKAGE_NAME_MAX_LENGTH = 60;
export const PACKAGE_DESCRIPTION_MAX_LENGTH = 300;
export const PACKAGE_MIN_TESTS = 2;
export const PACKAGE_MAX_TESTS = 20;

// The sum of the tests' regular selling prices (before any festival discount). Unknown tests count as 0.
export const getRegularTotal = (testIds, tests) =>
  testIds.reduce((sum, id) => sum + (tests.find(t => t.id === id)?.sellingPrice ?? 0), 0);

const fail = (code, params) => ({ ok: false, code, ...(params && { params }) });

/**
 * @returns {{ ok: true, pkg: object } | { ok: false, code: string, params?: object }}
 *   code matches the backend's (sent by the server as PACKAGE_<code>); pkg is the exact body to save.
 */
export function validatePackageInput(input, tests, now = new Date()) {
  const name = String(input?.name ?? '').replace(/\s+/g, ' ').trim();
  if (name.length < 2 || name.length > PACKAGE_NAME_MAX_LENGTH) return fail('NAME_LENGTH', { max: PACKAGE_NAME_MAX_LENGTH });

  const description = String(input?.description ?? '').trim();
  if (description.length > PACKAGE_DESCRIPTION_MAX_LENGTH) return fail('DESCRIPTION_LENGTH', { max: PACKAGE_DESCRIPTION_MAX_LENGTH });

  const testIds = input?.testIds;
  if (!Array.isArray(testIds) || !testIds.every(id => typeof id === 'string')) return fail('TESTS_FORMAT');
  if (testIds.length < PACKAGE_MIN_TESTS || testIds.length > PACKAGE_MAX_TESTS) return fail('TESTS_COUNT', { min: PACKAGE_MIN_TESTS, max: PACKAGE_MAX_TESTS });
  if (new Set(testIds).size !== testIds.length) return fail('TESTS_DUPLICATE');
  for (const id of testIds) {
    const test = tests.find(t => t.id === id);
    if (!test) return fail('TEST_UNKNOWN');
    if (!test.isActive) return fail('TEST_INACTIVE', { testName: test.testName });
  }

  const packagePrice = input?.packagePrice;
  if (typeof packagePrice !== 'number' || !Number.isInteger(packagePrice) || packagePrice < 1) return fail('PRICE_INVALID');
  const regularTotal = getRegularTotal(testIds, tests);
  if (packagePrice >= regularTotal) return fail('PRICE_NOT_LOWER', { regularTotal });

  const isActive = input?.isActive ?? true;
  if (typeof isActive !== 'boolean') return fail('ACTIVE_FORMAT');

  const startsAt = new Date(input?.startsAt);
  const endsAt = new Date(input?.endsAt);
  if (Number.isNaN(startsAt.getTime()) || Number.isNaN(endsAt.getTime())) return fail('DATES_INVALID');
  if (endsAt <= startsAt) return fail('END_BEFORE_START');
  // A switched-off package may keep past dates, so an expired package can still be switched off or edited
  if (isActive && endsAt <= now) return fail('END_IN_PAST');

  return { ok: true, pkg: { name, description, testIds, packagePrice, startsAt: startsAt.toISOString(), endsAt: endsAt.toISOString(), isActive } };
}

// Splits a package price across its tests in proportion to their regular prices (largest remainder, integers
// only, ties to the earlier test). Used here only to preview the split the server saves with each booking.
export function allocatePackageShares(packagePrice, regularPrices) {
  const total = regularPrices.reduce((sum, price) => sum + price, 0);
  if (!Number.isInteger(packagePrice) || packagePrice < 0 || total <= 0 || regularPrices.some(p => !Number.isInteger(p) || p < 0)) {
    throw new Error('Package shares need whole, non-negative prices and a regular total above 0.');
  }
  const parts = regularPrices.map((price, index) => ({ index, share: Math.floor((packagePrice * price) / total), remainder: (packagePrice * price) % total }));
  let left = packagePrice - parts.reduce((sum, p) => sum + p.share, 0);
  for (const part of [...parts].sort((a, b) => b.remainder - a.remainder || a.index - b.index)) {
    if (left === 0) break;
    part.share += 1;
    left -= 1;
  }
  return parts.map(p => p.share);
}
