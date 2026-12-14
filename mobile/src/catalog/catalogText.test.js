import i18n from '../i18n';
import { categoryKey, categoryText, formatSpecimens, isListedSpecimenText, specimenText } from './catalogText';

afterEach(() => i18n.changeLanguage('en'));

const listed = { category: 'Biochemistry', categoryId: 'biochemistry', sampleType: 'Serum / Plasma', specimenTypes: ['serum', 'plasma'], sampleTypeOther: '' };
const older = { category: 'Haematology', categoryId: 'hematology', sampleType: 'Whole Blood (EDTA)', specimenTypes: ['whole_blood'], sampleTypeOther: '' };
const freeText = { category: 'Vitamins', categoryId: null, sampleType: 'Serum', specimenTypes: ['serum'], sampleTypeOther: '' };

it('translates listed names and keeps text typed in the admin’s own words', async () => {
  expect(categoryText(listed)).toBe('Biochemistry');
  expect(specimenText(listed)).toBe('Serum / Plasma');
  await i18n.changeLanguage('mr');
  expect(categoryText(listed)).toBe('बायोकेमिस्ट्री');
  expect(specimenText(listed)).toBe('सिरम / प्लाझ्मा');
  expect(categoryText(older)).toBe('Haematology');
  expect(specimenText(older)).toBe('Whole Blood (EDTA)');
  expect(categoryText(freeText)).toBe('Vitamins');
});

it('writes "Other" as the admin’s words, in the list’s order', () => {
  expect(formatSpecimens(['other', 'urine'], ' Nasal wash ')).toBe('Urine / Nasal wash');
  expect(isListedSpecimenText({ sampleType: 'Urine / Nasal wash', specimenTypes: ['urine', 'other'], sampleTypeOther: 'Nasal wash' })).toBe(true);
  expect(isListedSpecimenText(older)).toBe(false);
});

it('filters older spellings with their listed category', () => {
  expect(categoryKey(older)).toBe('hematology');
  expect(categoryKey(freeText)).toBe('Vitamins');
});

it('copes with tests from a server that sends no catalogue fields', () => {
  const plain = { category: 'Biochemistry', sampleType: 'Serum' };
  expect(categoryText(plain)).toBe('Biochemistry');
  expect(specimenText(plain)).toBe('Serum');
  expect(categoryKey(plain)).toBe('Biochemistry');
});
