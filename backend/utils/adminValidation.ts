import { SLOT_TIMES, MAX_SLOT_CAPACITY } from '../../frontend/src/lib/slots';
import {
  TEST_CATEGORIES, TEST_SPECIMENS, OTHER_SPECIMEN, catalogFields, deriveSpecimenTypes, findCategory, findSpecimen,
  formatSampleType, sortSpecimenIds, specimenProblem,
} from '../../frontend/src/lib/testCatalog';
import { BloodTest } from '../../frontend/src/types';

// Checks an admin's test details. `current` is the stored test when editing, so only the fields sent change.
export function testInput(input: any, current?: BloodTest) {
  const partial = current !== undefined;
  const value: any = {};
  for (const key of ['testName', 'description', 'reportTime', 'preparationInstructions']) {
    if (partial && input[key] === undefined) continue;
    if (key === 'preparationInstructions' && !input[key]) { value[key] = 'No preparation required.'; continue; }
    if (typeof input[key] !== 'string' || !input[key].trim() || input[key].length > 4000) throw new Error(`Please provide a valid ${key}.`);
    value[key] = input[key].trim();
  }
  for (const key of ['basePrice', 'sellingPrice']) {
    if (partial && input[key] === undefined) continue;
    if (!['number', 'string'].includes(typeof input[key]) || String(input[key]).trim() === '' || !Number.isFinite(Number(input[key])) || Number(input[key]) < 0 || Number(input[key]) > 10000000) throw new Error(`${key} must be a finite price from 0 to 10000000.`);
    value[key] = Number(input[key]);
  }
  if (input.isActive !== undefined) {
    if (typeof input.isActive !== 'boolean') throw new Error('isActive must be true or false.');
    value.isActive = input.isActive;
  }

  // Category: an identifier, label or older spelling from the list. A free-text category saved before the
  // list existed (e.g. "Vitamins") is kept as long as the admin leaves it unchanged.
  if (!partial || input.category !== undefined) {
    if (typeof input.category !== 'string' || !input.category.trim() || input.category.length > 4000) throw new Error('Please provide a valid category.');
    const category = findCategory(input.category);
    if (current && input.category.trim() === current.category.trim()) value.category = current.category; // unchanged: kept exactly
    else if (category) value.category = category.label;
    else throw new Error(`Category must be one of: ${TEST_CATEGORIES.map(c => c.label).join(', ')}.`);
  }

  if (input.specimenException !== undefined) {
    if (typeof input.specimenException !== 'boolean') throw new Error('specimenException must be true or false.');
    value.specimenException = input.specimenException;
  }

  if (input.specimenTypes !== undefined) {
    // Current clients send specimen identifiers; sampleType is then written by the server
    if (!Array.isArray(input.specimenTypes) || input.specimenTypes.length > TEST_SPECIMENS.length || !input.specimenTypes.every((id: unknown) => typeof id === 'string')) {
      throw new Error('specimenTypes must be a list of sample specimen type identifiers.');
    }
    const ids = input.specimenTypes.map((id: string) => findSpecimen(id)?.id ?? id);
    if (input.sampleTypeOther !== undefined && typeof input.sampleTypeOther !== 'string') throw new Error('sampleTypeOther must be text.');
    const other = ids.includes(OTHER_SPECIMEN) ? String(input.sampleTypeOther ?? '').trim() : '';
    const problem = specimenProblem({ categoryId: null, specimenTypes: ids, sampleTypeOther: other });
    if (problem) throw new Error(problem.message);
    value.specimenTypes = sortSpecimenIds(ids);
    value.sampleTypeOther = other;
    value.sampleType = formatSampleType(value.specimenTypes, other);
  } else if (!partial || input.sampleType !== undefined) {
    // Older app versions send only free text. It is stored as typed, with the specimen types read from it.
    if (typeof input.sampleType !== 'string' || !input.sampleType.trim() || input.sampleType.length > 4000) throw new Error('Choose at least one sample specimen type.');
    const sampleType = input.sampleType.trim();
    if (!current || sampleType !== current.sampleType) {
      value.sampleType = sampleType;
      Object.assign(value, deriveSpecimenTypes(sampleType));
    }
  }

  // The category and specimens must suit each other. Checked only when one of them changes, so older tests
  // can still be switched on or off or repriced without being reclassified first.
  const after = { ...current, ...value } as BloodTest;
  const summary = (test: BloodTest) => JSON.stringify([test.category, catalogFields(test).specimenTypes, catalogFields(test).sampleTypeOther, !!test.specimenException]);
  if (!current || summary(after) !== summary(current)) {
    const fields = catalogFields(after);
    const problem = specimenProblem({ categoryId: fields.categoryId, specimenTypes: fields.specimenTypes, sampleTypeOther: fields.sampleTypeOther, specimenException: !!after.specimenException });
    if (problem) throw new Error(problem.message);
  }
  return value;
}

export function labInput(input: any) {
  const value: any = {};
  for (const key of ['labName', 'address', 'phone', 'email', 'openingHours', 'googleMapLink']) {
    if (input[key] === undefined) continue;
    if (typeof input[key] !== 'string' || input[key].length > 2000 || (key !== 'googleMapLink' && !input[key].trim())) throw new Error(`Please provide a valid ${key}.`);
    value[key] = input[key].trim();
  }
  if (value.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.email)) throw new Error('Invalid email address.');
  if (value.googleMapLink && !/^https?:\/\//i.test(value.googleMapLink)) throw new Error('Map link must use http or https.');
  for (const key of ['latitude', 'longitude']) {
    if (input[key] === undefined) continue;
    const limit = key === 'latitude' ? 90 : 180;
    if (typeof input[key] !== 'number' || !Number.isFinite(input[key]) || Math.abs(input[key]) > limit) throw new Error(`Invalid ${key}.`);
    value[key] = input[key];
  }
  const validSlotKey = (key: string) => SLOT_TIMES.includes(key) || SLOT_TIMES.some(time => {
    const date = key.slice(0, 10);
    return key === `${date}_${time}` && /^\d{4}-\d{2}-\d{2}$/.test(date) && !Number.isNaN(Date.parse(date)) && new Date(date).toISOString().slice(0, 10) === date;
  });
  if (input.frozenSlots !== undefined) {
    if (!Array.isArray(input.frozenSlots) || input.frozenSlots.length > 5000 || !input.frozenSlots.every((k: any) => typeof k === 'string' && validSlotKey(k))) throw new Error('Invalid frozen slots.');
    value.frozenSlots = [...new Set(input.frozenSlots)];
  }
  if (input.slotCapacities !== undefined) {
    const c = input.slotCapacities;
    if (!c || typeof c !== 'object' || Array.isArray(c) || Object.keys(c).length > 5000 || !Object.entries(c).every(([k, n]) => validSlotKey(k) && Number.isInteger(n) && Number(n) >= 1 && Number(n) <= MAX_SLOT_CAPACITY)) throw new Error(`Slots must be a whole number from 1 to ${MAX_SLOT_CAPACITY}, with valid slot keys.`);
    value.slotCapacities = c;
  }
  return value;
}
