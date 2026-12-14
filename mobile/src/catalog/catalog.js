// Searching, filtering and sorting the test catalogue. Search matches the test name, category or specimen,
// in English and in the reader's language, the same as the website. Sorting uses the server's final prices;
// it never changes them.
import { translate } from '../i18n';
import { categoryKey, categoryText, specimenText } from './catalogText';

const sortOption = (value, key) => ({ value, get label() { return translate(key); } });

export const SORT_OPTIONS = [
  sortOption('recommended', 'sort.recommended'),
  sortOption('price-asc', 'sort.priceAsc'),
  sortOption('price-desc', 'sort.priceDesc'),
  sortOption('name', 'sort.name'),
];

export function matchesQuery(test, query) {
  const needle = String(query ?? '').trim().toLowerCase();
  if (!needle) return true;
  return [test.testName, test.category, test.sampleType, categoryText(test), specimenText(test)]
    .some(text => String(text ?? '').toLowerCase().includes(needle));
}

// Each category once, as { key, label }. Older spellings of a listed category (e.g. "Haematology") share its key.
export function getCategories(tests) {
  const byKey = new Map();
  for (const test of tests) {
    const key = categoryKey(test);
    if (key && !byKey.has(key)) byKey.set(key, categoryText(test).trim());
  }
  return [...byKey].map(([key, label]) => ({ key, label })).sort((a, b) => a.label.localeCompare(b.label));
}

// category is a key from getCategories
export function filterTests(tests, { query = '', category = null } = {}) {
  return tests.filter(test => (!category || categoryKey(test) === category) && matchesQuery(test, query));
}

const COMPARE = {
  'price-asc': (a, b) => a.pricing.finalPrice - b.pricing.finalPrice,
  'price-desc': (a, b) => b.pricing.finalPrice - a.pricing.finalPrice,
  name: (a, b) => a.testName.localeCompare(b.testName),
};

// "recommended" keeps the lab's own order. Equal items keep their order too.
export function sortTests(tests, sort) {
  const compare = COMPARE[sort];
  if (!compare) return tests;
  return tests
    .map((test, index) => ({ test, index }))
    .sort((a, b) => compare(a.test, b.test) || a.index - b.index)
    .map(({ test }) => test);
}
