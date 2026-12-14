import { filterTests, getCategories, matchesQuery, sortTests } from './catalog';
import { HEALTH_GOALS, recommendedTests } from './healthGoals';

const test = (id, testName, category, finalPrice) => ({ id, testName, category, pricing: { finalPrice } });
const TESTS = [
  test('cbc', 'Complete Blood Count (CBC)', 'Haematology', 299),
  test('lipid', 'Lipid Profile (Cholesterol Panel)', 'Biochemistry', 420),
  test('thyroid', 'Thyroid Profile (T3, T4, TSH)', 'Hormone & Endocrine', 550),
  test('hba1c', 'HbA1c (Glycated Haemoglobin)', 'Diabetes Care', 280),
  test('lft', 'Liver Function Test (LFT)', 'Biochemistry', 600),
  test('vitd', 'Vitamin D3 (25-Hydroxy)', 'Vitamins', 999),
];

describe('search and filters', () => {
  it('matches the test name or category, ignoring case, like the website', () => {
    expect(matchesQuery(TESTS[0], 'cbc')).toBe(true);
    expect(matchesQuery(TESTS[1], 'biochem')).toBe(true);
    expect(matchesQuery(TESTS[1], 'thyroid')).toBe(false);
    expect(matchesQuery(TESTS[1], '   ')).toBe(true);
  });

  it('lists each category once, in order', () => {
    expect(getCategories(TESTS).map(c => c.label)).toEqual(['Biochemistry', 'Diabetes Care', 'Haematology', 'Hormone & Endocrine', 'Vitamins']);
  });

  it('groups older spellings with the listed category and filters by its key', () => {
    const listed = [
      { ...test('a', 'A', 'Haematology', 1), categoryId: 'hematology' },
      { ...test('b', 'B', 'Hematology', 1), categoryId: 'hematology' },
      { ...test('c', 'C', 'Vitamins', 1), categoryId: null },
    ];
    expect(getCategories(listed)).toEqual([{ key: 'hematology', label: 'Haematology' }, { key: 'Vitamins', label: 'Vitamins' }]);
    expect(filterTests(listed, { category: 'hematology' }).map(t => t.id)).toEqual(['a', 'b']);
  });

  it('matches the specimen type too', () => {
    const urine = { ...test('u', 'Routine check', 'Clinical Pathology', 1), categoryId: 'clinical_pathology', sampleType: 'Urine', specimenTypes: ['urine'] };
    expect(matchesQuery(urine, 'urine')).toBe(true);
    expect(matchesQuery(urine, 'serum')).toBe(false);
  });

  it('combines a category with a search', () => {
    expect(filterTests(TESTS, { category: 'Biochemistry' }).map(t => t.id)).toEqual(['lipid', 'lft']);
    expect(filterTests(TESTS, { category: 'Biochemistry', query: 'liver' }).map(t => t.id)).toEqual(['lft']);
  });
});

describe('sorting', () => {
  it('sorts by the server price and by name, keeping the lab order otherwise', () => {
    expect(sortTests(TESTS, 'price-asc').map(t => t.id)).toEqual(['hba1c', 'cbc', 'lipid', 'thyroid', 'lft', 'vitd']);
    expect(sortTests(TESTS, 'price-desc')[0].id).toBe('vitd');
    expect(sortTests(TESTS, 'name')[0].id).toBe('cbc');
    expect(sortTests(TESTS, 'recommended')).toBe(TESTS);
  });

  it('keeps equal prices in their original order', () => {
    const same = [test('x', 'X', '', 100), test('y', 'Y', '', 100)];
    expect(sortTests(same, 'price-asc').map(t => t.id)).toEqual(['x', 'y']);
  });
});

describe('wellness guide', () => {
  it('recommends real catalogue tests for each goal', () => {
    const ids = goal => recommendedTests(HEALTH_GOALS.find(g => g.id === goal), TESTS).map(t => t.id);
    expect(ids('energy')).toEqual(['cbc', 'thyroid']);
    expect(ids('heart')).toEqual(['lipid']);
    expect(ids('diabetes')).toEqual(['hba1c']);
    expect(ids('immunity')).toEqual(['cbc', 'vitd']);
  });
});
