import { HealthPackage } from '../../frontend/src/types';
import { LocalDatabase } from '../models/db';
import { getPackageStatus, getRegularTotal } from '../../frontend/src/lib/packages';

// Only running packages are shown to patients or can be booked (off, scheduled, expired and
// "needs attention" packages are hidden)
export const getBookablePackages = (db: LocalDatabase, now = new Date()): HealthPackage[] =>
  db.packages.filter(pkg => getPackageStatus(pkg, db.tests, now) === 'running');

// What patients see. Prices are the tests' regular prices, never base prices, and no festival pricing:
// savings are always measured against the regular total.
export const toPublicPackage = (pkg: HealthPackage, db: LocalDatabase) => {
  const regularTotal = getRegularTotal(pkg.testIds, db.tests);
  return {
    id: pkg.id,
    name: pkg.name,
    description: pkg.description,
    packagePrice: pkg.packagePrice,
    regularTotal,
    savings: regularTotal - pkg.packagePrice,
    startsAt: pkg.startsAt,
    endsAt: pkg.endsAt,
    // The version makes browsers fetch a replaced poster instead of a cached one
    posterUrl: pkg.posterUpdatedAt ? `/api/packages/${encodeURIComponent(pkg.id)}/poster?v=${encodeURIComponent(pkg.posterUpdatedAt)}` : null,
    tests: pkg.testIds.map(id => {
      const test = db.tests.find(t => t.id === id)!; // Running packages only contain existing, active tests
      return { id, testName: test.testName, regularPrice: test.sellingPrice, sampleType: test.sampleType, reportTime: test.reportTime };
    }),
  };
};
