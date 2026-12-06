// Real HTTP integration tests against the repository's actual Express server.
// Only a temporary database is used; MongoDB, email and Telegram are disabled by localBackend.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { assertBackendInstalled, createDatabase, randomSecret, startServer, stopServer, waitUntilUp } from './lib/localBackend.mjs';
import * as schemaModule from '../src/api/schemas.js';
const schemas = { ...schemaModule.default, ...schemaModule };

assertBackendInstalled();
const port = 3997;
const root = `http://localhost:${port}`;
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'yhd-admin-check-'));
const accounts = [
  { id: 'admin_check', name: 'Admin Check', email: 'admin@example.test', phone: '9000000001', role: 'admin' },
  { id: 'patient_check', name: 'Patient Check', email: 'patient@example.test', phone: '9000000002', role: 'patient' },
  { id: 'other_check', name: 'Other Check', email: 'other@example.test', phone: '9000000003', role: 'patient' },
];
let server; let count = 0;
async function request(method, route, token, body, expected = 200) {
  const res = await fetch(root + route, { method, headers: { ...(token ? { Authorization: `Bearer ${token}` } : {}), 'Content-Type': 'application/json' }, body: body === undefined ? undefined : JSON.stringify(body) });
  const data = await res.json();
  assert.equal(res.status, expected, `${method} ${route}: ${JSON.stringify(data).slice(0, 200)}`);
  count++; return data;
}
try {
  const passwords = await createDatabase({ dataDir: dir, port, accounts });
  server = startServer({ dataDir: dir, port, jwtSecret: randomSecret() }); await waitUntilUp(port);
  const tokens = {};
  for (const a of accounts) tokens[a.role === 'admin' ? 'admin' : a.id] = (await request('post', '/api/auth/login', null, { email: a.email, password: passwords[a.id], portal: a.role })).token;
  const admin = tokens.admin, patient = tokens.patient_check, other = tokens.other_check;
  await request('post', '/api/auth/login', null, { email: accounts[1].email, password: passwords.patient_check, portal: 'admin' }, 403);
  await request('get', '/api/admin/bookings', null, undefined, 401);
  await request('get', '/api/admin/bookings', 'invalid', undefined, 403);
  const spec = { testName: 'Integration assay', category: 'Integration category', description: 'Real API integration check', preparationInstructions: 'None', basePrice: 70, sellingPrice: 200, sampleType: 'Blood', reportTime: '24 hours', isActive: true };
  const { test } = await request('post', '/api/admin/tests', admin, spec, 201); schemas.adminTestSchema.parse(test);
  const t = test.id;
  for (const bad of [-1, 'NaN', '', {}, null]) await request('put', `/api/admin/tests/${t}`, admin, { sellingPrice: bad }, 400);
  await request('post', '/api/admin/tests', admin, { ...spec, basePrice: -1 }, 400);
  await request('put', `/api/admin/tests/${t}`, admin, { basePrice: 80, sellingPrice: 300, id: 'overwrite', createdAt: 'overwrite' });
  let catalogue = await request('get', '/api/admin/tests', admin);
  assert.equal(catalogue.tests.find(x => x.id === t).basePrice, 80);
  await request('put', `/api/admin/tests/${t}`, admin, { isActive: false });
  assert((await request('get', '/api/admin/tests', admin)).tests.some(x => x.id === t));
  assert(!(await request('get', '/api/tests', patient)).tests.some(x => x.id === t));
  await request('put', `/api/admin/tests/${t}`, admin, { isActive: true });
  const now = Date.now();
  const offer = { name: 'Integration offer', generalDiscountPercent: 10, testDiscounts: { [t]: 25 }, startsAt: new Date(now - 60000).toISOString(), endsAt: new Date(now + 86400000).toISOString() };
  await request('put', '/api/admin/offer', admin, offer);
  schemas.adminOfferSchema.parse((await request('get', '/api/admin/offer', admin)).offer);
  for (const token of [null, patient, other]) {
    const reply = await request('get', '/api/tests', token);
    assert(!JSON.stringify(reply).includes('basePrice'));
    assert.equal(reply.tests.find(x => x.id === t).pricing.finalPrice, 225);
    assert.equal((await request('get', `/api/tests/${t}`, token)).test.pricing.finalPrice, 225);
  }
  await request('put', '/api/admin/offer', admin, { ...offer, generalDiscountPercent: 101 }, 400);
  await request('put', '/api/admin/offer', admin, { ...offer, testDiscounts: { missing: 25 } }, 400);
  const png = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aK9sAAAAASUVORK5CYII=';
  await request('put', '/api/admin/offer/poster', admin, { image: png });
  assert.equal((await fetch(root + '/api/admin/offer/poster', { headers: { Authorization: `Bearer ${admin}` } })).status, 200);
  assert.equal((await fetch(root + '/api/offers/poster')).status, 200);
  await request('put', '/api/admin/offer/poster', admin, { image: 'data:image/png;base64,YmFk' }, 400);
  await request('delete', '/api/admin/offer/poster', admin);
  const lab = (await request('get', '/api/lab-info')).labInfo;
  schemas.adminLabSchema.parse(lab);
  const time = '09:00 AM - 11:00 AM';
  const date = new Date(now + 3 * 86400000).toISOString().slice(0, 10);
  const key = `${date}_${time}`;
  await request('put', '/api/admin/lab-info', admin, { ...lab, labName: 'Integration laboratory', slotCapacities: { [key]: 2 }, frozenSlots: [key] });
  assert.equal((await request('get', `/api/slots/availability?date=${date}`, patient)).slots.find(s => s.timeSlot === time).isFrozen, true);
  await request('put', '/api/admin/lab-info', admin, { slotCapacities: { [key]: 51 } }, 400);
  await request('put', '/api/admin/lab-info', admin, { latitude: 91 }, 400);
  await request('put', '/api/admin/lab-info', admin, { frozenSlots: ['bad'] }, 400);
  await request('put', '/api/admin/lab-info', admin, { frozenSlots: [] });
  const { booking } = await request('post', '/api/bookings', patient, { tests: [t], appointmentDate: date, appointmentTime: time, visitType: 'lab_visit' }, 201);
  assert.equal(booking.totalAmount, 225);
  let all = await request('get', '/api/admin/bookings', admin);
  schemas.adminBookingSchema.parse(all.bookings.find(b => b.id === booking.id));
  for (const status of ['confirmed', 'sample_collected', 'report_uploaded', 'completed', 'cancelled', 'pending']) {
    await request('put', `/api/admin/bookings/${booking.id}/status`, admin, { status });
    assert.equal((await request('get', '/api/bookings/my-bookings', patient)).bookings[0].status, status);
  }
  await request('put', `/api/admin/bookings/${booking.id}/status`, admin, { status: 'bad' }, 400);
  assert(!JSON.stringify(await request('get', '/api/admin/patients', admin)).match(/resetToken|password/));
  const pdf = `data:application/pdf;base64,${Buffer.from('%PDF-1.4\n1 0 obj <</Type /Catalog>> endobj\n%%EOF').toString('base64')}`;
  const { report } = await request('post', '/api/admin/reports/upload', admin, { bookingId: booking.id, patientId: 'other_check', reportFileName: '../Check.pdf', reportFileUrl: pdf }, 201);
  assert.equal(report.patientId, 'patient_check'); schemas.reportSchema.parse(report);
  assert.equal((await request('get', '/api/admin/reports', admin)).reports.length, 1);
  assert.equal((await request('get', `/api/admin/reports?bookingId=${booking.id}`, admin)).reports.length, 1);
  assert.equal((await request('get', '/api/admin/reports?bookingId=missing', admin)).reports.length, 0);
  assert.equal((await request('get', '/api/reports/my-reports', patient)).reports.length, 1);
  assert.equal((await request('get', '/api/reports/my-reports', other)).reports.length, 0);
  for (const file of ['https://example.test/file.pdf', 'data:application/pdf;base64,YmFk', `data:application/pdf;base64,${Buffer.alloc(7 * 1024 * 1024 + 1, 65).toString('base64')}`]) await request('post', '/api/admin/reports/upload', admin, { bookingId: booking.id, reportFileUrl: file }, 400);
  await request('put', `/api/admin/bookings/${booking.id}/status`, admin, { status: 'completed' });
  const analytics = await request('get', '/api/admin/analytics', admin); schemas.adminAnalyticsSchema.parse(analytics);
  assert.equal(analytics.ledger[0].revenue, 225); assert.equal(analytics.ledger[0].cost, 80); assert.equal(analytics.ledger[0].profit, 145);
  const routes = [['get', '/tests'], ['post', '/tests'], ['put', `/tests/${t}`], ['delete', `/tests/${t}`], ['get', '/bookings'], ['put', `/bookings/${booking.id}/status`], ['post', '/reports/upload'], ['get', '/reports'], ['delete', `/reports/${report.id}`], ['get', '/patients'], ['put', '/lab-info'], ['get', '/offer'], ['put', '/offer'], ['delete', '/offer'], ['get', '/offer/poster'], ['put', '/offer/poster'], ['delete', '/offer/poster'], ['get', '/analytics']];
  for (const [method, route] of routes) {
    await request(method, `/api/admin${route}`, patient, method === 'get' ? undefined : {}, 403);
    await request(method, `/api/admin${route}`, null, method === 'get' ? undefined : {}, 401);
  }
  await request('put', `/api/admin/bookings/${booking.id}/status`, admin, { status: 'report_uploaded' });
  await request('delete', `/api/admin/reports/${report.id}`, admin);
  assert.equal((await request('get', '/api/bookings/my-bookings', patient)).bookings[0].status, 'sample_collected');
  await request('delete', `/api/admin/reports/${report.id}`, admin, undefined, 404);
  assert.equal((await request('get', '/api/reports/my-reports', patient)).reports.length, 0);
  await request('delete', '/api/admin/offer', admin);
  assert.equal((await request('get', `/api/tests/${t}`, patient)).test.pricing.finalPrice, 300);
  await request('delete', `/api/admin/tests/${t}`, admin);
  await request('get', `/api/tests/${t}`, patient, undefined, 404);
  // A still-valid admin token loses privileges immediately when the account is demoted.
  await stopServer(server); server = null;
  const file = path.join(dir, 'db.json'); const db = JSON.parse(fs.readFileSync(file)); db.users.find(u => u.id === 'admin_check').role = 'patient'; fs.writeFileSync(file, JSON.stringify(db));
  // With CHECK_MONGODB_URI the server reloads from MongoDB on start, so demote the account there too
  if (process.env.CHECK_MONGODB_URI) {
    const mongoose = (await import('../scripts/lib/localBackend.mjs')).backendRequire('mongoose');
    const connection = await mongoose.createConnection(process.env.CHECK_MONGODB_URI).asPromise();
    await connection.db.collection('users').updateOne({ id: 'admin_check' }, { $set: { role: 'patient' } });
    await connection.close();
  }
  // Restart with the original signing key to verify current roles, not just invalid signatures.
  // The next run below uses a dedicated token signed with this known test secret.
  const secret = randomSecret();
  const jwt = (await import('../scripts/lib/localBackend.mjs')).backendRequire('jsonwebtoken');
  const oldAdmin = jwt.sign({ id: 'admin_check', role: 'admin' }, secret, { expiresIn: '1h' });
  const expired = jwt.sign({ id: 'admin_check', role: 'admin' }, secret, { expiresIn: -1 });
  server = startServer({ dataDir: dir, port, jwtSecret: secret }); await waitUntilUp(port);
  await request('get', '/api/admin/tests', oldAdmin, undefined, 403);
  assert(!JSON.stringify(await request('get', '/api/tests', oldAdmin)).includes('basePrice'));
  await request('get', '/api/admin/tests', expired, undefined, 403);
  console.log(`PASS: ${count} real-backend admin API assertions plus pricing, ownership, analytics and role checks.`);
} finally {
  if (server) await stopServer(server);
  fs.rmSync(dir, { recursive: true, force: true });
}
