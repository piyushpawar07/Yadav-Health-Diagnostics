import type { BloodTest, FestivalOffer, HealthPackage, PackageStatus } from '../types';
import { getTestPricing } from './offers';

// Rules for health packages, shared by the admin form and the API so both give the same messages.
// Packages are separate from the festival offer: nothing here changes how the festival offer works.

export const PACKAGE_NAME_MAX_LENGTH = 60;
export const PACKAGE_DESCRIPTION_MAX_LENGTH = 300;
export const PACKAGE_MIN_TESTS = 2;
export const PACKAGE_MAX_TESTS = 20;

export type PackageInput = Pick<HealthPackage, 'name' | 'description' | 'testIds' | 'packagePrice' | 'startsAt' | 'endsAt' | 'isActive'>;

export type PackageErrorCode =
  | 'NAME_LENGTH' | 'DESCRIPTION_LENGTH' | 'TESTS_FORMAT' | 'TESTS_COUNT' | 'TESTS_DUPLICATE' | 'TEST_UNKNOWN'
  | 'TEST_INACTIVE' | 'PRICE_INVALID' | 'PRICE_NOT_LOWER' | 'DATES_INVALID' | 'END_BEFORE_START' | 'END_IN_PAST'
  | 'ACTIVE_FORMAT';

type Result =
  | { ok: true; pkg: PackageInput }
  | { ok: false; error: string; code: PackageErrorCode; params?: Record<string, string | number> };

// The sum of the tests' regular selling prices (before any festival discount). Unknown tests count as 0.
export const getRegularTotal = (testIds: string[], tests: Pick<BloodTest, 'id' | 'sellingPrice'>[]): number =>
  testIds.reduce((sum, id) => sum + (tests.find(t => t.id === id)?.sellingPrice ?? 0), 0);

export const validatePackageInput = (input: any, tests: BloodTest[], now = new Date()): Result => {
  const name = String(input?.name ?? '').replace(/\s+/g, ' ').trim();
  if (name.length < 2 || name.length > PACKAGE_NAME_MAX_LENGTH) {
    return { ok: false, error: `Package name must be 2 to ${PACKAGE_NAME_MAX_LENGTH} characters.`, code: 'NAME_LENGTH', params: { max: PACKAGE_NAME_MAX_LENGTH } };
  }

  const description = String(input?.description ?? '').trim();
  if (description.length > PACKAGE_DESCRIPTION_MAX_LENGTH) {
    return { ok: false, error: `Package description must be at most ${PACKAGE_DESCRIPTION_MAX_LENGTH} characters.`, code: 'DESCRIPTION_LENGTH', params: { max: PACKAGE_DESCRIPTION_MAX_LENGTH } };
  }

  const testIds = input?.testIds;
  if (!Array.isArray(testIds) || !testIds.every(id => typeof id === 'string')) {
    return { ok: false, error: 'Please choose the tests included in the package.', code: 'TESTS_FORMAT' };
  }
  if (testIds.length < PACKAGE_MIN_TESTS || testIds.length > PACKAGE_MAX_TESTS) {
    return { ok: false, error: `A package must include ${PACKAGE_MIN_TESTS} to ${PACKAGE_MAX_TESTS} tests.`, code: 'TESTS_COUNT', params: { min: PACKAGE_MIN_TESTS, max: PACKAGE_MAX_TESTS } };
  }
  if (new Set(testIds).size !== testIds.length) {
    return { ok: false, error: 'Each test can be included only once.', code: 'TESTS_DUPLICATE' };
  }
  for (const id of testIds) {
    const test = tests.find(t => t.id === id);
    if (!test) {
      return { ok: false, error: 'A selected test does not exist.', code: 'TEST_UNKNOWN' };
    }
    // An inactive test would make the package unbookable at once, so it cannot be added
    if (!test.isActive) {
      return { ok: false, error: `"${test.testName}" is inactive and cannot be included.`, code: 'TEST_INACTIVE', params: { testName: test.testName } };
    }
  }

  const packagePrice = input?.packagePrice;
  if (typeof packagePrice !== 'number' || !Number.isInteger(packagePrice) || packagePrice < 1) {
    return { ok: false, error: 'Package price must be a whole number of rupees, at least 1.', code: 'PRICE_INVALID' };
  }
  const regularTotal = getRegularTotal(testIds, tests);
  if (packagePrice >= regularTotal) {
    return { ok: false, error: `Package price must be lower than the tests' regular total of ₹${regularTotal}.`, code: 'PRICE_NOT_LOWER', params: { regularTotal } };
  }

  const isActive = input?.isActive ?? true;
  if (typeof isActive !== 'boolean') {
    return { ok: false, error: 'Active must be true or false.', code: 'ACTIVE_FORMAT' };
  }

  const startsAt = new Date(input?.startsAt);
  const endsAt = new Date(input?.endsAt);
  if (Number.isNaN(startsAt.getTime()) || Number.isNaN(endsAt.getTime())) {
    return { ok: false, error: 'Please choose a valid start and end date and time.', code: 'DATES_INVALID' };
  }
  if (endsAt <= startsAt) {
    return { ok: false, error: 'The package must end after it starts.', code: 'END_BEFORE_START' };
  }
  // A switched-off package may keep past dates, so an expired package can still be switched off or edited
  if (isActive && endsAt <= now) {
    return { ok: false, error: 'The end date and time must be in the future.', code: 'END_IN_PAST' };
  }

  return {
    ok: true,
    pkg: { name, description, testIds, packagePrice, startsAt: startsAt.toISOString(), endsAt: endsAt.toISOString(), isActive },
  };
};

// Problems that stop patients from seeing or booking a package until the admin fixes them
export type PackageIssue =
  | { code: 'TEST_MISSING'; testId: string }
  | { code: 'TEST_INACTIVE'; testId: string; testName: string }
  | { code: 'PRICE_NOT_LOWER'; packagePrice: number; regularTotal: number };

export const getPackageIssues = (pkg: HealthPackage, tests: BloodTest[]): PackageIssue[] => {
  const issues: PackageIssue[] = [];
  for (const id of pkg.testIds) {
    const test = tests.find(t => t.id === id);
    if (!test) issues.push({ code: 'TEST_MISSING', testId: id });
    else if (!test.isActive) issues.push({ code: 'TEST_INACTIVE', testId: id, testName: test.testName });
  }
  const regularTotal = getRegularTotal(pkg.testIds, tests);
  if (pkg.packagePrice >= regularTotal) {
    issues.push({ code: 'PRICE_NOT_LOWER', packagePrice: pkg.packagePrice, regularTotal });
  }
  return issues;
};

// Only 'running' packages are shown to patients or can be booked
export const getPackageStatus = (pkg: HealthPackage, tests: BloodTest[], now = new Date()): PackageStatus => {
  if (!pkg.isActive) return 'off';
  if (now >= new Date(pkg.endsAt)) return 'expired';
  if (getPackageIssues(pkg, tests).length > 0) return 'needs_attention';
  if (now < new Date(pkg.startsAt)) return 'scheduled';
  return 'running';
};

// For the admin only: while a festival offer runs, the included tests may cost less individually than the package.
// The package stays on sale; patients are never told it is cheaper than buying the tests individually.
export const getFestivalComparison = (pkg: HealthPackage, tests: BloodTest[], activeOffer: FestivalOffer | null) => {
  if (!activeOffer) return null;
  const included = pkg.testIds.map(id => tests.find(t => t.id === id));
  if (included.some(t => !t)) return null;
  const festivalTotal = included.reduce((sum, t) => sum + getTestPricing(t!.id, t!.sellingPrice, activeOffer).finalPrice, 0);
  return festivalTotal < pkg.packagePrice ? { offerName: activeOffer.name, festivalTotal } : null;
};

// Splits a package price across its tests in proportion to their regular prices (largest-remainder method).
// The shares always add up exactly to the package price. Integer maths only, so there are no rounding errors.
// Ties go to the earlier test, so the same input always gives the same result.
// The shares are stored only in a booking's package snapshot; they never change a test's price.
export const allocatePackageShares = (packagePrice: number, regularPrices: number[]): number[] => {
  const total = regularPrices.reduce((sum, price) => sum + price, 0);
  if (!Number.isInteger(packagePrice) || packagePrice < 0 || total <= 0 || regularPrices.some(p => !Number.isInteger(p) || p < 0)) {
    throw new Error('Package shares need whole, non-negative prices and a regular total above 0.');
  }
  const parts = regularPrices.map((price, index) => ({
    index,
    share: Math.floor((packagePrice * price) / total),
    remainder: (packagePrice * price) % total,
  }));
  let left = packagePrice - parts.reduce((sum, p) => sum + p.share, 0);
  for (const part of [...parts].sort((a, b) => b.remainder - a.remainder || a.index - b.index)) {
    if (left === 0) break;
    part.share += 1;
    left -= 1;
  }
  return parts.map(p => p.share);
};
