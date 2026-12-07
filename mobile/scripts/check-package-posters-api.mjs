// Phase 3 checks for package posters, against the repository's real Express server on throwaway data.
//
//   npm run check-package-posters-api                       (JSON database)
//   CHECK_MONGODB_URI=mongodb://127.0.0.1:27999/x npm run check-package-posters-api   (a MongoDB on this computer)
//
// Covers: admin-only upload/replace/remove/preview, image validation, the public poster only while the
// package is running, cache headers, the catalogue's posterUrl, posters kept apart per package and apart
// from the festival offer's poster, removal with the package, and persistence through a restart.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { assertBackendInstalled, backendRequire, createDatabase, randomSecret, startServer, stopServer, waitUntilUp } from './lib/localBackend.mjs';

assertBackendInstalled();
const port = Number(process.env.CHECK_PORT || 3994);
const root = `http://localhost:${port}`;
const mongoUri = process.env.CHECK_MONGODB_URI;
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'yhd-package-posters-check-'));
const accounts = [
  { id: 'admin_check', name: 'Admin Check', email: 'admin@example.test', phone: '9000000001', role: 'admin' },
  { id: 'patient_check', name: 'Patient Check', email: 'patient@example.test', phone: '9000000002', role: 'patient' },
];
const DAY = 86400000;
const iso = ms => new Date(ms).toISOString();
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

// Real, minimal image files (checked by signature on the server)
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');
const JPEG = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(60, 1), Buffer.from([0xff, 0xd9])]);
const WEBP = Buffer.concat([Buffer.from('RIFF'), Buffer.from([30, 0, 0, 0]), Buffer.from('WEBPVP8 '), Buffer.alloc(22, 2)]);
const dataUrl = (type, bytes) => `data:${type};base64,${bytes.toString('base64')}`;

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
// Fetches an image route; returns status, headers and bytes
async function image(route, token) {
  const res = await fetch(root + route, { headers: token ? { Authorization: `Bearer ${token}` } : {} });
  count++;
  return { status: res.status, type: res.headers.get('content-type'), cache: res.headers.get('cache-control'), nosniff: res.headers.get('x-content-type-options'), bytes: Buffer.from(await res.arrayBuffer()) };
}

try {
  const passwords = await createDatabase({ dataDir: dir, port, accounts });
  const secret = randomSecret();
  server = startServer({ dataDir: dir, port, jwtSecret: secret });
  await waitUntilUp(port);
  const login = async a => (await request('post', '/api/auth/login', null, { email: a.email, password: passwords[a.id], portal: a.role })).token;
  let admin = await login(accounts[0]);
  const patient = await login(accounts[1]);
  const now = Date.now();
  const base = { description: 'Poster check', startsAt: iso(now - 60000), endsAt: iso(now + 7 * DAY) };
  const running = (await request('post', '/api/admin/packages', admin, { ...base, name: 'Running', testIds: ['t1', 't2'], packagePrice: 600 }, 201)).package;
  const other = (await request('post', '/api/admin/packages', admin, { ...base, name: 'Other', testIds: ['t1', 't3'], packagePrice: 700 }, 201)).package;
  const scheduled = (await request('post', '/api/admin/packages', admin, { ...base, name: 'Later', testIds: ['t2', 't3'], packagePrice: 800, startsAt: iso(now + DAY) }, 201)).package;
  const publicPackage = async id => (await request('get', '/api/tests', patient)).packages.find(p => p.id === id);
  const adminPackage = async id => (await request('get', '/api/admin/packages', admin)).packages.find(p => p.id === id);
  const posterRoute = id => `/api/admin/packages/${id}/poster`;

  // ---- Only admins manage posters ----
  for (const [method, body] of [['put', { image: dataUrl('image/png', PNG) }], ['delete', undefined], ['get', undefined]]) {
    await request(method, posterRoute(running.id), null, body, 401);
    await request(method, posterRoute(running.id), patient, body, 403);
  }
  assert.equal((await publicPackage(running.id)).posterUrl, null, 'no poster yet');
  assert.equal((await image(`/api/packages/${running.id}/poster`)).status, 404);
  assert.equal((await image(posterRoute(running.id), admin)).status, 404);
  assert.equal((await request('delete', posterRoute(running.id), admin, undefined, 404)).code, 'PACKAGE_POSTER_NOT_FOUND');
  assert.equal((await request('put', posterRoute('pkg_000000000000'), admin, { image: dataUrl('image/png', PNG) }, 404)).code, 'PACKAGE_NOT_FOUND');

  // ---- Only real JPEG, PNG or WebP images up to 2 MB ----
  const tooBig = Buffer.concat([PNG.subarray(0, 8), Buffer.alloc(2 * 1024 * 1024)]);
  for (const bad of [undefined, 'not an image', dataUrl('image/gif', Buffer.from('GIF89a')), dataUrl('image/png', JPEG), dataUrl('image/jpeg', Buffer.from('plain text')), dataUrl('image/png', tooBig), 'data:image/svg+xml;base64,PHN2Zy8+']) {
    assert.equal((await request('put', posterRoute(running.id), admin, { image: bad }, 400)).code, 'PACKAGE_POSTER_INVALID', String(bad).slice(0, 40));
  }
  assert.equal((await adminPackage(running.id)).posterUpdatedAt, null, 'a rejected upload changes nothing');

  // ---- Upload: catalogue gets a versioned posterUrl; the public poster is served with cache headers ----
  const uploaded = (await request('put', posterRoute(running.id), admin, { image: dataUrl('image/png', PNG) })).package;
  assert(uploaded.posterUpdatedAt, 'posterUpdatedAt is set');
  assert.equal(uploaded.status, 'running');
  const listed = await publicPackage(running.id);
  assert.equal(listed.posterUrl, `/api/packages/${running.id}/poster?v=${encodeURIComponent(uploaded.posterUpdatedAt)}`);
  const pub = await image(listed.posterUrl);
  assert.equal(pub.status, 200);
  assert.equal(pub.type, 'image/png');
  assert.equal(pub.cache, 'public, max-age=300');
  assert.equal(pub.nosniff, 'nosniff');
  assert(pub.bytes.equals(PNG), 'the public poster is the uploaded image');
  const preview = await image(posterRoute(running.id), admin);
  assert.equal(preview.status, 200);
  assert.equal(preview.cache, 'private, no-store');
  assert(preview.bytes.equals(PNG));

  // ---- Replace: a new version, so browsers fetch the new image ----
  await sleep(5);
  const replaced = (await request('put', posterRoute(running.id), admin, { image: dataUrl('image/jpeg', JPEG) })).package;
  assert.notEqual(replaced.posterUpdatedAt, uploaded.posterUpdatedAt);
  const relisted = await publicPackage(running.id);
  assert.notEqual(relisted.posterUrl, listed.posterUrl);
  const replacedImage = await image(relisted.posterUrl);
  assert.equal(replacedImage.type, 'image/jpeg');
  assert(replacedImage.bytes.equals(JPEG));

  // ---- Editing a package keeps its poster; the poster version cannot be set by the client ----
  const edited = (await request('put', `/api/admin/packages/${running.id}`, admin, { packagePrice: 650, posterUpdatedAt: 'hack' })).package;
  assert.equal(edited.posterUpdatedAt, replaced.posterUpdatedAt);
  assert.equal((await image(`/api/packages/${running.id}/poster`)).status, 200);
  const created = (await request('post', '/api/admin/packages', admin, { ...base, name: 'Sneaky', testIds: ['t1', 't2'], packagePrice: 500, posterUpdatedAt: 'hack' }, 201)).package;
  assert.equal(created.posterUpdatedAt, null);
  await request('delete', `/api/admin/packages/${created.id}`, admin);

  // ---- The public poster appears only while the package is running ----
  await request('put', posterRoute(scheduled.id), admin, { image: dataUrl('image/webp', WEBP) });
  assert.equal((await image(posterRoute(scheduled.id), admin)).status, 200, 'admins can preview before it starts');
  assert.equal((await image(posterRoute(scheduled.id), admin)).type, 'image/webp');
  assert.equal((await image(`/api/packages/${scheduled.id}/poster`)).status, 404, 'scheduled: hidden');
  assert.equal(await publicPackage(scheduled.id), undefined);

  await request('put', `/api/admin/packages/${running.id}`, admin, { isActive: false });
  assert.equal((await image(`/api/packages/${running.id}/poster`)).status, 404, 'switched off: hidden');
  assert.equal((await image(posterRoute(running.id), admin)).status, 200, 'switched off: admin preview still works');
  await request('put', `/api/admin/packages/${running.id}`, admin, { isActive: true });
  assert.equal((await image(`/api/packages/${running.id}/poster`)).status, 200, 'switched on again: shown');

  await request('put', '/api/admin/tests/t2', admin, { isActive: false });
  assert.equal((await adminPackage(running.id)).status, 'needs_attention');
  assert.equal((await image(`/api/packages/${running.id}/poster`)).status, 404, 'needs attention: hidden');
  await request('put', '/api/admin/tests/t2', admin, { isActive: true });
  assert.equal((await image(`/api/packages/${running.id}/poster`)).status, 200);

  // ---- Odd IDs are just "not found", never a file path ----
  for (const id of ['..%2F..%2Fdb', '..', 'pkg_../../db', 'PKG_000000000000']) {
    assert.equal((await image(`/api/packages/${id}/poster`)).status, 404, id);
  }

  // ---- Posters are kept apart: per package, and from the festival offer's poster ----
  await request('put', posterRoute(other.id), admin, { image: dataUrl('image/png', PNG) });
  await request('put', '/api/admin/offer', admin, { name: 'Check festival', generalDiscountPercent: 10, testDiscounts: {}, startsAt: iso(now - 60000), endsAt: iso(now + DAY) });
  await request('put', '/api/admin/offer/poster', admin, { image: dataUrl('image/png', PNG) });
  await request('delete', '/api/admin/offer', admin); // empties the offer poster collection
  assert.equal((await image('/api/admin/offer/poster', admin)).status, 404, 'the offer poster is gone');
  for (const id of [running.id, other.id]) {
    assert.equal((await image(`/api/packages/${id}/poster`)).status, 200, 'removing the festival offer keeps package posters');
  }
  await request('put', '/api/admin/offer', admin, { name: 'Check festival', generalDiscountPercent: 10, testDiscounts: {}, startsAt: iso(now - 60000), endsAt: iso(now + DAY) });
  await request('put', '/api/admin/offer/poster', admin, { image: dataUrl('image/jpeg', JPEG) });

  const removed = (await request('delete', posterRoute(other.id), admin)).package;
  assert.equal(removed.posterUpdatedAt, null);
  assert.equal((await publicPackage(other.id)).posterUrl, null);
  assert.equal((await image(`/api/packages/${other.id}/poster`)).status, 404);
  assert.equal((await request('delete', posterRoute(other.id), admin, undefined, 404)).code, 'PACKAGE_POSTER_NOT_FOUND');
  assert.equal((await image(`/api/packages/${running.id}/poster`)).status, 200, "removing one package's poster keeps the others");
  assert((await image('/api/offers/poster')).bytes.equals(JPEG), "removing a package's poster keeps the festival poster");

  // ---- Deleting a package removes its poster from storage ----
  await request('delete', `/api/admin/packages/${scheduled.id}`, admin);
  await sleep(300);
  let connection;
  if (mongoUri) {
    const mongoose = backendRequire('mongoose');
    connection = await mongoose.createConnection(mongoUri).asPromise();
    const ids = (await connection.db.collection('packageposters').find({}, { projection: { packageId: 1 } }).toArray()).map(d => d.packageId);
    assert.deepEqual(ids, [running.id], 'MongoDB holds only the remaining package poster');
    assert.equal(await connection.db.collection('offerposters').countDocuments(), 1, 'the festival poster is in its own collection');
  } else {
    assert.deepEqual(fs.readdirSync(path.join(dir, 'package-posters')), [`${running.id}.json`], 'only the remaining package poster file is left');
  }

  // ---- Persistence: posters survive a restart ----
  const versionBefore = (await adminPackage(running.id)).posterUpdatedAt;
  await stopServer(server); server = null;
  server = startServer({ dataDir: dir, port, jwtSecret: secret });
  await waitUntilUp(port);
  admin = await login(accounts[0]);
  assert.equal((await adminPackage(running.id)).posterUpdatedAt, versionBefore);
  const afterRestart = await image((await publicPackage(running.id)).posterUrl);
  assert.equal(afterRestart.status, 200);
  assert(afterRestart.bytes.equals(JPEG), 'the poster survives a restart');
  if (connection) await connection.close();

  console.log(`PASS: ${count} package poster checks (${mongoUri ? 'MongoDB' : 'JSON'} mode).`);
} finally {
  if (server) await stopServer(server);
  fs.rmSync(dir, { recursive: true, force: true });
}
