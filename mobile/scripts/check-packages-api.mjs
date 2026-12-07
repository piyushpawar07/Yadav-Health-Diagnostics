// Phase 1 checks for health packages, against the repository's real Express server on throwaway data.
//
//   npm run check-packages-api                       (JSON database)
//   CHECK_MONGODB_URI=mongodb://127.0.0.1:27999/x npm run check-packages-api   (a MongoDB on this computer)
//
// Covers the admin package API, validation, status, the festival warning, persistence, and that the
// festival offer, the public catalogue and normal bookings are unchanged.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { assertBackendInstalled, backendRequire, createDatabase, randomSecret, startServer, stopServer, waitUntilUp } from './lib/localBackend.mjs';

assertBackendInstalled();
const port = Number(process.env.CHECK_PORT || 3996);
const root = `http://localhost:${port}`;
const mongoUri = process.env.CHECK_MONGODB_URI;
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'yhd-packages-check-'));
const accounts = [
  { id: 'admin_check', name: 'Admin Check', email: 'admin@example.test', phone: '9000000001', role: 'admin' },
  { id: 'patient_check', name: 'Patient Check', email: 'patient@example.test', phone: '9000000002', role: 'patient' },
];
const DAY = 86400000;
const iso = ms => new Date(ms).toISOString();
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

let server;
let count = 0;
async function request(method, route, token, body, expected = 200) {
  const res = await fetch(root + route, {
    method,
    headers: { ...(token ? { Authorization: `Bearer ${token}` } : {}), 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const data = await res.json();
  assert.equal(res.status, expected, `${method} ${route}: ${JSON.stringify(data).slice(0, 300)}`);
  count++;
  return data;
}
const expectError = async (method, route, token, body, code) => {
  const data = await request(method, route, token, body, 400);
  assert.equal(data.code, code, `${method} ${route} ${JSON.stringify(body).slice(0, 120)}: expected ${code}, got ${data.code}`);
  return data;
};

try {
  const passwords = await createDatabase({ dataDir: dir, port, accounts });
  const secret = randomSecret();
  server = startServer({ dataDir: dir, port, jwtSecret: secret });
  await waitUntilUp(port);
  const login = async a => (await request('post', '/api/auth/login', null, { email: a.email, password: passwords[a.id], portal: a.role })).token;
  let admin = await login(accounts[0]);
  let patient = await login(accounts[1]);
  const now = Date.now();
  const valid = { name: '  Full   Body  ', description: 'Basic yearly checkup', testIds: ['t1', 't2', 't3'], packagePrice: 999, startsAt: iso(now - 60000), endsAt: iso(now + 7 * DAY) };

  // ---- The festival offer and public catalogue before any package exists ----
  const offerBefore = await request('get', '/api/admin/offer', admin);
  const catalogueBefore = await request('get', '/api/tests', patient);
  const adminTestsBefore = await request('get', '/api/admin/tests', admin);

  // ---- Only admins can manage packages ----
  await request('get', '/api/admin/packages', null, undefined, 401);
  await request('get', '/api/admin/packages', patient, undefined, 403);
  await request('post', '/api/admin/packages', patient, valid, 403);
  await request('put', '/api/admin/packages/x', patient, { packagePrice: 1 }, 403);
  await request('delete', '/api/admin/packages/x', patient, undefined, 403);
  await request('get', '/api/admin/packages', 'not-a-token', undefined, 403);
  assert.deepEqual((await request('get', '/api/admin/packages', admin)).packages, []);

  // ---- Create: totals and status come from the server; protected fields cannot be set ----
  const created = (await request('post', '/api/admin/packages', admin, { ...valid, id: 'hack', createdAt: 'x', posterUpdatedAt: 'x', status: 'expired', regularTotal: 1 }, 201)).package;
  assert.match(created.id, /^pkg_[0-9a-f]{12}$/);
  assert.equal(created.name, 'Full Body');
  assert.equal(created.description, 'Basic yearly checkup');
  assert.equal(created.isActive, true, 'isActive defaults to true');
  assert.equal(created.posterUpdatedAt, null);
  assert.notEqual(created.createdAt, 'x');
  assert.equal(created.status, 'running');
  assert.equal(created.regularTotal, 299 + 420 + 550);
  assert.equal(created.savings, 1269 - 999);
  assert.deepEqual(created.issues, []);
  assert.equal(created.festivalWarning, null);
  assert.deepEqual(created.tests.map(t => [t.id, t.sellingPrice, t.basePrice, t.isActive]), [['t1', 299, 180, true], ['t2', 420, 250, true], ['t3', 550, 300, true]]);

  // ---- Validation: every rule rejects bad input with its own code ----
  const bad = changes => ({ ...valid, ...changes });
  await expectError('post', '/api/admin/packages', admin, bad({ name: 'A' }), 'PACKAGE_NAME_LENGTH');
  await expectError('post', '/api/admin/packages', admin, bad({ name: 'x'.repeat(61) }), 'PACKAGE_NAME_LENGTH');
  await expectError('post', '/api/admin/packages', admin, bad({ description: 'x'.repeat(301) }), 'PACKAGE_DESCRIPTION_LENGTH');
  await expectError('post', '/api/admin/packages', admin, bad({ testIds: 't1,t2' }), 'PACKAGE_TESTS_FORMAT');
  await expectError('post', '/api/admin/packages', admin, bad({ testIds: [1, 2] }), 'PACKAGE_TESTS_FORMAT');
  await expectError('post', '/api/admin/packages', admin, bad({ testIds: ['t1'] }), 'PACKAGE_TESTS_COUNT');
  await expectError('post', '/api/admin/packages', admin, bad({ testIds: Array.from({ length: 21 }, (_, i) => `t${i}`) }), 'PACKAGE_TESTS_COUNT');
  await expectError('post', '/api/admin/packages', admin, bad({ testIds: ['t1', 't1'] }), 'PACKAGE_TESTS_DUPLICATE');
  await expectError('post', '/api/admin/packages', admin, bad({ testIds: ['t1', 'missing'] }), 'PACKAGE_TEST_UNKNOWN');
  for (const packagePrice of [999.5, 0, -1, '999', null, undefined]) {
    await expectError('post', '/api/admin/packages', admin, bad({ packagePrice }), 'PACKAGE_PRICE_INVALID');
  }
  const notLower = await expectError('post', '/api/admin/packages', admin, bad({ packagePrice: 1269 }), 'PACKAGE_PRICE_NOT_LOWER');
  assert.equal(notLower.params.regularTotal, 1269);
  await expectError('post', '/api/admin/packages', admin, bad({ packagePrice: 5000 }), 'PACKAGE_PRICE_NOT_LOWER');
  await expectError('post', '/api/admin/packages', admin, bad({ isActive: 'yes' }), 'PACKAGE_ACTIVE_FORMAT');
  await expectError('post', '/api/admin/packages', admin, bad({ startsAt: 'soon' }), 'PACKAGE_DATES_INVALID');
  await expectError('post', '/api/admin/packages', admin, bad({ endsAt: iso(now - 2 * DAY) }), 'PACKAGE_END_BEFORE_START');
  await expectError('post', '/api/admin/packages', admin, bad({ startsAt: iso(now - 3 * DAY), endsAt: iso(now - DAY) }), 'PACKAGE_END_IN_PAST');
  // A switched-off package may have past dates
  const pastOff = (await request('post', '/api/admin/packages', admin, bad({ name: 'Old camp', startsAt: iso(now - 3 * DAY), endsAt: iso(now - DAY), isActive: false }), 201)).package;
  assert.equal(pastOff.status, 'off');
  // An inactive test cannot be added
  await request('put', '/api/admin/tests/t4', admin, { isActive: false });
  const inactive = await expectError('post', '/api/admin/packages', admin, bad({ testIds: ['t1', 't4'], packagePrice: 500 }), 'PACKAGE_TEST_INACTIVE');
  assert.match(inactive.params.testName, /HbA1c/);
  await request('put', '/api/admin/tests/t4', admin, { isActive: true });
  assert.equal((await request('get', '/api/admin/packages', admin)).packages.length, 2, 'rejected requests save nothing');

  // ---- Status: scheduled, expired, and each "needs attention" cause ----
  const scheduled = (await request('post', '/api/admin/packages', admin, bad({ name: 'Next month', startsAt: iso(now + 2 * DAY) }), 201)).package;
  assert.equal(scheduled.status, 'scheduled');
  const shortLived = (await request('post', '/api/admin/packages', admin, bad({ name: 'Short', endsAt: iso(Date.now() + 2500) }), 201)).package;
  assert.equal(shortLived.status, 'running');

  const vitals = (await request('post', '/api/admin/packages', admin, bad({ name: 'Vitals', testIds: ['t5', 't6'], packagePrice: 1400 }), 201)).package;
  await request('put', '/api/admin/tests/t5', admin, { isActive: false });
  let listed = (await request('get', '/api/admin/packages', admin)).packages.find(p => p.id === vitals.id);
  assert.equal(listed.status, 'needs_attention');
  assert.deepEqual(listed.issues, [{ code: 'TEST_INACTIVE', testId: 't5', testName: 'Liver Function Test (LFT)' }]);
  await request('put', '/api/admin/tests/t5', admin, { isActive: true });
  assert.equal((await request('get', '/api/admin/packages', admin)).packages.find(p => p.id === vitals.id).status, 'running');

  const spec = { testName: 'Temporary assay', category: 'Check', description: 'Will be deleted', preparationInstructions: 'None', basePrice: 50, sellingPrice: 150, sampleType: 'Blood', reportTime: '24 hours', isActive: true };
  const temp = (await request('post', '/api/admin/tests', admin, spec, 201)).test;
  const withTemp = (await request('post', '/api/admin/packages', admin, bad({ name: 'With temp', testIds: ['t1', temp.id], packagePrice: 400 }), 201)).package;
  await request('delete', `/api/admin/tests/${temp.id}`, admin);
  listed = (await request('get', '/api/admin/packages', admin)).packages.find(p => p.id === withTemp.id);
  assert.equal(listed.status, 'needs_attention');
  assert.deepEqual(listed.issues, [{ code: 'TEST_MISSING', testId: temp.id }, { code: 'PRICE_NOT_LOWER', packagePrice: 400, regularTotal: 299 }]);
  assert.deepEqual(listed.tests[1], { id: temp.id, missing: true });

  const pair = (await request('post', '/api/admin/packages', admin, bad({ name: 'Pair', testIds: ['t1', 't2'], packagePrice: 700 }), 201)).package;
  await request('put', '/api/admin/tests/t2', admin, { sellingPrice: 400 });
  listed = (await request('get', '/api/admin/packages', admin)).packages.find(p => p.id === pair.id);
  assert.equal(listed.status, 'needs_attention');
  assert.deepEqual(listed.issues, [{ code: 'PRICE_NOT_LOWER', packagePrice: 700, regularTotal: 699 }]);
  await request('put', '/api/admin/tests/t2', admin, { sellingPrice: 420 });
  assert.equal((await request('get', '/api/admin/packages', admin)).packages.find(p => p.id === pair.id).status, 'running');

  // ---- Festival warning: shown to the admin, package stays on sale, offer itself unchanged ----
  const festival = { name: 'Check festival', generalDiscountPercent: 30, testDiscounts: {}, startsAt: iso(now - 60000), endsAt: iso(now + DAY) };
  await request('put', '/api/admin/offer', admin, festival);
  let all = (await request('get', '/api/admin/packages', admin)).packages;
  const fullBody = all.find(p => p.id === created.id);
  assert.equal(fullBody.status, 'running', 'a festival never hides a package');
  assert.deepEqual(fullBody.festivalWarning, { offerName: 'Check festival', festivalTotal: 209 + 294 + 385 });
  // Vitals: 600 + 999 at 30% off = 420 + 699 = 1119, below its 1400 price, so it is flagged too
  assert.deepEqual(all.find(p => p.id === vitals.id).festivalWarning, { offerName: 'Check festival', festivalTotal: 1119 });
  // Priced below the festival total: no warning
  const deal = (await request('post', '/api/admin/packages', admin, bad({ name: 'Deal', testIds: ['t5', 't6'], packagePrice: 1000 }), 201)).package;
  assert.equal(deal.festivalWarning, null);
  // Festival prices for individual tests are exactly as before packages existed
  const festivalPrices = (await request('get', '/api/tests', patient)).tests.map(t => [t.id, t.pricing.finalPrice]);
  assert.deepEqual(festivalPrices, catalogueBefore.tests.map(t => [t.id, Math.round(t.sellingPrice * 0.7)]));
  await request('delete', '/api/admin/offer', admin);
  assert.equal((await request('get', '/api/admin/packages', admin)).packages.find(p => p.id === created.id).festivalWarning, null);

  // ---- Update: partial edits, validation, switching on and off, protected fields ----
  const edited = (await request('put', `/api/admin/packages/${created.id}`, admin, { packagePrice: 950, id: 'hack', createdAt: 'x', posterUpdatedAt: 'x' })).package;
  assert.equal(edited.packagePrice, 950);
  assert.equal(edited.id, created.id);
  assert.equal(edited.createdAt, created.createdAt);
  assert.equal(edited.posterUpdatedAt, null);
  assert.equal(edited.name, 'Full Body', 'fields not sent are kept');
  assert.notEqual(edited.updatedAt, created.updatedAt);
  await expectError('put', `/api/admin/packages/${created.id}`, admin, { packagePrice: 1269 }, 'PACKAGE_PRICE_NOT_LOWER');
  await expectError('put', `/api/admin/packages/${created.id}`, admin, { testIds: ['t1', 't1'] }, 'PACKAGE_TESTS_DUPLICATE');
  assert.equal((await request('get', '/api/admin/packages', admin)).packages.find(p => p.id === created.id).packagePrice, 950, 'a rejected edit changes nothing');
  const retested = (await request('put', `/api/admin/packages/${created.id}`, admin, { testIds: ['t1', 't3'], packagePrice: 800 })).package;
  assert.equal(retested.regularTotal, 849);
  assert.equal((await request('put', `/api/admin/packages/${created.id}`, admin, { isActive: false })).package.status, 'off');
  assert.equal((await request('put', `/api/admin/packages/${created.id}`, admin, { isActive: true })).package.status, 'running');
  await request('put', '/api/admin/packages/missing', admin, { packagePrice: 1 }, 404);

  await sleep(Math.max(0, new Date(shortLived.endsAt).getTime() - Date.now() + 200));
  assert.equal((await request('get', '/api/admin/packages', admin)).packages.find(p => p.id === shortLived.id).status, 'expired');
  assert.equal((await request('put', `/api/admin/packages/${shortLived.id}`, admin, { isActive: false })).package.status, 'off', 'an expired package can be switched off');
  await expectError('put', `/api/admin/packages/${shortLived.id}`, admin, { isActive: true }, 'PACKAGE_END_IN_PAST');

  // ---- Delete ----
  await request('delete', `/api/admin/packages/${scheduled.id}`, admin);
  await request('delete', `/api/admin/packages/${scheduled.id}`, admin, undefined, 404);
  assert(!(await request('get', '/api/admin/packages', admin)).packages.some(p => p.id === scheduled.id));

  // ---- Unchanged: festival offer state, public catalogue, admin test list ----
  assert.deepEqual(await request('get', '/api/admin/offer', admin), offerBefore);
  const catalogueAfter = await request('get', '/api/tests', patient);
  // Packages are a new, separate field (Phase 2); test prices and the festival offer summary are unchanged
  assert.deepEqual(catalogueAfter.tests, catalogueBefore.tests, 'test prices are unchanged by packages');
  assert.deepEqual(catalogueAfter.activeOffer, catalogueBefore.activeOffer);
  assert.deepEqual((await request('get', '/api/admin/tests', admin)).tests.map(t => [t.id, t.sellingPrice, t.isActive]), adminTestsBefore.tests.map(t => [t.id, t.sellingPrice, t.isActive]));

  // ---- A normal booking gets no package field ----
  const date = iso(now + 3 * DAY).slice(0, 10);
  const time = '09:00 AM - 11:00 AM';
  const { booking } = await request('post', '/api/bookings', patient, { tests: ['t1'], appointmentDate: date, appointmentTime: time, visitType: 'lab_visit' }, 201);
  assert(!('package' in booking));

  // ---- Persistence: packages and bookings survive a restart (reloaded from MongoDB when it is used) ----
  const packagesBeforeRestart = (await request('get', '/api/admin/packages', admin)).packages;
  await stopServer(server); server = null;

  // A package booking snapshot as Phase 2 will write it, put straight into storage, to prove the database
  // model keeps every snapshot field through a load and a save
  const snapshotBooking = {
    id: 'b_snapshot_check', patientId: 'patient_check', patientName: 'Patient Check', patientEmail: 'patient@example.test',
    tests: [{ id: 't1', testName: 'Complete Blood Count (CBC)', sellingPrice: 299, basePrice: 180 }, { id: 't3', testName: 'Thyroid Profile (T3, T4, TSH)', sellingPrice: 550, basePrice: 300 }],
    totalAmount: 800, appointmentDate: date, appointmentTime: '11:00 AM - 01:00 PM', status: 'pending', visitType: 'lab_visit', createdAt: iso(now),
    package: { id: created.id, name: 'Full Body', description: 'Basic yearly checkup', packagePrice: 800, regularTotal: 849,
      tests: [{ id: 't1', testName: 'Complete Blood Count (CBC)', regularPrice: 299, packageShare: 282 }, { id: 't3', testName: 'Thyroid Profile (T3, T4, TSH)', regularPrice: 550, packageShare: 518 }] },
  };
  let connection;
  if (mongoUri) {
    const mongoose = backendRequire('mongoose');
    connection = await mongoose.createConnection(mongoUri).asPromise();
    await connection.db.collection('bookings').insertOne({ ...snapshotBooking });
  } else {
    const file = path.join(dir, 'db.json');
    const db = JSON.parse(fs.readFileSync(file, 'utf8'));
    db.bookings.push(snapshotBooking);
    fs.writeFileSync(file, JSON.stringify(db));
  }

  server = startServer({ dataDir: dir, port, jwtSecret: secret });
  await waitUntilUp(port);
  admin = await login(accounts[0]);
  patient = await login(accounts[1]);
  const strip = list => list.map(({ status, festivalWarning, ...rest }) => rest);
  assert.deepEqual(strip((await request('get', '/api/admin/packages', admin)).packages), strip(packagesBeforeRestart));

  // A save (status change) writes every booking back; the snapshot must come through unchanged
  await request('put', `/api/admin/bookings/${booking.id}/status`, admin, { status: 'confirmed' });
  await sleep(500); // MongoDB saves run in the background
  const adminBookings = (await request('get', '/api/admin/bookings', admin)).bookings;
  const normal = adminBookings.find(b => b.id === booking.id);
  assert.equal(normal.status, 'confirmed');
  assert(!('package' in normal), 'a normal booking still has no package field after a save');
  const roundTrip = adminBookings.find(b => b.id === snapshotBooking.id);
  assert.deepEqual(roundTrip.package, snapshotBooking.package, 'the package snapshot survives a load and a save');
  assert.equal(roundTrip.totalAmount, 800);
  if (connection) {
    const raw = await connection.db.collection('bookings').findOne({ id: snapshotBooking.id });
    assert.deepEqual(raw.package, snapshotBooking.package, 'MongoDB stores the full snapshot');
    const rawNormal = await connection.db.collection('bookings').findOne({ id: booking.id });
    assert(!('package' in rawNormal), 'MongoDB stores no package field on a normal booking');
    assert.equal(await connection.db.collection('healthpackages').countDocuments(), packagesBeforeRestart.length);
    await connection.close();
  }

  console.log(`PASS: ${count} package API checks (${mongoUri ? 'MongoDB' : 'JSON'} mode).`);
} finally {
  if (server) await stopServer(server);
  fs.rmSync(dir, { recursive: true, force: true });
}
