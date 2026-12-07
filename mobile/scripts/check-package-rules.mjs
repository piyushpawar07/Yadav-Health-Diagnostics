// Proves the app's copy of the health package rules (src/packages/packageRules.js) gives exactly the same
// answers as the original used by the website and the backend (frontend/src/lib/packages.ts).
//
//   npm run check-package-rules
//
// No server or database: both files are loaded in Node and fed the same fixed and random inputs.
import assert from 'node:assert/strict';

const load = async url => {
  const loaded = await import(url);
  return { ...loaded.default, ...loaded };
};
const original = await load(new URL('../../frontend/src/lib/packages.ts', import.meta.url).href);
const copy = await load(new URL('../src/packages/packageRules.js', import.meta.url).href);

for (const key of ['PACKAGE_NAME_MAX_LENGTH', 'PACKAGE_DESCRIPTION_MAX_LENGTH', 'PACKAGE_MIN_TESTS', 'PACKAGE_MAX_TESTS']) {
  assert.equal(copy[key], original[key], `${key} differs`);
}

// The original's result carries an English message the app does not use; everything else must match
const comparable = result => (result.ok ? result : { ok: false, code: result.code, ...(result.params && { params: result.params }) });

let seed = 12345;
const random = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
const pick = list => list[Math.floor(random() * list.length)];

const tests = [
  { id: 't1', testName: 'CBC', sellingPrice: 299, isActive: true },
  { id: 't2', testName: 'Lipid', sellingPrice: 420, isActive: true },
  { id: 't3', testName: 'Thyroid', sellingPrice: 550, isActive: true },
  { id: 't4', testName: 'Old test', sellingPrice: 280, isActive: false },
  { id: 't5', testName: 'Free test', sellingPrice: 0, isActive: true },
];
const now = new Date('2026-12-07T06:00:00.000Z');
const fixed = [
  {}, null, { name: 'A' }, { name: 'x'.repeat(61) }, { name: '  Full   Body ', description: 'y'.repeat(301) },
  { name: 'Pack', testIds: 't1' }, { name: 'Pack', testIds: ['t1'] }, { name: 'Pack', testIds: ['t1', 't1'] },
  { name: 'Pack', testIds: ['t1', 'nope'] }, { name: 'Pack', testIds: ['t1', 't4'] }, { name: 'Pack', testIds: ['t1', 2] },
  { name: 'Pack', testIds: ['t1', 't2'], packagePrice: '600' }, { name: 'Pack', testIds: ['t1', 't2'], packagePrice: 600.5 },
  { name: 'Pack', testIds: ['t1', 't2'], packagePrice: 0 }, { name: 'Pack', testIds: ['t1', 't2'], packagePrice: 719 },
  { name: 'Pack', testIds: ['t1', 't2'], packagePrice: 600, isActive: 'yes' },
  { name: 'Pack', testIds: ['t1', 't2'], packagePrice: 600, startsAt: 'bad', endsAt: '2027-01-01' },
  { name: 'Pack', testIds: ['t1', 't2'], packagePrice: 600, startsAt: '2027-01-02', endsAt: '2027-01-01' },
  { name: 'Pack', testIds: ['t1', 't2'], packagePrice: 600, startsAt: '2026-01-01', endsAt: '2026-02-01' },
  { name: 'Pack', testIds: ['t1', 't2'], packagePrice: 600, startsAt: '2026-01-01', endsAt: '2026-02-01', isActive: false },
  { name: ' Pack ', description: ' Yearly ', testIds: ['t1', 't2', 't3'], packagePrice: 999, startsAt: '2026-12-01T10:00', endsAt: '2027-01-01T10:00' },
];
let compared = 0;
for (const input of fixed) {
  assert.deepEqual(comparable(copy.validatePackageInput(input, tests, now)), comparable(original.validatePackageInput(input, tests, now)), JSON.stringify(input));
  compared++;
}
for (let i = 0; i < 5000; i++) {
  const count = Math.floor(random() * 5);
  const input = {
    name: pick(['', 'P', 'Pack', ' Health  pack ', 'x'.repeat(60), 'x'.repeat(61)]),
    description: pick([undefined, '', 'Yearly', 'y'.repeat(300), 'y'.repeat(301)]),
    testIds: random() < 0.05 ? 'bad' : Array.from({ length: count }, () => pick(['t1', 't2', 't3', 't4', 't5', 'nope'])),
    packagePrice: pick([undefined, 0, 1, 299, 500, 718, 719, 1268, 1269, 99.5, '500', Math.floor(random() * 1500)]),
    startsAt: pick(['2026-11-01T00:00', '2026-12-08T00:00', 'bad', undefined]),
    endsAt: pick(['2026-12-01T00:00', '2027-01-01T00:00', '2026-11-01T00:00', 'bad']),
    isActive: pick([undefined, true, false, 'on']),
  };
  assert.deepEqual(comparable(copy.validatePackageInput(input, tests, now)), comparable(original.validatePackageInput(input, tests, now)), JSON.stringify(input));
  compared++;
}

let splits = 0;
for (let i = 0; i < 5000; i++) {
  const prices = Array.from({ length: 2 + Math.floor(random() * 6) }, () => Math.floor(random() * 2000));
  if (prices.every(p => p === 0)) prices[0] = 100;
  const price = Math.floor(random() * prices.reduce((s, p) => s + p, 0));
  assert.deepEqual(copy.allocatePackageShares(price, prices), original.allocatePackageShares(price, prices), `${price} ${prices}`);
  splits++;
}
for (const ids of [['t1', 't2'], ['t1', 'nope'], []]) assert.equal(copy.getRegularTotal(ids, tests), original.getRegularTotal(ids, tests));

console.log(`PASS: the app's package rules match the website and backend (${compared} validation cases, ${splits} price splits).`);
