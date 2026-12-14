// Checks the diagnostic categories and sample specimen types end to end:
//  1. The app's and the website's English names match the only list (frontend/src/lib/testCatalog.ts),
//     Marathi has every name, and the app's form rules give the same answers as the server's.
//  2. The real backend (temporary database) accepts every category, enforces the category → specimen
//     defaults, accepts exceptions and several specimens, keeps older records and older clients working,
//     and sends replies the app's schemas accept.
//
//   npm run check-test-catalog
//
// Optional: CHECK_MONGODB_URI=mongodb://127.0.0.1:27999/yhd-check runs part 2 against a throwaway MongoDB.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { assertBackendInstalled, createDatabase, randomSecret, startServer, stopServer, waitUntilUp } from './lib/localBackend.mjs';

const load = async url => {
  const loaded = await import(new URL(url, import.meta.url).href);
  return { ...loaded.default, ...loaded };
};
const catalog = await load('../../frontend/src/lib/testCatalog.ts');
const webEn = (await load('../../frontend/src/i18n/locales/en.ts')).default;
const webMr = (await load('../../frontend/src/i18n/locales/mr.ts')).default;
const appEn = (await load('../src/i18n/locales/en.js')).default;
const appMr = (await load('../src/i18n/locales/mr.js')).default;
const rules = await load('../src/catalog/specimenRules.js');
const text = await load('../src/catalog/catalogText.js');
const schemas = await load('../src/api/schemas.js');
const { z } = await import('zod');

let count = 0;
const check = (fn, label) => { fn(); count++; return label; };

// ---------- 1. Names and rules ----------
const ids = list => list.map(entry => entry.id);
for (const [name, resource] of [['website en', webEn], ['app en', appEn]]) {
  check(() => assert.deepEqual(Object.keys(resource.catalog.categories), ids(catalog.TEST_CATEGORIES), `${name}: category ids or order differ`));
  check(() => assert.deepEqual(Object.keys(resource.catalog.specimens), ids(catalog.TEST_SPECIMENS), `${name}: specimen ids or order differ`));
  for (const c of catalog.TEST_CATEGORIES) check(() => assert.equal(resource.catalog.categories[c.id], c.label, `${name}: ${c.id}`));
  for (const s of catalog.TEST_SPECIMENS) check(() => assert.equal(resource.catalog.specimens[s.id], s.label, `${name}: ${s.id}`));
}
for (const [name, resource] of [['website mr', webMr], ['app mr', appMr]]) {
  check(() => assert.deepEqual(Object.keys(resource.catalog.categories), ids(catalog.TEST_CATEGORIES), `${name}: categories`));
  check(() => assert.deepEqual(Object.keys(resource.catalog.specimens), ids(catalog.TEST_SPECIMENS), `${name}: specimens`));
}
check(() => assert.equal(catalog.TEST_CATEGORIES.length, 15));
check(() => assert.equal(catalog.TEST_SPECIMENS.length, 24));

// The requested default mapping, written out again here so a change to the list is noticed
const REQUESTED = {
  biochemistry: 'serum plasma whole_blood urine csf other_body_fluids',
  hematology: 'whole_blood bone_marrow',
  clinical_pathology: 'urine stool semen other_body_fluids',
  microbiology: 'whole_blood urine stool sputum swab pus tissue csf other_body_fluids',
  serology: 'serum plasma whole_blood',
  immunology: 'serum plasma whole_blood',
  endocrinology: 'serum plasma urine saliva',
  coagulation: 'citrated_plasma whole_blood',
  histopathology: 'tissue biopsy',
  cytology: 'cells smear other_body_fluids',
  molecular_diagnostics: 'whole_blood plasma swab buccal_swab saliva tissue sputum',
  toxicology: 'whole_blood urine hair serum plasma',
  clinical_genetics: 'whole_blood tissue buccal_swab',
  transfusion_medicine: 'whole_blood serum plasma',
};
for (const [id, list] of Object.entries(REQUESTED)) {
  check(() => assert.deepEqual([...catalog.specimenIdsForCategory(id)].sort(), [...list.split(' '), 'other'].sort(), `mapping ${id}`));
}
check(() => assert.deepEqual(catalog.specimenIdsForCategory('other'), ids(catalog.TEST_SPECIMENS)));

// The app's form rules, fed the server's catalogOptions, agree with the server's rules
const options = schemas.catalogOptionsSchema.parse(catalog.catalogOptions());
let seed = 2024;
const random = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
const pick = list => list[Math.floor(random() * list.length)];
const categoryChoices = [...ids(catalog.TEST_CATEGORIES), null];
const specimenChoices = [...ids(catalog.TEST_SPECIMENS), 'unknown_thing'];
for (let i = 0; i < 5000; i++) {
  const input = {
    categoryId: pick(categoryChoices),
    specimenTypes: Array.from({ length: Math.floor(random() * 4) }, () => pick(specimenChoices)),
    sampleTypeOther: pick(['', '  ', 'Peritoneal wash', 'x'.repeat(201)]),
    specimenException: random() < 0.2,
  };
  const server = catalog.specimenProblem(input);
  const app = rules.specimenProblem(options, input);
  check(() => assert.deepEqual(app && { code: app.code, specimens: app.specimens }, server && { code: server.code, specimens: server.specimens }, JSON.stringify(input)));
  check(() => assert.deepEqual(rules.specimensFor(options, input.categoryId, input.specimenException), catalog.specimenIdsForCategory(input.categoryId, input.specimenException)));
}

// Reading older free text
const derive = value => catalog.deriveSpecimenTypes(value);
check(() => assert.deepEqual(derive('Serum / Plasma'), { specimenTypes: ['serum', 'plasma'], sampleTypeOther: '' }));
check(() => assert.deepEqual(derive('Whole Blood (EDTA)'), { specimenTypes: ['whole_blood'], sampleTypeOther: '' }));
check(() => assert.deepEqual(derive('EDTA Whole Blood'), { specimenTypes: ['whole_blood'], sampleTypeOther: '' }));
check(() => assert.deepEqual(derive('serum'), { specimenTypes: ['serum'], sampleTypeOther: '' }));
check(() => assert.deepEqual(derive('CSF'), { specimenTypes: ['csf'], sampleTypeOther: '' }));
check(() => assert.deepEqual(derive('Bone Marrow'), { specimenTypes: ['bone_marrow'], sampleTypeOther: '' }));
check(() => assert.deepEqual(derive('Nasal wash'), { specimenTypes: ['other'], sampleTypeOther: 'Nasal wash' }));
check(() => assert.deepEqual(derive('Serum / Nasal wash'), { specimenTypes: ['other'], sampleTypeOther: 'Serum / Nasal wash' }));

// The app shows the same English text as the website for the same test
const enT = key => key.split('.').reduce((o, k) => o?.[k], webEn) ?? key;
const fixtures = [
  { category: 'Hematology', sampleType: 'Whole Blood / Bone Marrow' },
  { category: 'Haematology', sampleType: 'Whole Blood (EDTA)' },
  { category: 'Vitamins', sampleType: 'Serum' },
  { category: 'Microbiology', sampleType: 'Urine / Nasal wash', specimenTypes: ['urine', 'other'], sampleTypeOther: 'Nasal wash' },
];
for (const fixture of fixtures) {
  const test = catalog.withCatalogFields(fixture);
  check(() => assert.equal(text.categoryText(test), catalog.categoryText(test, enT), `category ${fixture.category}`));
  check(() => assert.equal(text.specimenText(test), catalog.specimenText(test, enT), `specimen ${fixture.sampleType}`));
  check(() => assert.equal(text.categoryKey(test), catalog.categoryKey(test)));
}
check(() => assert.equal(catalog.categoryText(catalog.withCatalogFields(fixtures[1]), enT), 'Haematology'), 'older spelling shown as typed');
check(() => assert.equal(catalog.specimenText(catalog.withCatalogFields(fixtures[1]), enT), 'Whole Blood (EDTA)'), 'older text shown as typed');
console.log(`Names and rules: ${count} checks passed.`);

// ---------- 2. Real backend ----------
assertBackendInstalled();
const port = Number(process.env.CHECK_PORT || 3996);
const root = `http://localhost:${port}`;
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'yhd-catalog-check-'));
const accounts = [
  { id: 'admin_cat', name: 'Admin Check', email: 'admin@example.test', phone: '9000000001', role: 'admin' },
  { id: 'patient_cat', name: 'Patient Check', email: 'patient@example.test', phone: '9000000002', role: 'patient' },
];
let server;
const apiCount = { n: 0 };
async function request(method, route, token, body, expected = 200) {
  const res = await fetch(root + route, { method, headers: { ...(token ? { Authorization: `Bearer ${token}` } : {}), 'Content-Type': 'application/json' }, body: body === undefined ? undefined : JSON.stringify(body) });
  const data = await res.json();
  assert.equal(res.status, expected, `${method} ${route} ${JSON.stringify(body ?? '').slice(0, 160)}: ${JSON.stringify(data).slice(0, 240)}`);
  apiCount.n++;
  return data;
}
const adminReply = z.object({ tests: z.array(schemas.adminTestSchema), catalogOptions: schemas.catalogOptionsSchema });

try {
  const passwords = await createDatabase({ dataDir: dir, port, accounts });
  server = startServer({ dataDir: dir, port, jwtSecret: randomSecret() });
  await waitUntilUp(port);
  const login = async (a, portal) => (await request('post', '/api/auth/login', null, { email: a.email, password: passwords[a.id], portal })).token;
  const admin = await login(accounts[0], 'admin');
  const patient = await login(accounts[1], 'patient');
  const base = { description: 'Catalogue check', preparationInstructions: 'None', basePrice: 50, sellingPrice: 150, reportTime: '24 Hours', isActive: true };

  // Authorisation is unchanged
  await request('post', '/api/admin/tests', patient, { ...base, testName: 'x', category: 'Biochemistry', specimenTypes: ['serum'] }, 403);
  await request('post', '/api/admin/tests', null, { ...base, testName: 'x', category: 'Biochemistry', specimenTypes: ['serum'] }, 401);

  // The admin list carries the master data, in the shape the app expects
  const first = adminReply.parse(await request('get', '/api/admin/tests', admin));
  assert.deepEqual(first.catalogOptions, options);
  // The sample tests saved before this change are still served, unchanged, with types read from their text
  const legacy = Object.fromEntries(first.tests.map(t => [t.id, t]));
  assert.equal(legacy.t1.category, 'Haematology'); assert.equal(legacy.t1.categoryId, 'hematology');
  assert.equal(legacy.t1.sampleType, 'Whole Blood (EDTA)'); assert.deepEqual(legacy.t1.specimenTypes, ['whole_blood']);
  assert.deepEqual(legacy.t2.specimenTypes, ['serum', 'plasma']);
  assert.equal(legacy.t3.category, 'Hormone & Endocrine'); assert.equal(legacy.t3.categoryId, null);

  // Every category, with its first default specimen, from both the website's and the app's request shapes
  const created = [];
  for (const c of catalog.TEST_CATEGORIES) {
    const specimen = catalog.specimenIdsForCategory(c.id)[0];
    const { test } = await request('post', '/api/admin/tests', admin, { ...base, testName: `${c.label} check`, category: c.label, specimenTypes: [specimen], sampleTypeOther: '' }, 201);
    schemas.adminTestSchema.parse(test);
    assert.equal(test.category, c.label); assert.equal(test.categoryId, c.id);
    assert.deepEqual(test.specimenTypes, [specimen]);
    assert.equal(test.sampleType, catalog.findSpecimen(specimen).label);
    created.push(test);
  }
  // An identifier is accepted as the category too
  const byId = (await request('post', '/api/admin/tests', admin, { ...base, testName: 'By id', category: 'molecular_diagnostics', specimenTypes: ['buccal_swab'] }, 201)).test;
  assert.equal(byId.category, 'Molecular Diagnostics');

  // Several specimens, stored in the list's order with readable text
  const multi = (await request('post', '/api/admin/tests', admin, { ...base, testName: 'Multi', category: 'Biochemistry', specimenTypes: ['urine', 'serum', 'plasma'] }, 201)).test;
  assert.deepEqual(multi.specimenTypes, ['serum', 'plasma', 'urine']); assert.equal(multi.sampleType, 'Serum / Plasma / Urine');

  // Other (Specify)
  await request('post', '/api/admin/tests', admin, { ...base, testName: 'Other', category: 'Hematology', specimenTypes: ['other'] }, 400);
  await request('post', '/api/admin/tests', admin, { ...base, testName: 'Other', category: 'Hematology', specimenTypes: ['other'], sampleTypeOther: 'x'.repeat(201) }, 400);
  const other = (await request('post', '/api/admin/tests', admin, { ...base, testName: 'Other', category: 'Hematology', specimenTypes: ['whole_blood', 'other'], sampleTypeOther: '  Peripheral smear slide ' }, 201)).test;
  assert.equal(other.sampleType, 'Whole Blood / Peripheral smear slide'); assert.equal(other.sampleTypeOther, 'Peripheral smear slide');

  // Invalid input
  const bad = [
    { category: 'Hematology', specimenTypes: ['serum'] },                // not a default for Hematology
    { category: 'Histopathology', specimenTypes: ['whole_blood'] },
    { category: 'Coagulation', specimenTypes: ['plasma'] },
    { category: 'Astrology', specimenTypes: ['serum'] },                 // unknown category
    { category: '', specimenTypes: ['serum'] },
    { category: 'Biochemistry', specimenTypes: ['blood_sugar'] },        // unknown specimen
    { category: 'Biochemistry', specimenTypes: [] },
    { category: 'Biochemistry', specimenTypes: 'serum' },
    { category: 'Biochemistry', specimenTypes: [1] },
    { category: 'Biochemistry', specimenTypes: ['serum', 'serum'] },
    { category: 'Biochemistry', specimenTypes: ['serum'], specimenException: 'yes' },
    { category: 'Biochemistry', specimenTypes: ['other'], sampleTypeOther: 5 },
    { category: 'Biochemistry' },                                         // no specimen at all
  ];
  for (const fields of bad) await request('post', '/api/admin/tests', admin, { ...base, testName: 'Bad', ...fields }, 400);
  const notAllowed = await request('post', '/api/admin/tests', admin, { ...base, testName: 'Bad', category: 'Hematology', specimenTypes: ['serum'] }, 400);
  assert.match(notAllowed.error, /Serum is not a default specimen for Hematology/);

  // A test-specific exception allows any specimen
  const exception = (await request('post', '/api/admin/tests', admin, { ...base, testName: 'Exception', category: 'Hematology', specimenTypes: ['serum'], specimenException: true }, 201)).test;
  assert.equal(exception.specimenException, true);
  // Switching the exception off while the specimen does not suit the category is refused
  await request('put', `/api/admin/tests/${exception.id}`, admin, { specimenException: false }, 400);

  // Older app versions send only free text: still accepted and kept exactly as typed
  const oldClient = (await request('post', '/api/admin/tests', admin, { ...base, testName: 'Old app', category: 'Hematology', sampleType: 'Whole Blood (EDTA)' }, 201)).test;
  assert.equal(oldClient.sampleType, 'Whole Blood (EDTA)'); assert.deepEqual(oldClient.specimenTypes, ['whole_blood']);
  const oldFree = (await request('post', '/api/admin/tests', admin, { ...base, testName: 'Old app 2', category: 'Other', sampleType: 'Nasal wash' }, 201)).test;
  assert.deepEqual(oldFree.specimenTypes, ['other']); assert.equal(oldFree.sampleTypeOther, 'Nasal wash');
  await request('post', '/api/admin/tests', admin, { ...base, testName: 'Old app 3', category: 'Histopathology', sampleType: 'Serum' }, 400);

  // Editing: a category change must suit the specimens; an incompatible change is refused
  const bio = created.find(t => t.categoryId === 'biochemistry');
  await request('put', `/api/admin/tests/${bio.id}`, admin, { category: 'Hematology' }, 400);
  const moved = (await request('put', `/api/admin/tests/${bio.id}`, admin, { category: 'Hematology', specimenTypes: ['whole_blood', 'bone_marrow'] })).test;
  assert.equal(moved.category, 'Hematology'); assert.equal(moved.sampleType, 'Whole Blood / Bone Marrow');
  // Editing other fields leaves the catalogue fields alone
  const repriced = (await request('put', `/api/admin/tests/${bio.id}`, admin, { sellingPrice: 175, category: 'Hematology', sampleType: 'Whole Blood / Bone Marrow' })).test;
  assert.deepEqual(repriced.specimenTypes, ['whole_blood', 'bone_marrow']); assert.equal(repriced.sellingPrice, 175);

  // Older records: unchanged category and specimen text are kept exactly when edited (website/app edit shape)
  const keep = (await request('put', '/api/admin/tests/t1', admin, { ...base, testName: legacy.t1.testName, category: 'Haematology', sampleType: 'Whole Blood (EDTA)', specimenException: false })).test;
  assert.equal(keep.category, 'Haematology'); assert.equal(keep.sampleType, 'Whole Blood (EDTA)');
  const vitamins = (await request('put', '/api/admin/tests/t6', admin, { sellingPrice: 1000, category: 'Vitamins' })).test;
  assert.equal(vitamins.category, 'Vitamins');
  await request('put', '/api/admin/tests/t6', admin, { category: 'Vitamins & Minerals' }, 400);
  await request('put', '/api/admin/tests/t3', admin, { isActive: false });
  await request('put', '/api/admin/tests/t3', admin, { isActive: true });
  // Reclassifying an older test into the list
  const reclassified = (await request('put', '/api/admin/tests/t3', admin, { category: 'Endocrinology', specimenTypes: ['serum'] })).test;
  assert.equal(reclassified.category, 'Endocrinology'); assert.equal(reclassified.sampleType, 'Serum');
  await request('put', '/api/admin/tests/missing', admin, { category: 'Biochemistry', specimenTypes: ['serum'] }, 404);

  // Patients and the app see the same catalogue: categoryId and specimenTypes on every test, no base prices
  for (const token of [null, patient]) {
    const reply = await request('get', '/api/tests', token);
    assert(!JSON.stringify(reply).includes('basePrice'));
    const parsed = schemas.catalogReplySchema.parse(reply);
    const m = parsed.tests.find(t => t.id === multi.id);
    assert.deepEqual(m.specimenTypes, ['serum', 'plasma', 'urine']); assert.equal(m.categoryId, 'biochemistry');
    assert.equal(text.specimenText(m), 'Serum / Plasma / Urine');
    const one = (await request('get', `/api/tests/${other.id}`, token)).test;
    assert.equal(one.sampleTypeOther, 'Peripheral smear slide');
  }

  // Everything persisted: read back after a restart
  await stopServer(server);
  server = startServer({ dataDir: dir, port, jwtSecret: randomSecret() });
  await waitUntilUp(port);
  const admin2 = await login(accounts[0], 'admin');
  const after = adminReply.parse(await request('get', '/api/admin/tests', admin2));
  const stored = Object.fromEntries(after.tests.map(t => [t.id, t]));
  assert.deepEqual(stored[multi.id].specimenTypes, ['serum', 'plasma', 'urine']);
  assert.equal(stored[exception.id].specimenException, true);
  assert.equal(stored[other.id].sampleTypeOther, 'Peripheral smear slide');
  assert.equal(stored.t1.sampleType, 'Whole Blood (EDTA)'); assert.equal(stored.t1.category, 'Haematology');
  assert.equal(stored.t6.category, 'Vitamins');
  assert.equal(after.tests.length, 6 + catalog.TEST_CATEGORIES.length + 6);
  console.log(`Real backend${process.env.CHECK_MONGODB_URI ? ' (MongoDB)' : ' (JSON file)'}: ${apiCount.n} requests checked.`);
  console.log('All test catalogue checks passed.');
} finally {
  if (server) await stopServer(server);
  fs.rmSync(dir, { recursive: true, force: true });
}
