// Audit-only probes. No application changes. Uses the actual server with disposable local data.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import assert from 'node:assert/strict';
import { createDatabase, randomSecret, startServer, stopServer, waitUntilUp } from '../scripts/lib/localBackend.mjs';
const imported = await import('../src/api/schemas.js');
const schemas = { ...imported.default, ...imported };
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'yhd-independent-audit-'));
const port = 3996;
const evidence = [];
const add = (name, result, details) => evidence.push({ name, result, details });
let server;
const reset = crypto.randomBytes(32).toString('hex');
async function call(method, route, token, body) {
  const response = await fetch(`http://localhost:${port}${route}`, { method, headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) }, body: body === undefined ? undefined : JSON.stringify(body) });
  const text = await response.text(); let data; try { data = JSON.parse(text); } catch { data = null; }
  return { status: response.status, data };
}
try {
  const accounts = [
    { id: 'a', name: 'Audit Admin', email: 'a@example.test', phone: '9000000001', role: 'admin' },
    { id: 'p', name: 'Audit Patient', email: 'p@example.test', phone: '9000000002', role: 'patient', resetToken: crypto.createHash('sha256').update(reset).digest('hex'), resetTokenExpires: Date.now() + 3600000 },
    { id: 'o', name: 'Audit Other', email: 'o@example.test', phone: '9000000003', role: 'patient' },
  ];
  const passwords = await createDatabase({ dataDir: dir, port, accounts });
  server = startServer({ dataDir: dir, port, jwtSecret: randomSecret() }); await waitUntilUp(port);
  const tokens = {};
  for (const a of accounts) { const login = await call('POST', '/api/auth/login', null, { email: a.email, password: passwords[a.id], portal: a.role }); assert.equal(login.status, 200); tokens[a.id] = login.data.token; }
  const created = await call('POST', '/api/admin/tests', tokens.a, { testName: 'Cross-client assay', category: 'Audit', description: 'Audit specimen', preparationInstructions: 'None', basePrice: 100, sellingPrice: 400, sampleType: 'Blood', reportTime: '24h' });
  assert.equal(created.status, 201); const id = created.data.test.id;
  const mobile = schemas.catalogReplySchema.parse((await call('GET', '/api/tests', tokens.p)).data);
  assert(mobile.tests.some(t => t.id === id)); add('S1–S2 Website-compatible create → mobile catalogue API', 'PASS', 'Real POST then fresh patient GET parsed by the mobile Zod schema. No website/mobile UI was driven.');
  assert.equal((await call('PUT', `/api/admin/tests/${id}`, tokens.a, { sellingPrice: 500 })).status, 200);
  const web = (await call('GET', '/api/tests')).data.tests.find(t => t.id === id);
  assert.equal(web.pricing.finalPrice, 500); add('S3–S4 Mobile-compatible edit → website catalogue API', 'PASS', 'Fresh public GET returns 500. Mounted-screen cache refresh is not tested by this HTTP probe.');
  const date = new Date(Date.now() + 3 * 86400000).toISOString().slice(0, 10);
  const booked = await call('POST', '/api/bookings', tokens.p, { tests: [id], appointmentDate: date, appointmentTime: '09:00 AM - 11:00 AM', visitType: 'lab_visit' });
  assert.equal(booked.status, 201); const booking = booked.data.booking;
  assert((await call('GET', '/api/admin/bookings', tokens.a)).data.bookings.some(b => b.id === booking.id)); add('S5–S6 Mobile-compatible booking → website admin API', 'PASS', 'Booking persisted and returned to a separate authenticated admin request.');
  await call('PUT', `/api/admin/bookings/${booking.id}/status`, tokens.a, { status: 'confirmed' });
  const mine = schemas.myBookingsReplySchema.parse((await call('GET', '/api/bookings/my-bookings', tokens.p)).data);
  assert.equal(mine.bookings[0].status, 'confirmed'); add('S7–S8 Website-compatible status edit → mobile bookings API', 'PASS', 'Fresh mobile-parsed GET observes confirmed. Polling timing itself not measured.');
  const file = `data:application/pdf;base64,${Buffer.from('%PDF-1.4\n%%EOF').toString('base64')}`;
  const published = await call('POST', '/api/admin/reports/upload', tokens.a, { bookingId: booking.id, patientId: 'o', reportFileName: 'Audit.pdf', reportFileUrl: file });
  assert.equal(published.status, 201);
  const reports = schemas.myReportsReplySchema.parse((await call('GET', '/api/reports/my-reports', tokens.p)).data);
  assert.equal(reports.reports.length, 1); assert.equal((await call('GET', '/api/reports/my-reports', tokens.o)).data.reports.length, 0);
  add('S9–S10 Report publishing → correct mobile patient API', 'PASS', 'Server ignored a forged patientId, used the booking owner, and excluded the other patient. Native PDF rendering not tested.');
  const weak = await call('POST', '/api/auth/register', null, { name: 'Weak Input', email: 'invalid-email', phone: 'x', password: 'a', role: 'admin' });
  assert.equal(weak.status, 201); assert.equal(weak.data.user.role, 'patient');
  add('SEC-01 Registration validation', 'FAIL', 'HTTP 201 accepted invalid email, invalid phone and a one-character password. Supplied admin role was correctly ignored.');
  const changed = await call('POST', '/api/auth/reset-password', null, { token: reset, newPassword: 'Changed#Password123' }); assert.equal(changed.status, 200);
  const oldSession = await call('GET', '/api/auth/me', tokens.p); assert.equal(oldSession.status, 200);
  add('SEC-02 JWT revocation after password reset', 'FAIL', 'An access token issued before successful password reset still receives HTTP 200 from /api/auth/me.');
  await call('PUT', `/api/admin/bookings/${booking.id}/status`, tokens.a, { status: 'cancelled' });
  const cancelledUpload = await call('POST', '/api/admin/reports/upload', tokens.a, { bookingId: booking.id, reportFileName: 'Not-a-document.pdf', reportFileUrl: `data:application/pdf;base64,${Buffer.from('%PDF-not a PDF document').toString('base64')}` });
  assert.equal(cancelledUpload.status, 201);
  const resurrected = (await call('GET', '/api/admin/bookings', tokens.a)).data.bookings.find(b => b.id === booking.id);
  assert.equal(resurrected.status, 'report_uploaded');
  add('BUG-03 Report publishing changes cancelled booking', 'FAIL', 'A cancelled booking accepted another upload and changed to report_uploaded. Website selector excludes cancelled/completed bookings; mobile and backend do not enforce that guard.');
  add('SEC-04 PDF integrity', 'FAIL', 'A non-document containing only a PDF-looking prefix was accepted. Existing checks validate MIME/size/magic bytes, not PDF structure. This is not evidence of a viewer exploit.');
  const lab = await call('PUT', '/api/admin/lab-info', tokens.a, { phone: 'not-a-phone' }); assert.equal(lab.status, 200);
  add('VAL-05 Lab phone validation', 'FAIL', 'HTTP 200 accepted a non-phone string as the lab contact phone.');
  // Get financial divergence with an uncompleted, non-cancelled booking.
  await call('PUT', `/api/admin/bookings/${booking.id}/status`, tokens.a, { status: 'pending' });
  const all = (await call('GET', '/api/admin/bookings', tokens.a)).data.bookings;
  const websiteRevenue = all.filter(b => b.status !== 'cancelled').reduce((sum, b) => sum + b.totalAmount, 0);
  const analytics = (await call('GET', '/api/admin/analytics', tokens.a)).data;
  const mobileRevenue = analytics.yearly.reduce((sum, row) => sum + row.revenue, 0);
  assert.equal(websiteRevenue, 500); assert.equal(mobileRevenue, 0);
  add('PAR-06 Analytics parity', 'FAIL', 'Same pending booking: website KPI formula returns revenue 500; mobile annual aggregate returns 0 because it counts completed bookings only. Website formula was reproduced from source; website UI was not executed.');
} finally {
  if (server) await stopServer(server);
  fs.rmSync(dir, { recursive: true, force: true });
  fs.writeFileSync(new URL('./integration-results.json', import.meta.url), JSON.stringify({ auditedOn: '2026-11-14', scope: 'Real Express API, disposable JSON persistence, no production access', evidence }, null, 2));
}
console.log(JSON.stringify(evidence, null, 2));
