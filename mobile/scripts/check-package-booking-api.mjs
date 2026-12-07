// Phase 2 checks: packages in the public catalogue and package booking, against the repository's real
// Express server on throwaway data.
//
//   npm run check-package-booking-api                    (JSON database)
//   CHECK_MONGODB_URI=mongodb://127.0.0.1:27999/x npm run check-package-booking-api   (a MongoDB on this computer)
//
// Covers: the price split (thousands of random cases), the catalogue, booking, tampering, unavailable
// packages, the festival offer, every duplicate case, the snapshot after edits and a restart, and the
// installed Android app's own parsing code (read from git) on the real replies.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { assertBackendInstalled, createDatabase, randomSecret, repoRoot, startServer, stopServer, waitUntilUp } from './lib/localBackend.mjs';

const { allocatePackageShares } = await import(pathToFileURL(path.join(repoRoot, 'frontend', 'src', 'lib', 'packages.ts')).href);

assertBackendInstalled();
const port = Number(process.env.CHECK_PORT || 3995);
const root = `http://localhost:${port}`;
const mongoUri = process.env.CHECK_MONGODB_URI;
const here = path.dirname(fileURLToPath(import.meta.url));
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'yhd-package-booking-check-'));
// The installed app's parsing code is copied here from git; inside mobile/ so it finds the app's zod
const installedAppDir = path.join(here, '.installed-app-check');
const INSTALLED_APP_COMMITS = ['9c50d1a', 'a76708d']; // the commits the preview APK may have been built from
const accounts = [
  { id: 'admin_check', name: 'Admin Check', email: 'admin@example.test', phone: '9000000001', role: 'admin' },
  { id: 'patient_check', name: 'Patient Check', email: 'patient@example.test', phone: '9000000002', role: 'patient' },
];
const DAY = 86400000;
const iso = ms => new Date(ms).toISOString();
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
const SLOT = ['09:00 AM - 11:00 AM', '11:00 AM - 01:00 PM', '01:00 PM - 03:00 PM', '04:00 PM - 06:00 PM', '06:00 PM - 08:00 PM'];

let server;
let count = 0;
async function request(method, route, token, body, expected = 200) {
  const res = await fetch(root + route, {
    method,
    headers: { ...(token ? { Authorization: `Bearer ${token}` } : {}), 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await res.text();
  const data = JSON.parse(text);
  assert.equal(res.status, expected, `${method} ${route}: ${text.slice(0, 300)}`);
  count++;
  return { data, text };
}
const call = async (...args) => (await request(...args)).data;
const expectCode = async (status, code, ...args) => {
  const data = await call(args[0], args[1], args[2], args[3], status);
  assert.equal(data.code, code, `${args[0]} ${args[1]}: expected ${code}, got ${data.code}`);
  return data;
};

// ---- 1. The price split: exact, never above a regular price, deterministic ----
assert.deepEqual(allocatePackageShares(999, [299, 420, 550]), [235, 331, 433], 'the worked example');
assert.deepEqual(allocatePackageShares(700, [550, 280]), [464, 236]);
let seed = 12345;
const random = max => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed % max; };
const SPLIT_CASES = 5000;
for (let i = 0; i < SPLIT_CASES; i++) {
  const prices = Array.from({ length: 2 + random(19) }, () => 1 + random(5000));
  const total = prices.reduce((a, b) => a + b, 0);
  const packagePrice = 1 + random(total - 1);
  const shares = allocatePackageShares(packagePrice, prices);
  assert.equal(shares.reduce((a, b) => a + b, 0), packagePrice, `shares add up (case ${i})`);
  shares.forEach((share, j) => assert(Number.isInteger(share) && share >= 0 && share <= prices[j], `share ${j} in range (case ${i})`));
  assert.deepEqual(allocatePackageShares(packagePrice, prices), shares, 'same input, same shares');
}

try {
  const passwords = await createDatabase({ dataDir: dir, port, accounts });
  const secret = randomSecret();
  server = startServer({ dataDir: dir, port, jwtSecret: secret });
  await waitUntilUp(port);
  const login = async a => (await call('post', '/api/auth/login', null, { email: a.email, password: passwords[a.id], portal: a.role })).token;
  let admin = await login(accounts[0]);
  let patient = await login(accounts[1]);
  const now = Date.now();
  const D = days => iso(now + days * DAY).slice(0, 10);
  const pkgBody = changes => ({ description: 'Check package', startsAt: iso(now - 60000), endsAt: iso(now + 30 * DAY), ...changes });
  const createPkg = async changes => (await call('post', '/api/admin/packages', admin, pkgBody(changes), 201)).package;
  const book = (body, expected = 201) => call('post', '/api/bookings', patient, { visitType: 'lab_visit', ...body }, expected);

  const testsBefore = (await call('get', '/api/tests', patient)).tests;

  // ---- 2. Catalogue: only running packages, regular prices, no base prices ----
  const full = await createPkg({ name: 'Full Body', description: 'Basic yearly checkup', testIds: ['t1', 't2', 't3'], packagePrice: 999 });
  const thyroidPair = await createPkg({ name: 'Thyroid and sugar', testIds: ['t3', 't4'], packagePrice: 700 });
  const scheduled = await createPkg({ name: 'Later', testIds: ['t1', 't5'], packagePrice: 800, startsAt: iso(now + 2 * DAY) });
  const off = await createPkg({ name: 'Switched off', testIds: ['t2', 't6'], packagePrice: 1200, isActive: false });
  const attention = await createPkg({ name: 'Needs attention', testIds: ['t5', 't6'], packagePrice: 1400 });
  await call('put', '/api/admin/tests/t5', admin, { isActive: false });

  for (const token of [null, patient, admin]) {
    const { data, text } = await request('get', '/api/tests', token);
    assert.deepEqual(data.packages.map(p => p.id), [full.id, thyroidPair.id], 'only running packages are listed');
    assert(!JSON.stringify(data.packages).includes('basePrice'), 'packages never carry base prices');
    if (token !== admin) assert(!text.includes('basePrice'), 'the patient catalogue has no base prices at all');
  }
  const catalogue = await call('get', '/api/tests', patient);
  assert.deepEqual(catalogue.packages[0], {
    id: full.id, name: 'Full Body', description: 'Basic yearly checkup', packagePrice: 999, regularTotal: 1269, savings: 270,
    startsAt: full.startsAt, endsAt: full.endsAt, posterUrl: null,
    tests: [
      { id: 't1', testName: 'Complete Blood Count (CBC)', regularPrice: 299, sampleType: 'Whole Blood (EDTA)', reportTime: '12 Hours' },
      { id: 't2', testName: 'Lipid Profile (Cholesterol Panel)', regularPrice: 420, sampleType: 'Serum / Plasma', reportTime: '12 Hours' },
      { id: 't3', testName: 'Thyroid Profile (T3, T4, TSH)', regularPrice: 550, sampleType: 'Serum', reportTime: '24 Hours' },
    ],
  });
  await call('put', '/api/admin/tests/t5', admin, { isActive: true });
  assert.deepEqual((await call('get', '/api/tests', patient)).packages.map(p => p.id), [full.id, thyroidPair.id, attention.id], 'fixed: listed again');
  assert.deepEqual((await call('get', '/api/tests', patient)).tests, testsBefore, 'individual test prices are unchanged');

  // ---- 3. Booking: server price, regular prices on test lines, shares only in the snapshot ----
  const expectedSnapshot = {
    id: full.id, name: 'Full Body', description: 'Basic yearly checkup', packagePrice: 999, regularTotal: 1269,
    tests: [
      { id: 't1', testName: 'Complete Blood Count (CBC)', regularPrice: 299, packageShare: 235 },
      { id: 't2', testName: 'Lipid Profile (Cholesterol Panel)', regularPrice: 420, packageShare: 331 },
      { id: 't3', testName: 'Thyroid Profile (T3, T4, TSH)', regularPrice: 550, packageShare: 433 },
    ],
  };
  const first = (await book({ packageId: full.id, appointmentDate: D(3), appointmentTime: SLOT[0] })).booking;
  assert.equal(first.totalAmount, 999);
  assert.deepEqual(first.package, expectedSnapshot);
  assert.equal(first.package.tests.reduce((s, t) => s + t.packageShare, 0), first.totalAmount, 'shares add up to the total');
  assert.deepEqual(first.tests.map(({ id, testName, sellingPrice }) => ({ id, testName, sellingPrice })),
    expectedSnapshot.tests.map(t => ({ id: t.id, testName: t.testName, sellingPrice: t.regularPrice })), 'test lines hold regular prices');
  assert(first.tests.every(t => !('originalPrice' in t) && !('discountPercent' in t) && !('packageShare' in t)), 'no discount markings or shares on test lines');
  assert(!('offerName' in first));
  assert.equal(first.status, 'pending');
  assert(!JSON.stringify(first).includes('basePrice'), 'the booking reply sends the patient no base prices');

  const mine = await request('get', '/api/bookings/my-bookings', patient);
  assert(!mine.text.includes('basePrice'), 'My Bookings has no base prices');
  assert.deepEqual(mine.data.bookings.find(b => b.id === first.id).package, expectedSnapshot);
  const adminView = (await call('get', '/api/admin/bookings', admin)).bookings.find(b => b.id === first.id);
  assert.deepEqual(adminView.tests.map(t => t.basePrice), [180, 250, 300], 'admins see the base prices');

  // A home visit uses the same booking details as today
  const home = (await book({
    packageId: full.id, appointmentDate: D(4), appointmentTime: SLOT[1], visitType: 'home_visit',
    contactPhone: '9876543210', visitAddress: 'Test house, test street, test village', visitArea: 'Testgaon', visitPincode: '415510',
    visitLocation: { latitude: 17.54, longitude: 74.33, accuracy: 20, pinConfirmed: true },
  })).booking;
  assert.equal(home.visitType, 'home_visit');
  assert.equal(home.totalAmount, 999);

  // ---- 4. Tampering: prices, shares and totals from the request are ignored ----
  const tampered = (await book({
    packageId: full.id, appointmentDate: D(5), appointmentTime: SLOT[0],
    packagePrice: 1, totalAmount: 1, regularTotal: 1, shares: [1, 1, 1], sellingPrice: 1, offerName: 'Fake',
    package: { ...expectedSnapshot, packagePrice: 1, tests: [] },
  })).booking;
  assert.equal(tampered.totalAmount, 999);
  assert.deepEqual(tampered.package, expectedSnapshot);
  assert(!('offerName' in tampered));
  await expectCode(400, 'BOOKING_PACKAGE_WITH_TESTS', 'post', '/api/bookings', patient, { packageId: full.id, tests: ['t1'], appointmentDate: D(5), appointmentTime: SLOT[1], visitType: 'lab_visit' });
  await expectCode(400, 'BOOKING_PACKAGE_WITH_TESTS', 'post', '/api/bookings', patient, { packageId: full.id, tests: [], appointmentDate: D(5), appointmentTime: SLOT[1], visitType: 'lab_visit' });
  for (const packageId of [123, '', 'missing', scheduled.id, off.id]) {
    await expectCode(400, 'PACKAGE_UNAVAILABLE', 'post', '/api/bookings', patient, { packageId, appointmentDate: D(5), appointmentTime: SLOT[1], visitType: 'lab_visit' });
  }
  await call('put', '/api/admin/tests/t5', admin, { isActive: false });
  await expectCode(400, 'PACKAGE_UNAVAILABLE', 'post', '/api/bookings', patient, { packageId: attention.id, appointmentDate: D(5), appointmentTime: SLOT[1], visitType: 'lab_visit' });
  await call('put', '/api/admin/tests/t5', admin, { isActive: true });
  await call('put', '/api/admin/tests/t6', admin, { sellingPrice: 700 }); // 600 + 700 = 1300, below the 1400 price
  await expectCode(400, 'PACKAGE_UNAVAILABLE', 'post', '/api/bookings', patient, { packageId: attention.id, appointmentDate: D(5), appointmentTime: SLOT[1], visitType: 'lab_visit' });
  await call('put', '/api/admin/tests/t6', admin, { sellingPrice: 999 });
  await call('post', '/api/bookings', null, { packageId: full.id, appointmentDate: D(5), appointmentTime: SLOT[1] }, 401);
  const shortLived = await createPkg({ name: 'Short', testIds: ['t1', 't6'], packagePrice: 1000, endsAt: iso(Date.now() + 2500) });
  await sleep(Math.max(0, new Date(shortLived.endsAt).getTime() - Date.now() + 200));
  await expectCode(400, 'PACKAGE_UNAVAILABLE', 'post', '/api/bookings', patient, { packageId: shortLived.id, appointmentDate: D(5), appointmentTime: SLOT[1], visitType: 'lab_visit' });
  assert(!(await call('get', '/api/tests', patient)).packages.some(p => p.id === shortLived.id), 'expired packages leave the catalogue');

  // ---- 5. Festival offer: never applied to packages; individual tests still discounted as before ----
  await call('put', '/api/admin/offer', admin, { name: 'Check festival', generalDiscountPercent: 30, testDiscounts: {}, startsAt: iso(now - 60000), endsAt: iso(now + DAY) });
  const duringFestival = await call('get', '/api/tests', patient);
  assert.equal(duringFestival.packages.find(p => p.id === full.id).packagePrice, 999);
  assert(!('pricing' in duringFestival.packages[0]), 'no festival pricing on packages');
  const pairBooking = (await book({ packageId: thyroidPair.id, appointmentDate: D(6), appointmentTime: SLOT[0] })).booking;
  assert.equal(pairBooking.totalAmount, 700, 'the package price is final');
  assert.deepEqual(pairBooking.package.tests.map(t => t.packageShare), [464, 236]);
  assert(!('offerName' in pairBooking));
  const discounted = (await book({ tests: ['t5'], appointmentDate: D(6), appointmentTime: SLOT[1] })).booking;
  assert.equal(discounted.totalAmount, 420, 'an individual test still gets the festival discount');
  assert.equal(discounted.offerName, 'Check festival');
  assert.deepEqual([discounted.tests[0].originalPrice, discounted.tests[0].discountPercent], [600, 30]);
  assert(!('package' in discounted), 'normal bookings have no package field');
  await call('delete', '/api/admin/offer', admin);

  // ---- 6. Duplicates: every included test is checked, on the same date only, ignoring cancelled bookings ----
  await book({ tests: ['t1'], appointmentDate: D(7), appointmentTime: SLOT[0] });
  let dup = await expectCode(409, 'BOOKING_DUPLICATE', 'post', '/api/bookings', patient, { packageId: full.id, appointmentDate: D(7), appointmentTime: SLOT[1], visitType: 'lab_visit' });
  assert.equal(dup.params.testName, 'Complete Blood Count (CBC)', 'an individual test blocks the package');
  await expectCode(409, 'BOOKING_DUPLICATE', 'post', '/api/bookings', patient, { packageId: full.id, appointmentDate: D(3), appointmentTime: SLOT[2], visitType: 'lab_visit' });
  dup = await expectCode(409, 'BOOKING_DUPLICATE', 'post', '/api/bookings', patient, { packageId: thyroidPair.id, appointmentDate: D(3), appointmentTime: SLOT[2], visitType: 'lab_visit' });
  assert.equal(dup.params.testName, 'Thyroid Profile (T3, T4, TSH)', 'a shared test blocks another package');
  dup = await expectCode(409, 'BOOKING_DUPLICATE', 'post', '/api/bookings', patient, { tests: ['t2'], appointmentDate: D(3), appointmentTime: SLOT[2], visitType: 'lab_visit' });
  assert.equal(dup.params.testName, 'Lipid Profile (Cholesterol Panel)', 'a booked package blocks its tests individually');
  await book({ tests: ['t1'], appointmentDate: D(8), appointmentTime: SLOT[0] });
  await book({ packageId: full.id, appointmentDate: D(9), appointmentTime: SLOT[0] }); // a different date is fine
  const toCancel = (await book({ packageId: full.id, appointmentDate: D(10), appointmentTime: SLOT[0] })).booking;
  await call('put', `/api/admin/bookings/${toCancel.id}/status`, admin, { status: 'cancelled' });
  await book({ packageId: full.id, appointmentDate: D(10), appointmentTime: SLOT[1] }); // cancelled bookings do not count

  // ---- 7. Snapshot: package edits, price changes and deletion never change an existing booking ----
  const snapshotOf = async id => ({
    admin: (await call('get', '/api/admin/bookings', admin)).bookings.find(b => b.id === id),
    patient: (await call('get', '/api/bookings/my-bookings', patient)).bookings.find(b => b.id === id),
  });
  const before = await snapshotOf(first.id);
  await call('put', `/api/admin/packages/${full.id}`, admin, { name: 'Renamed', description: 'Changed', testIds: ['t1', 't2'], packagePrice: 600 });
  await call('put', '/api/admin/tests/t1', admin, { sellingPrice: 350, basePrice: 200 });
  await call('put', '/api/admin/tests/t3', admin, { sellingPrice: 500 });
  assert.deepEqual(await snapshotOf(first.id), before, 'after editing the package and test prices');
  await call('delete', `/api/admin/packages/${full.id}`, admin);
  assert.deepEqual(await snapshotOf(first.id), before, 'after deleting the package');

  await stopServer(server);
  server = startServer({ dataDir: dir, port, jwtSecret: secret });
  await waitUntilUp(port);
  admin = await login(accounts[0]);
  patient = await login(accounts[1]);
  assert.deepEqual(await snapshotOf(first.id), before, `after a restart (${mongoUri ? 'reloaded from MongoDB' : 'reloaded from db.json'})`);

  // ---- 8. The installed Android app's own code, read from git, on the real replies ----
  const myReply = await call('get', '/api/bookings/my-bookings', patient);
  const adminReply = await call('get', '/api/admin/bookings', admin);
  const { z } = createRequire(path.join(here, '..', 'package.json'))('zod');
  for (const commit of INSTALLED_APP_COMMITS) {
    const target = path.join(installedAppDir, commit);
    fs.mkdirSync(path.join(target, 'api'), { recursive: true });
    fs.mkdirSync(path.join(target, 'cart'), { recursive: true });
    for (const file of ['api/schemas.js', 'cart/cartTotals.js']) {
      fs.writeFileSync(path.join(target, file), execFileSync('git', ['show', `${commit}:mobile/src/${file}`], { cwd: repoRoot }));
    }
    const schemas = await import(pathToFileURL(path.join(target, 'api', 'schemas.js')).href);
    const totals = await import(pathToFileURL(path.join(target, 'cart', 'cartTotals.js')).href);
    const { myBookingsReplySchema, adminBookingSchema } = { ...schemas.default, ...schemas };
    const { bookingSavings } = { ...totals.default, ...totals };

    const parsed = myBookingsReplySchema.parse(myReply);
    assert.equal(parsed.bookings.length, myReply.bookings.length, `${commit}: the installed app keeps every booking, packages included`);
    const shown = parsed.bookings.find(b => b.id === first.id);
    assert(shown, `${commit}: the package booking appears in My Bookings`);
    assert.equal(shown.totalAmount, 999, `${commit}: shows the package total`);
    assert.equal(bookingSavings(shown), 0, `${commit}: shows no discount or savings line`);
    assert.deepEqual(shown.tests.map(t => t.sellingPrice), [299, 420, 550], `${commit}: test lines show regular prices, never shares`);
    assert(!('package' in shown), `${commit}: the package field is ignored`);
    const adminParsed = z.object({ bookings: z.array(adminBookingSchema) }).parse(adminReply);
    assert.equal(adminParsed.bookings.find(b => b.id === first.id).totalAmount, 999, `${commit}: admin screen shows the package total`);
    count += 2;
  }

  console.log(`PASS: ${count} package booking checks plus ${SPLIT_CASES} price-split cases (${mongoUri ? 'MongoDB' : 'JSON'} mode).`);
} finally {
  if (server) await stopServer(server);
  fs.rmSync(dir, { recursive: true, force: true });
  fs.rmSync(installedAppDir, { recursive: true, force: true });
}
