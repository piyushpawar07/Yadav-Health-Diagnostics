// The test catalogue's master data: the diagnostic categories, the sample specimen types, and which
// specimens each category normally uses. This file is the only copy. The backend validates with it, the
// website imports it, and the Android app receives it from GET /api/admin/tests (`catalogOptions`).
//
// The category → specimen mapping is a default for the admin form, not a clinical rule. "Other (Specify)"
// is offered in every category, and an admin can mark a single test as an exception so that it accepts any
// specimen type.
//
// Stored fields on a test:
//   category          the category's label (older tests may hold free text such as "Vitamins"; it is kept)
//   specimenTypes     specimen identifiers, e.g. ['serum', 'plasma']
//   sampleTypeOther   the admin's own words when 'other' is chosen
//   specimenException true when the test may use specimens outside its category's defaults
//   sampleType        the readable text, e.g. "Serum / Plasma". It is still stored, so older app versions
//                     that only read sampleType keep working.

export interface CatalogEntry {
  id: string;
  label: string;
  aliases?: string[]; // older spellings, matched when reading tests saved before this list existed
}

export const TEST_CATEGORIES: CatalogEntry[] = [
  { id: 'biochemistry', label: 'Biochemistry' },
  { id: 'hematology', label: 'Hematology', aliases: ['Haematology'] },
  { id: 'clinical_pathology', label: 'Clinical Pathology' },
  { id: 'microbiology', label: 'Microbiology' },
  { id: 'serology', label: 'Serology' },
  { id: 'immunology', label: 'Immunology' },
  { id: 'endocrinology', label: 'Endocrinology' },
  { id: 'coagulation', label: 'Coagulation' },
  { id: 'histopathology', label: 'Histopathology' },
  { id: 'cytology', label: 'Cytology' },
  { id: 'molecular_diagnostics', label: 'Molecular Diagnostics' },
  { id: 'toxicology', label: 'Toxicology' },
  { id: 'clinical_genetics', label: 'Clinical Genetics' },
  { id: 'transfusion_medicine', label: 'Transfusion Medicine' },
  { id: 'other', label: 'Other', aliases: ['Other Diagnostics'] },
];

export const OTHER_SPECIMEN = 'other';
export const MAX_OTHER_SPECIMEN_LENGTH = 200;

export const TEST_SPECIMENS: CatalogEntry[] = [
  { id: 'serum', label: 'Serum', aliases: ['Blood Serum'] },
  { id: 'plasma', label: 'Plasma' },
  { id: 'whole_blood', label: 'Whole Blood', aliases: ['Blood', 'EDTA Whole Blood', 'Whole Blood EDTA', 'EDTA Blood', 'EDTA'] },
  { id: 'urine', label: 'Urine' },
  { id: 'stool', label: 'Stool', aliases: ['Faeces', 'Feces'] },
  { id: 'sputum', label: 'Sputum' },
  { id: 'swab', label: 'Swab' },
  { id: 'pus', label: 'Pus' },
  { id: 'semen', label: 'Semen' },
  { id: 'saliva', label: 'Saliva' },
  { id: 'tissue', label: 'Tissue' },
  { id: 'csf', label: 'Cerebrospinal Fluid (CSF)', aliases: ['CSF', 'Cerebrospinal Fluid'] },
  { id: 'bone_marrow', label: 'Bone Marrow' },
  { id: 'citrated_plasma', label: 'Citrated Plasma', aliases: ['Citrate Plasma', 'Sodium Citrate Plasma'] },
  { id: 'biopsy', label: 'Biopsy Specimen', aliases: ['Biopsy'] },
  { id: 'cells', label: 'Cells' },
  { id: 'smear', label: 'Smear' },
  { id: 'hair', label: 'Hair' },
  { id: 'buccal_swab', label: 'Buccal Swab' },
  { id: 'pleural_fluid', label: 'Pleural Fluid' },
  { id: 'ascitic_fluid', label: 'Ascitic Fluid' },
  { id: 'synovial_fluid', label: 'Synovial Fluid' },
  { id: 'other_body_fluids', label: 'Other Body Fluids', aliases: ['Body Fluid', 'Body Fluids'] },
  { id: OTHER_SPECIMEN, label: 'Other (Specify)' },
];

const ALL_SPECIMEN_IDS = TEST_SPECIMENS.map(s => s.id);

// The default specimens per category. 'other' (Other (Specify)) is added to every list by specimenIdsForCategory.
export const CATEGORY_SPECIMENS: Record<string, string[]> = {
  biochemistry: ['serum', 'plasma', 'whole_blood', 'urine', 'csf', 'other_body_fluids'],
  hematology: ['whole_blood', 'bone_marrow'],
  clinical_pathology: ['urine', 'stool', 'semen', 'other_body_fluids'],
  microbiology: ['whole_blood', 'urine', 'stool', 'sputum', 'swab', 'pus', 'tissue', 'csf', 'other_body_fluids'],
  serology: ['serum', 'plasma', 'whole_blood'],
  immunology: ['serum', 'plasma', 'whole_blood'],
  endocrinology: ['serum', 'plasma', 'urine', 'saliva'],
  coagulation: ['citrated_plasma', 'whole_blood'],
  histopathology: ['tissue', 'biopsy'],
  cytology: ['cells', 'smear', 'other_body_fluids'],
  molecular_diagnostics: ['whole_blood', 'plasma', 'swab', 'buccal_swab', 'saliva', 'tissue', 'sputum'],
  toxicology: ['whole_blood', 'urine', 'hair', 'serum', 'plasma'],
  clinical_genetics: ['whole_blood', 'tissue', 'buccal_swab'],
  transfusion_medicine: ['whole_blood', 'serum', 'plasma'],
  other: ALL_SPECIMEN_IDS,
};

// Lower case, without brackets, underscores or extra spaces: "Whole Blood (EDTA)" → "whole blood"
const normalize = (value: string) =>
  value.toLowerCase().replace(/\([^)]*\)/g, ' ').replace(/[_\-.]+/g, ' ').replace(/\s+/g, ' ').trim();

const findIn = (list: CatalogEntry[], value: unknown): CatalogEntry | undefined => {
  if (typeof value !== 'string' || !value.trim()) return undefined;
  const raw = value.trim().toLowerCase();
  const wanted = normalize(value);
  return list.find(entry => entry.id === raw)
    ?? list.find(entry => [entry.label, ...(entry.aliases ?? [])].some(name => name.toLowerCase() === raw))
    ?? list.find(entry => [entry.id, entry.label, ...(entry.aliases ?? [])].some(name => normalize(name) === wanted));
};

// Accepts an identifier, a label or an older spelling
export const findCategory = (value: unknown) => findIn(TEST_CATEGORIES, value);
export const findSpecimen = (value: unknown) => findIn(TEST_SPECIMENS, value);

// The specimens offered for a category. An unknown category (an older free-text one) offers every type.
export function specimenIdsForCategory(categoryId: string | null | undefined, exception = false): string[] {
  const defaults = categoryId && !exception ? CATEGORY_SPECIMENS[categoryId] : undefined;
  if (!defaults) return [...ALL_SPECIMEN_IDS];
  return defaults.includes(OTHER_SPECIMEN) ? [...defaults] : [...defaults, OTHER_SPECIMEN];
}

// Identifiers in the catalogue's order, each once
export const sortSpecimenIds = (ids: string[]) => ALL_SPECIMEN_IDS.filter(id => ids.includes(id));

// The readable text stored in sampleType: "Serum / Plasma", or the admin's words for "Other"
export function formatSampleType(ids: string[], otherText = '', labelFor: (id: string) => string = id => findSpecimen(id)?.label ?? id) {
  return sortSpecimenIds(ids)
    .map(id => (id === OTHER_SPECIMEN ? otherText.trim() : labelFor(id)))
    .filter(Boolean)
    .join(' / ');
}

// Reads the specimen types out of an older free-text sampleType such as "Serum / Plasma" or
// "Whole Blood (EDTA)". Text that does not match the list becomes "Other", keeping the words as typed.
export function deriveSpecimenTypes(sampleType: unknown): { specimenTypes: string[]; sampleTypeOther: string } {
  if (typeof sampleType !== 'string' || !sampleType.trim()) return { specimenTypes: [], sampleTypeOther: '' };
  const parts = sampleType.split(/\s*(?:\/|,|;|\||\+|&|\band\b|\bor\b)\s*/i).map(p => p.trim()).filter(Boolean);
  const found = parts.map(part => findSpecimen(part));
  if (found.length && found.every(entry => entry && entry.id !== OTHER_SPECIMEN)) {
    return { specimenTypes: sortSpecimenIds(found.map(entry => entry!.id)), sampleTypeOther: '' };
  }
  return { specimenTypes: [OTHER_SPECIMEN], sampleTypeOther: sampleType.trim() };
}

interface CatalogFieldsSource {
  category?: string;
  sampleType?: string;
  specimenTypes?: string[];
  sampleTypeOther?: string;
}

// The category identifier and specimen types of any test, old or new. Tests saved before specimen types
// existed get them read from sampleType; nothing is written back.
export function catalogFields(test: CatalogFieldsSource) {
  const stored = Array.isArray(test.specimenTypes) && test.specimenTypes.length > 0;
  const specimens = stored
    ? { specimenTypes: sortSpecimenIds(test.specimenTypes!), sampleTypeOther: test.sampleTypeOther ?? '' }
    : deriveSpecimenTypes(test.sampleType);
  return { categoryId: findCategory(test.category)?.id ?? null, ...specimens };
}

// Added to tests in API replies, so every client can filter and translate without its own copy of the rules
export const withCatalogFields = <T extends CatalogFieldsSource>(test: T) => ({ ...test, ...catalogFields(test) });

export type SpecimenProblemCode = 'SPECIMEN_REQUIRED' | 'SPECIMEN_UNKNOWN' | 'SPECIMEN_DUPLICATE' | 'OTHER_TEXT_REQUIRED' | 'OTHER_TEXT_TOO_LONG' | 'SPECIMEN_NOT_ALLOWED';
export interface SpecimenProblem { code: SpecimenProblemCode; message: string; specimens?: string[] }

// Why a set of specimens cannot be saved for a category, or null when it can.
// categoryId null means an older free-text category, which has no default list.
export function specimenProblem(input: { categoryId: string | null; specimenTypes: string[]; sampleTypeOther?: string; specimenException?: boolean }): SpecimenProblem | null {
  const ids = input.specimenTypes;
  if (!ids.length) return { code: 'SPECIMEN_REQUIRED', message: 'Choose at least one sample specimen type.' };
  const unknown = ids.filter(id => !ALL_SPECIMEN_IDS.includes(id));
  if (unknown.length) return { code: 'SPECIMEN_UNKNOWN', message: `Unknown sample specimen type: ${unknown.join(', ')}.`, specimens: unknown };
  if (new Set(ids).size !== ids.length) return { code: 'SPECIMEN_DUPLICATE', message: 'Each sample specimen type can be chosen only once.' };
  const other = (input.sampleTypeOther ?? '').trim();
  if (ids.includes(OTHER_SPECIMEN) && !other) return { code: 'OTHER_TEXT_REQUIRED', message: 'Describe the "Other" sample specimen type.' };
  if (other.length > MAX_OTHER_SPECIMEN_LENGTH) return { code: 'OTHER_TEXT_TOO_LONG', message: `The "Other" specimen description can be at most ${MAX_OTHER_SPECIMEN_LENGTH} characters.` };
  const allowed = specimenIdsForCategory(input.categoryId, input.specimenException);
  const outside = ids.filter(id => !allowed.includes(id));
  if (outside.length) {
    const category = TEST_CATEGORIES.find(c => c.id === input.categoryId)?.label ?? input.categoryId;
    const names = outside.map(id => findSpecimen(id)?.label ?? id).join(', ');
    return {
      code: 'SPECIMEN_NOT_ALLOWED',
      message: `${names} is not a default specimen for ${category}. Choose another specimen type, or mark this test as an exception.`,
      specimens: outside,
    };
  }
  return null;
}

// What GET /api/admin/tests sends to the Android app as `catalogOptions`
export const catalogOptions = () => ({
  categories: TEST_CATEGORIES.map(({ id, label }) => ({ id, label })),
  specimens: TEST_SPECIMENS.map(({ id, label }) => ({ id, label })),
  categorySpecimens: Object.fromEntries(TEST_CATEGORIES.map(c => [c.id, specimenIdsForCategory(c.id)])),
  otherSpecimenId: OTHER_SPECIMEN,
  maxOtherLength: MAX_OTHER_SPECIMEN_LENGTH,
});

// ----- Display, search and filters (website; the app has the same rules in src/catalog/catalogText.js) -----

type Translate = (key: string) => string;
interface DisplayTest extends CatalogFieldsSource { categoryId?: string | null; testName?: string }

// The category in the reader's language. A category typed before this list existed is shown as typed.
export function categoryText(test: DisplayTest, t: Translate) {
  const entry = findCategory(test.categoryId ?? test.category);
  return entry && entry.label === test.category?.trim() ? t(`catalog.categories.${entry.id}`) : (test.category ?? '');
}

// The specimens in the reader's language. When the stored text is not exactly what the list would write
// (e.g. "Whole Blood (EDTA)"), the admin's own words are shown unchanged.
export function specimenText(test: DisplayTest, t: Translate) {
  const { specimenTypes, sampleTypeOther } = catalogFields(test);
  if (!specimenTypes.length || formatSampleType(specimenTypes, sampleTypeOther) !== (test.sampleType ?? '').trim()) return test.sampleType ?? '';
  return formatSampleType(specimenTypes, sampleTypeOther, id => t(`catalog.specimens.${id}`));
}

// Filter key: the category identifier, or the free text of an older category
export const categoryKey = (test: DisplayTest) => findCategory(test.categoryId ?? test.category)?.id ?? (test.category ?? '').trim();

// Search matches the name, category or specimen, in English and in the reader's language
export function matchesCatalogSearch(test: DisplayTest, query: string, t: Translate) {
  const needle = query.trim().toLowerCase();
  if (!needle) return true;
  return [test.testName, test.category, test.sampleType, categoryText(test, t), specimenText(test, t)]
    .some(text => (text ?? '').toLowerCase().includes(needle));
}

export function hasSpecimen(test: DisplayTest, specimenId: string) {
  return catalogFields(test).specimenTypes.includes(specimenId);
}
