// Searching, filtering and sorting the test catalogue. Search matches the test name or category, the same
// as the website. Sorting uses the server's final prices; it never changes them.
import { translate } from '../i18n';

const sortOption = (value, key) => ({ value, get label() { return translate(key); } });

export const SORT_OPTIONS = [
  sortOption('recommended', 'sort.recommended'),
  sortOption('price-asc', 'sort.priceAsc'),
  sortOption('price-desc', 'sort.priceDesc'),
  sortOption('name', 'sort.name'),
];

export function matchesQuery(test, query) {
  const needle = String(query ?? '').trim().toLowerCase();
  return !needle || test.testName.toLowerCase().includes(needle) || test.category.toLowerCase().includes(needle);
}

export function getCategories(tests) {
  return [...new Set(tests.map(test => test.category.trim()).filter(Boolean))].sort((a, b) => a.localeCompare(b));
}

export function filterTests(tests, { query = '', category = null } = {}) {
  return tests.filter(test => (!category || test.category.trim() === category) && matchesQuery(test, query));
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
