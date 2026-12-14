// Category and specimen names in the reader's language, the same rules as the website
// (frontend/src/lib/testCatalog.ts: categoryText, specimenText, categoryKey).
// The server sends each test's categoryId and specimenTypes, so the app never works them out itself.
// The English names in locales/en.js must match the server's list; `npm run check-test-catalog` checks it.
import { translate } from '../i18n';
import en from '../i18n/locales/en';

export const OTHER_SPECIMEN = 'other';
const SPECIMEN_ORDER = Object.keys(en.catalog.specimens);
const englishSpecimen = id => en.catalog.specimens[id] ?? id;
const isKnownCategory = id => Boolean(id && en.catalog.categories[id]);

export const categoryName = id => translate(`catalog.categories.${id}`);
export const specimenName = id => translate(`catalog.specimens.${id}`);

// "Serum / Plasma", in the list's order. "Other" is replaced by the admin's own words.
export function formatSpecimens(ids, otherText = '', labelFor = specimenName) {
  return SPECIMEN_ORDER.filter(id => ids.includes(id))
    .map(id => (id === OTHER_SPECIMEN ? String(otherText ?? '').trim() : labelFor(id)))
    .filter(Boolean)
    .join(' / ');
}

// A category typed before the category list existed (e.g. "Vitamins") is shown as typed
export function categoryText(test) {
  const category = test.category ?? '';
  return isKnownCategory(test.categoryId) && en.catalog.categories[test.categoryId] === category.trim()
    ? categoryName(test.categoryId)
    : category;
}

// Specimen text the admin typed in their own words (e.g. "Whole Blood (EDTA)") is shown unchanged
export function specimenText(test) {
  return isListedSpecimenText(test) ? formatSpecimens(test.specimenTypes, test.sampleTypeOther) : test.sampleType ?? '';
}

// True when sampleType is exactly what the specimen list writes, false for text typed in the admin's own words
export function isListedSpecimenText(test) {
  const ids = test.specimenTypes ?? [];
  return ids.length > 0 && formatSpecimens(ids, test.sampleTypeOther, englishSpecimen) === (test.sampleType ?? '').trim();
}

// The value a category filter compares: the category's identifier, or the free text of an older category
export const categoryKey = test => (isKnownCategory(test.categoryId) ? test.categoryId : (test.category ?? '').trim());
