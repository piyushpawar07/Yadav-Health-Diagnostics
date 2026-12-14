// The admin form's category → specimen rules, worked out from the lists the server sends
// (catalogOptions on GET /api/admin/tests). They only guide the form: the server checks every save.
// Same codes and order of checks as specimenProblem in frontend/src/lib/testCatalog.ts.

// The specimens offered for a category. An older free-text category (no id) or an exception offers all.
export function specimensFor(options, categoryId, exception = false) {
  const defaults = !exception && categoryId ? options.categorySpecimens[categoryId] : undefined;
  return defaults ?? options.specimens.map(s => s.id);
}

// Keeps the list's order and each id once
export const sortSpecimens = (options, ids) => options.specimens.map(s => s.id).filter(id => ids.includes(id));

// Why the chosen specimens cannot be saved, or null
export function specimenProblem(options, { categoryId, specimenTypes, sampleTypeOther = '', specimenException = false }) {
  const known = options.specimens.map(s => s.id);
  if (!specimenTypes.length) return { code: 'SPECIMEN_REQUIRED' };
  const unknown = specimenTypes.filter(id => !known.includes(id));
  if (unknown.length) return { code: 'SPECIMEN_UNKNOWN', specimens: unknown };
  if (new Set(specimenTypes).size !== specimenTypes.length) return { code: 'SPECIMEN_DUPLICATE' };
  const other = String(sampleTypeOther ?? '').trim();
  if (specimenTypes.includes(options.otherSpecimenId) && !other) return { code: 'OTHER_TEXT_REQUIRED' };
  if (other.length > options.maxOtherLength) return { code: 'OTHER_TEXT_TOO_LONG' };
  const allowed = specimensFor(options, categoryId, specimenException);
  const outside = specimenTypes.filter(id => !allowed.includes(id));
  return outside.length ? { code: 'SPECIMEN_NOT_ALLOWED', specimens: outside } : null;
}
