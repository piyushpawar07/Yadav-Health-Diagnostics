// Checks the app's patient features against the REAL backend code, using the app's own modules
// (reply schemas, cart totals, booking rules, slot rules, report checks).
//
//   npm run check-patient-api
//
// It starts a fresh throwaway backend on port 3998 with made-up accounts (never MongoDB, email or
// Telegram; see lib/localBackend.mjs), runs every check, stops the backend and deletes its data.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { assertBackendInstalled, createDatabase, randomSecret, startServer, stopServer, waitUntilUp } from './lib/localBackend.mjs';

// The app's own modules. tsx turns them into CommonJS, where Node cannot always see each named export,
// so the whole module object is read instead.
const appModule = async file => {
  const loaded = await import(new URL(`../src/${file}`, import.meta.url).href);
  return { ...loaded.default, ...loaded };
};
const { catalogReplySchema, myBookingsReplySchema, myReportsReplySchema, slotsReplySchema, bookingReplySchema, adminBookingSchema } = await appModule('api/schemas.js');
const { buildCart, bookingSavings } = await appModule('cart/cartTotals.js');
const { BOOKING_MESSAGES, prepareBooking } = await appModule('booking/bookingRules.js');
const { addDays, getSlotState, nowInIndia } = await appModule('booking/schedule.js');
const { parseReportFile } = await appModule('reports/reportFile.js');

const PORT = Number(process.env.CHECK_PORT || 3998);
const API = `http://localhost:${PORT}/api`;
const results = [];
const check = (name, ok, detail = '') => results.push({ name, ok: Boolean(ok), detail });

async function call(method, url, { token, body } = {}) {
  const res = await fetch(API + url, {
    method,
    headers: { 'Content-Type': 'application/json', ...(token && { Authorization: `Bearer ${token}` }) },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await res.text();
  let json = null;
  try {
    json = JSON.parse(text);
  } catch {
    // not JSON
  }
  return { status: res.status, json, text };
}

const signIn = async (email, password, portal) => (await call('POST', '/auth/login', { body: { email, password, portal } })).json?.token;
const hasBasePrice = value => JSON.stringify(value).includes('"basePrice"');

assertBackendInstalled();
const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'yhd-patient-check-'));
const accounts = [
  { id: 'u_admin', name: 'Check Admin', email: 'admin@example.test', role: 'admin', phone: '9000000001' },
  { id: 'u_patient_a', name: 'Patient A', email: 'a@example.test', role: 'patient', phone: '9000000002' },
  { id: 'u_patient_b', name: 'Patient B', email: 'b@example.test', role: 'patient', phone: '9000000003' },
];

let server;
try {
  const passwords = await createDatabase({ dataDir, port: PORT, accounts });
  server = startServer({ dataDir, port: PORT, jwtSecret: randomSecret() });
  const health = await waitUntilUp(PORT);
  // With CHECK_MONGODB_URI the backend must be connected to that MongoDB (localBackend.mjs only accepts one on
  // this computer); without it, it must run on its JSON file with no database connection at all.
  if (process.env.CHECK_MONGODB_URI) {
    check('test backend is connected to the throwaway MongoDB on this computer', health.databaseConnected === true);
  } else {
    check('test backend runs without any database connection', health.databaseConnected === false);
  }

  const adminToken = await signIn('admin@example.test', passwords.u_admin, 'admin');
  const tokenA = await signIn('a@example.test', passwords.u_patient_a, 'patient');
  const tokenB = await signIn('9000000003', passwords.u_patient_b, 'patient'); // sign in by mobile number
  check('patients and admin can sign in (B by mobile number)', adminToken && tokenA && tokenB);

  // ---------- Catalogue and prices ----------
  for (const [who, token] of [['visitor', undefined], ['patient', tokenA]]) {
    const raw = await call('GET', '/tests', { token });
    check(`catalogue for a ${who}: the server sends no basePrice`, raw.status === 200 && !hasBasePrice(raw.json), `status ${raw.status}`);
    const parsed = catalogReplySchema.safeParse(raw.json);
    check(`catalogue for a ${who}: matches the app's schema`, parsed.success && parsed.data.tests.length > 0);
  }
  let catalog = catalogReplySchema.parse((await call('GET', '/tests', { token: tokenA })).json);
  const [t1, t2, t3] = catalog.tests;
  const detail = await call('GET', `/tests/${t1.id}`, { token: tokenA });
  check('test details: the server sends no basePrice', detail.status === 200 && !hasBasePrice(detail.json));
  const adminCatalog = await call('GET', '/tests', { token: adminToken });
  check('(control) the admin does get basePrice, so the check above is meaningful', hasBasePrice(adminCatalog.json));
  check('without an offer, the price to pay is the selling price', catalog.tests.every(t => t.pricing.finalPrice === t.sellingPrice && t.pricing.discountPercent === 0));

  // ---------- Festival offer set by the admin appears without an app update ----------
  const offer = await call('PUT', '/admin/offer', {
    token: adminToken,
    body: {
      name: 'Check Festival',
      generalDiscountPercent: 10,
      testDiscounts: { [t2.id]: 25 },
      startsAt: new Date(Date.now() - 60 * 1000).toISOString(),
      endsAt: new Date(Date.now() + 24 * 3600 * 1000).toISOString(),
    },
  });
  check('admin can start a festival offer', offer.status === 200, `status ${offer.status}`);
  catalog = catalogReplySchema.parse((await call('GET', '/tests', { token: tokenA })).json);
  const priced = id => catalog.tests.find(t => t.id === id);
  check('offer: the catalogue shows the offer', catalog.activeOffer?.name === 'Check Festival');
  check('offer: the general discount (10%) is applied by the server', priced(t1.id).pricing.discountPercent === 10 && priced(t1.id).pricing.finalPrice === Math.round(t1.sellingPrice * 0.9));
  check('offer: a test discount (25%) overrides the general one', priced(t2.id).pricing.discountPercent === 25 && priced(t2.id).pricing.finalPrice === Math.round(t2.sellingPrice * 0.75));

  // ---------- Booking: the app's cart total must equal the server's charge ----------
  const india = nowInIndia();
  const day1 = addDays(india.date, 1);
  const day2 = addDays(india.date, 2);
  const slots = slotsReplySchema.parse((await call('GET', `/slots/availability?date=${day1}`)).json).slots;
  check('slot availability matches the app schema (6 slots)', slots.length === 6);
  const openSlot = slots.find(slot => getSlotState(slot, day1).state === 'available');

  const cart = buildCart([t1.id, t2.id, 'test-that-was-removed'], catalog.tests);
  check('cart: a removed test is kept out of the total', cart.unavailableIds.length === 1 && cart.available.length === 2);
  const blocked = prepareBooking({ testIds: cart.available.map(t => t.id), unavailableCount: 1, date: day1, time: openSlot.timeSlot, visitType: 'lab_visit' });
  check('booking rules: booking is blocked until removed tests are taken out', !blocked.ok && blocked.errors.form === BOOKING_MESSAGES.unavailableTests);

  const labBooking = prepareBooking({ testIds: cart.available.map(t => t.id), date: day1, time: openSlot.timeSlot, visitType: 'lab_visit' });
  check('booking rules: the request holds test IDs only, never prices', labBooking.ok && !JSON.stringify(labBooking.payload).match(/price|amount/i));
  // Even a tampered request cannot set the price: the server ignores anything but the test IDs
  const tampered = { ...labBooking.payload, totalAmount: 1, tests: labBooking.payload.tests, sellingPrice: 1 };
  const booked = await call('POST', '/bookings', { token: tokenA, body: tampered });
  const booking = bookingReplySchema.parse(booked.json).booking;
  check('booking created (lab visit)', booked.status === 201, `status ${booked.status} ${booked.json?.error ?? ''}`);
  check('the booking reply sends the patient no basePrice', !hasBasePrice(booked.json));
  check("cart total shown by the app = amount charged by the server", booking.totalAmount === cart.totals.total, `app ${cart.totals.total}, server ${booking.totalAmount}`);
  check('a tampered price in the request is ignored', booking.totalAmount !== 1);
  check("savings shown by the app = savings stored with the booking", bookingSavings(booking) === cart.totals.savings, `app ${cart.totals.savings}, booking ${bookingSavings(booking)}`);
  check('the booking records the offer name', booking.offerName === 'Check Festival');

  const duplicate = await call('POST', '/bookings', { token: tokenA, body: labBooking.payload });
  check('the same test on the same day cannot be booked twice (409)', duplicate.status === 409, `status ${duplicate.status}`);

  // ---------- Home visit: the app's checks give the server's own messages ----------
  // A different slot from the lab visit above: the first slot of the day holds one booking by default
  const homeSlot = slots.find(slot => getSlotState(slot, day1).state === 'available' && slot.timeSlot !== openSlot.timeSlot);
  const homeBase = {
    testIds: [t3.id],
    date: day1,
    time: homeSlot.timeSlot,
    visitType: 'home_visit',
    details: { contactPhone: '+91 98765 43210', visitAddress: 'House 12, Test Street, Test Town', visitArea: 'Test Area', visitPincode: '110075', visitLandmark: '' },
    location: { latitude: 28.59, longitude: 77.05, accuracy: 25, pinConfirmed: true },
  };
  const cases = [
    ['PIN code', { details: { ...homeBase.details, visitPincode: '012345' } }],
    ['mobile number', { details: { ...homeBase.details, contactPhone: '12345' } }],
    ['address', { details: { ...homeBase.details, visitAddress: 'short' } }],
    ['unconfirmed pin', { location: { ...homeBase.location, pinConfirmed: false } }],
  ];
  for (const [label, change] of cases) {
    const local = prepareBooking({ ...homeBase, ...change });
    const appMessage = Object.values(local.errors ?? {})[0];
    // Send what the app would have sent without its own check, to see the server's answer
    const body = { tests: homeBase.testIds, appointmentDate: day1, appointmentTime: homeSlot.timeSlot, visitType: 'home_visit', ...(change.details ?? homeBase.details), visitLocation: change.location ?? homeBase.location };
    const server = await call('POST', '/bookings', { token: tokenA, body });
    check(`home visit, bad ${label}: app and server give the same message`, !local.ok && server.status === 400 && server.json?.error === appMessage, `app "${appMessage}" / server "${server.json?.error}"`);
  }
  const home = prepareBooking(homeBase);
  const homeBooked = await call('POST', '/bookings', { token: tokenA, body: home.payload });
  check('home visit booked with a normalised mobile number', homeBooked.status === 201 && homeBooked.json?.booking?.contactPhone === '9876543210', `status ${homeBooked.status} ${homeBooked.json?.error ?? ''}`);
  check('the home visit keeps the confirmed map pin', homeBooked.json?.booking?.visitLocation?.pinConfirmed === true);

  // ---------- Slots: past and full slots ----------
  const yesterday = addDays(india.date, -1);
  const past = await call('POST', '/bookings', { token: tokenA, body: { ...labBooking.payload, tests: [t3.id], appointmentDate: yesterday } });
  const pastLocal = prepareBooking({ testIds: [t3.id], date: yesterday, time: openSlot.timeSlot, visitType: 'lab_visit' });
  check('a past slot is refused by the server and by the app', past.status === 400 && pastLocal.errors?.time === BOOKING_MESSAGES.pastSlot, past.json?.error);

  const firstSlot = slots[0].timeSlot; // capacity 1 unless the admin changes it
  const takeA = await call('POST', '/bookings', { token: tokenA, body: { tests: [t3.id], appointmentDate: day2, appointmentTime: firstSlot, visitType: 'lab_visit' } });
  const takeB = await call('POST', '/bookings', { token: tokenB, body: { tests: [t3.id], appointmentDate: day2, appointmentTime: firstSlot, visitType: 'lab_visit' } });
  const day2Slots = slotsReplySchema.parse((await call('GET', `/slots/availability?date=${day2}`)).json).slots;
  check('a full slot is refused for the next patient', takeA.status === 201 && takeB.status === 400, `A ${takeA.status}, B ${takeB.status}`);
  check('the app shows that slot as full', getSlotState(day2Slots[0], day2).state === 'full');

  // ---------- Patients only see their own bookings and reports ----------
  const minePlain = await call('GET', '/bookings/my-bookings', { token: tokenA });
  const mineA = myBookingsReplySchema.parse(minePlain.json).bookings;
  const mineB = myBookingsReplySchema.parse((await call('GET', '/bookings/my-bookings', { token: tokenB })).json).bookings;
  check('patient A sees only their own bookings', mineA.length === 3 && mineA.every(b => b.patientId === 'u_patient_a'), `${mineA.length} bookings`);
  check("patient B cannot see patient A's bookings", !mineB.some(b => b.patientId === 'u_patient_a'));
  check('booking list for a patient has no basePrice', !hasBasePrice(minePlain.json));

  const pdf = Buffer.from('%PDF-1.4\n% made-up test report\n').toString('base64');
  const upload = await call('POST', '/admin/reports/upload', {
    token: adminToken,
    body: { bookingId: booking.id, reportFileName: 'CBC report.pdf', reportFileUrl: `data:application/pdf;base64,${pdf}` },
  });
  check('admin uploads a report for patient A', upload.status === 201, `status ${upload.status}`);
  const reportsA = myReportsReplySchema.parse((await call('GET', '/reports/my-reports', { token: tokenA })).json).reports;
  const reportsB = myReportsReplySchema.parse((await call('GET', '/reports/my-reports', { token: tokenB })).json).reports;
  check("patient A sees the report; patient B does not", reportsA.length === 1 && reportsB.length === 0);
  const file = parseReportFile(reportsA[0]?.reportFileUrl);
  check('the app accepts the report file and it really is a PDF', file?.mimeType === 'application/pdf' && Buffer.from(file.base64, 'base64').subarray(0, 5).toString() === '%PDF-');

  // ---------- Status changes by the lab reach the patient ----------
  await call('PUT', `/admin/bookings/${booking.id}/status`, { token: adminToken, body: { status: 'sample_collected' } });
  const updated = myBookingsReplySchema.parse((await call('GET', '/bookings/my-bookings', { token: tokenA })).json).bookings.find(b => b.id === booking.id);
  check('a status change by the lab shows in the patient list', updated?.status === 'sample_collected', updated?.status);

  // ---------- Admin routes are closed to patients ----------
  const adminRoutes = [
    ['POST', '/admin/tests'], ['PUT', `/admin/tests/${t1.id}`], ['DELETE', `/admin/tests/${t1.id}`],
    ['GET', '/admin/bookings'], ['PUT', `/admin/bookings/${booking.id}/status`],
    ['POST', '/admin/reports/upload'], ['GET', '/admin/reports'], ['GET', '/admin/patients'], ['PUT', '/admin/lab-info'],
    ['GET', '/admin/offer'], ['PUT', '/admin/offer'], ['DELETE', '/admin/offer'],
    ['GET', '/admin/offer/poster'], ['PUT', '/admin/offer/poster'], ['DELETE', '/admin/offer/poster'],
    ['GET', '/admin/packages'], ['POST', '/admin/packages'], ['PUT', '/admin/packages/pkg_000000000000'], ['DELETE', '/admin/packages/pkg_000000000000'],
    ['GET', '/admin/packages/pkg_000000000000/poster'], ['PUT', '/admin/packages/pkg_000000000000/poster'], ['DELETE', '/admin/packages/pkg_000000000000/poster'],
  ];
  const opened = [];
  for (const [method, url] of adminRoutes) {
    const res = await call(method, url, { token: tokenA, body: method === 'GET' || method === 'DELETE' ? undefined : { status: 'cancelled' } });
    if (res.status !== 403) opened.push(`${method} ${url} → ${res.status}`);
  }
  check(`all ${adminRoutes.length} admin routes refuse a patient (403)`, opened.length === 0, opened.join(', '));
  const stillThere = catalogReplySchema.parse((await call('GET', '/tests')).json).tests.some(t => t.id === t1.id);
  check("(control) the patient's DELETE did not remove the test", stillThere);

  // ---------- Signed-out requests ----------
  for (const [method, url] of [['GET', '/bookings/my-bookings'], ['GET', '/reports/my-reports'], ['POST', '/bookings']]) {
    const res = await call(method, url, { body: method === 'POST' ? labBooking.payload : undefined });
    check(`signed out: ${method} ${url} is refused (401)`, res.status === 401, `status ${res.status}`);
  }

  // ---------- Health packages: the app's schemas and booking rules against the real server ----------
  // The festival offer is still running here, which must not change the package price.
  const packagePrice = t1.sellingPrice + t3.sellingPrice - 100;
  const createdPackage = await call('POST', '/admin/packages', {
    token: adminToken,
    body: { name: 'Check Package', description: 'Two tests', testIds: [t1.id, t3.id], packagePrice, startsAt: new Date(Date.now() - 60 * 1000).toISOString(), endsAt: new Date(Date.now() + 24 * 3600 * 1000).toISOString() },
  });
  const packageId = createdPackage.json?.package?.id;
  check('admin creates a health package', createdPackage.status === 201 && packageId, `status ${createdPackage.status}`);
  const rawPackages = await call('GET', '/tests', { token: tokenA });
  catalog = catalogReplySchema.parse(rawPackages.json);
  const listedPackage = catalog.packages.find(p => p.id === packageId);
  check('catalogue: the app sees the running package with the server totals', listedPackage?.packagePrice === packagePrice && listedPackage.regularTotal === t1.sellingPrice + t3.sellingPrice && listedPackage.savings === 100);
  check('catalogue: a running festival offer does not change the package price', catalog.activeOffer && listedPackage?.packagePrice === packagePrice);
  check('catalogue: packages carry no basePrice', !hasBasePrice(rawPackages.json.packages));

  const day3 = addDays(india.date, 3);
  const day3Slot = slotsReplySchema.parse((await call('GET', `/slots/availability?date=${day3}`)).json).slots.find(slot => getSlotState(slot, day3).state === 'available');
  const packageRequest = prepareBooking({ packageId, date: day3, time: day3Slot.timeSlot, visitType: 'lab_visit' });
  check('booking rules: a package request holds the package ID only (no test IDs, no prices)', packageRequest.ok && packageRequest.payload.packageId === packageId && !('tests' in packageRequest.payload) && !JSON.stringify(packageRequest.payload).match(/price|amount/i));
  const packageBooked = await call('POST', '/bookings', { token: tokenA, body: packageRequest.payload });
  const packageReply = bookingReplySchema.safeParse(packageBooked.json);
  check('package booking created and matches the app schema', packageBooked.status === 201 && packageReply.success, `status ${packageBooked.status} ${packageBooked.json?.error ?? ''}`);
  const packageBooking = packageReply.data?.booking;
  check('package booking: charged the package price', packageBooking?.totalAmount === packagePrice);
  check('package booking: the app keeps the snapshot, and the shares add up to the total', packageBooking?.package?.id === packageId && packageBooking.package.tests.reduce((sum, test) => sum + test.packageShare, 0) === packagePrice);
  check('package booking: the reply sends no basePrice', !hasBasePrice(packageBooked.json));
  check('package booking: no festival saving or offer name is shown for it', packageBooking && bookingSavings(packageBooking) === 0 && !packageBooking.offerName);
  const duplicatePackage = await call('POST', '/bookings', { token: tokenA, body: packageRequest.payload });
  check('the same package on the same day cannot be booked twice (409)', duplicatePackage.status === 409, `status ${duplicatePackage.status}`);

  const adminView = (await call('GET', '/admin/bookings', { token: adminToken })).json.bookings.find(b => b.id === packageBooking?.id);
  check("admin booking list: the app's admin schema keeps the package snapshot", adminBookingSchema.safeParse(adminView).data?.package?.packagePrice === packagePrice);
  await call('DELETE', `/admin/packages/${packageId}`, { token: adminToken });
  const afterDelete = myBookingsReplySchema.parse((await call('GET', '/bookings/my-bookings', { token: tokenA })).json).bookings.find(b => b.id === packageBooking?.id);
  check('deleting the package leaves the booking and its snapshot unchanged', afterDelete?.package?.name === 'Check Package' && afterDelete.totalAmount === packagePrice);
  check('a deleted package is no longer listed', !catalogReplySchema.parse((await call('GET', '/tests')).json).packages.some(p => p.id === packageId));

  // ---------- Ending the offer restores normal prices at once ----------
  await call('DELETE', '/admin/offer', { token: adminToken });
  catalog = catalogReplySchema.parse((await call('GET', '/tests', { token: tokenA })).json);
  check('when the admin ends the offer, prices return to normal at once', !catalog.activeOffer && catalog.tests.every(t => t.pricing.finalPrice === t.sellingPrice));
} catch (error) {
  check('check run', false, error.stack ?? error.message);
} finally {
  if (server) await stopServer(server);
  fs.rmSync(dataDir, { recursive: true, force: true });
}

for (const { name, ok, detail } of results) console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${!ok && detail ? `  — ${detail}` : ''}`);
const failed = results.filter(result => !result.ok).length;
console.log(`\n${results.length - failed}/${results.length} checks passed`);
process.exit(failed ? 1 : 0);
