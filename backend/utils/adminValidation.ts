import { SLOT_TIMES, MAX_SLOT_CAPACITY } from '../../frontend/src/lib/slots';

export function testInput(input: any, partial = false) {
  const value: any = {};
  for (const key of ['testName', 'category', 'description', 'sampleType', 'reportTime', 'preparationInstructions']) {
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
