import crypto from 'crypto';
import { readDbAsync, writeDb, LocalDatabase, OfferPoster, getPackagePoster, savePackagePoster, deletePackagePoster } from '../models/db';
import { HealthPackage } from '../../frontend/src/types';
import { getFestivalComparison, getPackageIssues, getPackageStatus, getRegularTotal, validatePackageInput } from '../../frontend/src/lib/packages';
import { getActiveOffer, parsePosterDataUrl } from '../services/offerService';
import { getBookablePackages } from '../services/packageService';

// Admin management of health packages. The festival offer has its own controller and is not touched here.

// What the admin list shows: the stored package plus its live status, totals, problems and the festival comparison
const toAdminPackage = (pkg: HealthPackage, db: LocalDatabase, now = new Date()) => {
  const regularTotal = getRegularTotal(pkg.testIds, db.tests);
  return {
    ...pkg,
    status: getPackageStatus(pkg, db.tests, now),
    regularTotal,
    savings: Math.max(0, regularTotal - pkg.packagePrice),
    tests: pkg.testIds.map(id => {
      const test = db.tests.find(t => t.id === id);
      return test
        ? { id, testName: test.testName, sellingPrice: test.sellingPrice, basePrice: test.basePrice, isActive: test.isActive }
        : { id, missing: true };
    }),
    issues: getPackageIssues(pkg, db.tests),
    festivalWarning: getFestivalComparison(pkg, db.tests, getActiveOffer(db, now)),
  };
};

const sendValidationError = (res: any, result: { error: string; code: string; params?: Record<string, string | number> }) =>
  res.status(400).json({ error: result.error, code: `PACKAGE_${result.code}`, ...(result.params && { params: result.params }) });

export const getAdminPackages = async (req: any, res: any) => {
  const db = await readDbAsync();
  res.json({ packages: db.packages.map(pkg => toAdminPackage(pkg, db)) });
};

export const createAdminPackage = async (req: any, res: any) => {
  const db = await readDbAsync();
  const result = validatePackageInput(req.body, db.tests);
  if (result.ok === false) return sendValidationError(res, result);

  const now = new Date().toISOString();
  const pkg: HealthPackage = {
    id: 'pkg_' + crypto.randomUUID().replace(/-/g, '').slice(0, 12),
    ...result.pkg,
    posterUpdatedAt: null,
    createdAt: now,
    updatedAt: now,
  };
  db.packages.push(pkg);
  writeDb(db);
  res.status(201).json({ package: toAdminPackage(pkg, db) });
};

// Accepts any subset of the editable fields; the result is validated as a whole, like a new package.
// Existing bookings keep their own snapshot, so editing never changes them.
export const updateAdminPackage = async (req: any, res: any) => {
  const db = await readDbAsync();
  const current = db.packages.find(p => p.id === req.params.id);
  if (!current) return res.status(404).json({ error: 'Package not found.', code: 'PACKAGE_NOT_FOUND' });

  const editable = ['name', 'description', 'testIds', 'packagePrice', 'startsAt', 'endsAt', 'isActive'] as const;
  const merged: Record<string, unknown> = {};
  for (const key of editable) merged[key] = req.body?.[key] !== undefined ? req.body[key] : current[key];

  const result = validatePackageInput(merged, db.tests);
  if (result.ok === false) return sendValidationError(res, result);

  Object.assign(current, result.pkg, { updatedAt: new Date().toISOString() });
  writeDb(db);
  res.json({ package: toAdminPackage(current, db) });
};

// Bookings already made keep their snapshot, so deleting a package never changes them.
// The package's poster is removed with it.
export const deleteAdminPackage = async (req: any, res: any) => {
  const db = await readDbAsync();
  const pkg = db.packages.find(p => p.id === req.params.id);
  if (!pkg) return res.status(404).json({ error: 'Package not found.', code: 'PACKAGE_NOT_FOUND' });
  db.packages = db.packages.filter(p => p !== pkg);
  writeDb(db);
  await deletePackagePoster(pkg.id);
  res.json({ success: true });
};

// ---------- Posters (one per package, stored apart from the festival offer's poster) ----------

const sendPoster = (res: any, poster: OfferPoster, cacheControl: string) => {
  res.set({ 'Content-Type': poster.contentType, 'Cache-Control': cacheControl, 'X-Content-Type-Options': 'nosniff' });
  res.send(poster.data);
};

const notFound = (res: any) => res.status(404).json({ error: 'Package not found.', code: 'PACKAGE_NOT_FOUND' });

export const uploadAdminPackagePoster = async (req: any, res: any) => {
  const db = await readDbAsync();
  const pkg = db.packages.find(p => p.id === req.params.id);
  if (!pkg) return notFound(res);

  const result = parsePosterDataUrl(req.body?.image);
  if (result.error) return res.status(400).json({ error: result.error, code: 'PACKAGE_POSTER_INVALID' });

  await savePackagePoster(pkg.id, result.poster);
  pkg.posterUpdatedAt = new Date().toISOString();
  writeDb(db);
  res.json({ package: toAdminPackage(pkg, db) });
};

export const deleteAdminPackagePoster = async (req: any, res: any) => {
  const db = await readDbAsync();
  const pkg = db.packages.find(p => p.id === req.params.id);
  if (!pkg) return notFound(res);
  if (!pkg.posterUpdatedAt) return res.status(404).json({ error: 'This package has no poster.', code: 'PACKAGE_POSTER_NOT_FOUND' });

  await deletePackagePoster(pkg.id);
  pkg.posterUpdatedAt = null;
  writeDb(db);
  res.json({ package: toAdminPackage(pkg, db) });
};

// Admin preview: works whatever the package's status
export const getAdminPackagePoster = async (req: any, res: any) => {
  const db = await readDbAsync();
  const pkg = db.packages.find(p => p.id === req.params.id);
  const poster = pkg?.posterUpdatedAt ? await getPackagePoster(pkg.id) : null;
  if (!poster) return res.status(404).json({ error: 'This package has no poster.', code: 'PACKAGE_POSTER_NOT_FOUND' });
  sendPoster(res, poster, 'private, no-store');
};

// Public: only while the package is running (the same rule that lists it and lets it be booked)
export const getPublicPackagePoster = async (req: any, res: any) => {
  const db = await readDbAsync();
  const pkg = getBookablePackages(db).find(p => p.id === req.params.id);
  const poster = pkg?.posterUpdatedAt ? await getPackagePoster(pkg.id) : null;
  if (!poster) return res.status(404).json({ error: 'No poster is available for this package right now.', code: 'PACKAGE_POSTER_NOT_FOUND' });
  sendPoster(res, poster, 'public, max-age=300');
};
