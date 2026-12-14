import React, { useState, useEffect } from 'react';
import { BloodTest } from '../types';
import { AlertCircle, X, Shield, Save, Search } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import {
  TEST_CATEGORIES, OTHER_SPECIMEN, MAX_OTHER_SPECIMEN_LENGTH, catalogFields, findCategory, findSpecimen,
  formatSampleType, specimenIdsForCategory, specimenProblem, sortSpecimenIds,
} from '../lib/testCatalog';

// The select's value for a category typed before the category list existed
const LEGACY_CATEGORY = '__current__';

interface AdminTestFormProps {
  test?: BloodTest;
  onCancel: () => void;
  onSave: (testData: Omit<BloodTest, 'id' | 'createdAt'>) => void;
}

export default function AdminTestForm({ test, onCancel, onSave }: AdminTestFormProps) {
  const { t } = useTranslation();
  const [testName, setTestName] = useState('');
  const [category, setCategory] = useState('biochemistry'); // a category id, or LEGACY_CATEGORY
  const [description, setDescription] = useState('');
  const [preparationInstructions, setPreparationInstructions] = useState('');
  const [basePrice, setBasePrice] = useState(0);
  const [sellingPrice, setSellingPrice] = useState(0);
  const [specimenTypes, setSpecimenTypes] = useState<string[]>(['serum']);
  const [sampleTypeOther, setSampleTypeOther] = useState('');
  const [specimenException, setSpecimenException] = useState(false);
  // When editing, the stored category and specimen text are sent back unchanged unless the admin changes them
  const [categoryChanged, setCategoryChanged] = useState(false);
  const [specimensTouched, setSpecimensTouched] = useState(false);
  const [specimenSearch, setSpecimenSearch] = useState('');
  const [clearedNotice, setClearedNotice] = useState('');
  const [specimenError, setSpecimenError] = useState('');
  const [reportTime, setReportTime] = useState('24 Hours');
  const [isActive, setIsActive] = useState(true);

  const categoryId = category === LEGACY_CATEGORY ? null : category;
  const categoryName = (id: string | null) => (id ? t(`catalog.categories.${id}`) : test?.category ?? '');
  const specimenName = (id: string) => t(`catalog.specimens.${id}`);
  const offered = specimenIdsForCategory(categoryId, specimenException);
  const needle = specimenSearch.trim().toLowerCase();
  const visibleSpecimens = offered.filter(id => !needle || specimenName(id).toLowerCase().includes(needle) || (findSpecimen(id)?.label ?? '').toLowerCase().includes(needle));
  const legacySampleText = test && !specimensTouched && formatSampleType(catalogFields(test).specimenTypes, catalogFields(test).sampleTypeOther) !== test.sampleType.trim() ? test.sampleType : '';

  // Keeps only the specimens the new category (or exception setting) offers, and says which were removed
  const keepOffered = (nextCategoryId: string | null, exception: boolean) => {
    const allowed = specimenIdsForCategory(nextCategoryId, exception);
    const removed = specimenTypes.filter(id => !allowed.includes(id));
    setClearedNotice(removed.length ? t('testForm.specimensCleared', { category: categoryName(nextCategoryId), specimens: removed.map(specimenName).join(', ') }) : '');
    if (removed.length) {
      setSpecimenTypes(specimenTypes.filter(id => allowed.includes(id)));
      setSpecimensTouched(true);
    }
  };

  const changeCategory = (value: string) => {
    setCategory(value);
    setCategoryChanged(true);
    setSpecimenError('');
    keepOffered(value === LEGACY_CATEGORY ? null : value, specimenException);
  };

  const changeException = (value: boolean) => {
    setSpecimenException(value);
    setSpecimenError('');
    if (!value) keepOffered(categoryId, false);
  };

  const toggleSpecimen = (id: string) => {
    setSpecimensTouched(true);
    setSpecimenError('');
    setClearedNotice('');
    setSpecimenTypes(current => sortSpecimenIds(current.includes(id) ? current.filter(x => x !== id) : [...current, id]));
  };

  useEffect(() => {
    if (test) {
      setTestName(test.testName);
      const known = findCategory(test.category);
      setCategory(known ? known.id : LEGACY_CATEGORY);
      setDescription(test.description);
      setPreparationInstructions(test.preparationInstructions || '');
      setBasePrice(test.basePrice || 0);
      setSellingPrice(test.sellingPrice || 0);
      const fields = catalogFields(test);
      setSpecimenTypes(fields.specimenTypes);
      setSampleTypeOther(fields.sampleTypeOther);
      setSpecimenException(!!test.specimenException);
      setCategoryChanged(false);
      setSpecimensTouched(false);
      setReportTime(test.reportTime || '24 Hours');
      setIsActive(test.isActive !== undefined ? test.isActive : true);
    }
  }, [test]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!testName.trim()) {
      alert(t('testForm.nameRequired'));
      return;
    }
    if (sellingPrice <= 0) {
      alert(t('testForm.priceRequired'));
      return;
    }
    if (!test || categoryChanged || specimensTouched || specimenException !== !!test.specimenException) {
      const problem = specimenProblem({ categoryId, specimenTypes, sampleTypeOther, specimenException });
      if (problem) {
        setSpecimenError(t(`testForm.specimenErrors.${problem.code}`, {
          max: MAX_OTHER_SPECIMEN_LENGTH,
          category: categoryName(categoryId),
          specimens: (problem.specimens ?? []).map(specimenName).join(', '),
        }));
        return;
      }
    }
    const sendSpecimens = !test || specimensTouched;
    onSave({
      testName,
      // An unchanged category is sent exactly as stored, so an older one such as "Haematology" is kept
      category: test && !categoryChanged ? test.category : findCategory(category)?.label ?? test?.category ?? '',
      description,
      preparationInstructions,
      basePrice,
      sellingPrice,
      // The server writes sampleType from the specimen types. Untouched, the stored text is sent back as it is.
      sampleType: sendSpecimens ? formatSampleType(specimenTypes, sampleTypeOther) : test!.sampleType,
      ...(sendSpecimens ? { specimenTypes, sampleTypeOther: specimenTypes.includes(OTHER_SPECIMEN) ? sampleTypeOther.trim() : '' } : {}),
      specimenException,
      reportTime,
      isActive
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 backdrop-blur-sm p-4">
      <div className="w-full max-w-lg bg-slate-900 border border-slate-800 rounded-2xl shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-200">
        <div className="bg-slate-950/60 px-6 py-4 border-b border-slate-850 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Shield className="h-5 w-5 text-emerald-400" />
            <h3 className="font-extrabold text-lg text-slate-100">
              {test ? t('testForm.editTitle') : t('testForm.newTitle')}
            </h3>
          </div>
          <button
            onClick={onCancel}
            aria-label={t('common.close')}
            className="p-1 px-1.5 rounded-lg text-slate-400 hover:bg-slate-850 hover:text-slate-200"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4 max-h-[75vh] overflow-y-auto">
          <div>
            <p className="text-[11px] text-slate-500 mb-3">{t('testForm.contentNote')}</p>
            <label className="block text-xs font-bold text-slate-400 uppercase tracking-wider mb-1.5">
              {t('testForm.name')}
            </label>
            <input
              type="text"
              required
              placeholder={t('testForm.namePlaceholder')}
              value={testName}
              onChange={(e) => setTestName(e.target.value)}
              className="w-full bg-slate-950 border border-slate-800 focus:border-emerald-500 rounded-xl px-4 py-2.5 text-sm text-slate-200 focus:outline-none focus:ring-1 focus:ring-emerald-500/20 placeholder:text-slate-600"
            />
          </div>

          <div>
            <label htmlFor="test-category" className="block text-xs font-bold text-slate-400 uppercase tracking-wider mb-1.5">
              {t('testForm.category')}
            </label>
            <select
              id="test-category"
              value={category}
              onChange={(e) => changeCategory(e.target.value)}
              className="w-full bg-slate-950 border border-slate-800 focus:border-emerald-500 rounded-xl px-3 py-2.5 text-sm text-slate-200 focus:outline-none"
            >
              {test && !findCategory(test.category) && (
                <option value={LEGACY_CATEGORY}>{t('testForm.legacyCategory', { category: test.category })}</option>
              )}
              {TEST_CATEGORIES.map(c => (
                <option key={c.id} value={c.id}>{categoryName(c.id)}</option>
              ))}
            </select>
          </div>

          <fieldset className="space-y-2">
            <legend className="block text-xs font-bold text-slate-400 uppercase tracking-wider mb-1.5">
              {t('testForm.sampleType')}
            </legend>
            <p className="text-[11px] text-slate-500">{t('testForm.specimenHelp')}</p>
            {legacySampleText && (
              <p className="text-[11px] text-amber-300/90">{t('testForm.legacySpecimen', { text: legacySampleText })}</p>
            )}
            {offered.length > 8 && (
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-500" />
                <input
                  type="search"
                  value={specimenSearch}
                  onChange={(e) => setSpecimenSearch(e.target.value)}
                  placeholder={t('testForm.specimenSearch')}
                  aria-label={t('testForm.specimenSearch')}
                  className="w-full bg-slate-950 border border-slate-800 focus:border-emerald-500 rounded-xl pl-8 pr-3 py-2 text-xs text-slate-200 focus:outline-none placeholder:text-slate-600"
                />
              </div>
            )}
            <div className="flex flex-wrap gap-2 max-h-44 overflow-y-auto p-0.5">
              {visibleSpecimens.map(id => {
                const selected = specimenTypes.includes(id);
                return (
                  <label
                    key={id}
                    className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs cursor-pointer select-none transition ${
                      selected ? 'bg-emerald-500/10 border-emerald-500/40 text-emerald-300' : 'bg-slate-950 border-slate-800 text-slate-300 hover:border-slate-700'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={selected}
                      onChange={() => toggleSpecimen(id)}
                      className="h-3.5 w-3.5 accent-emerald-500 cursor-pointer"
                    />
                    {specimenName(id)}
                  </label>
                );
              })}
              {visibleSpecimens.length === 0 && <p className="text-[11px] text-slate-500">{t('testForm.specimenNone')}</p>}
            </div>
            {/* Selected specimens hidden by the search are still listed, so nothing is chosen unseen */}
            {needle && specimenTypes.some(id => !visibleSpecimens.includes(id)) && (
              <p className="text-[11px] text-slate-400">{formatSampleType(specimenTypes, sampleTypeOther, specimenName)}</p>
            )}
            {specimenTypes.includes(OTHER_SPECIMEN) && (
              <div>
                <label htmlFor="test-specimen-other" className="block text-[11px] font-bold text-slate-400 mb-1">{t('testForm.otherSpecimen')}</label>
                <input
                  id="test-specimen-other"
                  type="text"
                  maxLength={MAX_OTHER_SPECIMEN_LENGTH}
                  value={sampleTypeOther}
                  onChange={(e) => { setSampleTypeOther(e.target.value); setSpecimensTouched(true); setSpecimenError(''); }}
                  placeholder={t('testForm.otherSpecimenPlaceholder')}
                  className="w-full bg-slate-950 border border-slate-800 focus:border-emerald-500 rounded-xl px-4 py-2 text-sm text-slate-200 focus:outline-none placeholder:text-slate-600"
                />
              </div>
            )}
            <label className="flex items-start gap-2 text-[11px] text-slate-400 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={specimenException}
                onChange={(e) => changeException(e.target.checked)}
                className="mt-0.5 h-3.5 w-3.5 accent-emerald-500 cursor-pointer"
              />
              {t('testForm.exception')}
            </label>
            {clearedNotice && <p className="text-[11px] text-amber-300" role="status">{clearedNotice}</p>}
            {specimenError && (
              <p className="flex items-center gap-1.5 text-xs text-rose-400" role="alert">
                <AlertCircle className="h-3.5 w-3.5 shrink-0" /> {specimenError}
              </p>
            )}
          </fieldset>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-400 uppercase tracking-wider mb-1.5">
                {t('testForm.baseCost')}
              </label>
              <input
                type="number"
                required
                min="0"
                value={basePrice}
                onChange={(e) => setBasePrice(Number(e.target.value))}
                className="w-full bg-slate-950 border border-slate-800 focus:border-emerald-500 rounded-xl px-4 py-2.5 text-sm text-slate-200 focus:outline-none font-mono"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-400 uppercase tracking-wider mb-1.5">
                {t('testForm.sellingCost')}
              </label>
              <input
                type="number"
                required
                min="1"
                value={sellingPrice}
                onChange={(e) => setSellingPrice(Number(e.target.value))}
                className="w-full bg-slate-950 border border-slate-800 focus:border-emerald-500 rounded-xl px-4 py-2.5 text-sm text-slate-200 focus:outline-none font-mono"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-400 uppercase tracking-wider mb-1.5">
              {t('testForm.reportTime')}
            </label>
            <input
              type="text"
              required
              placeholder={t('testForm.reportTimePlaceholder')}
              value={reportTime}
              onChange={(e) => setReportTime(e.target.value)}
              className="w-full bg-slate-950 border border-slate-800 focus:border-emerald-500 rounded-xl px-4 py-2.5 text-sm text-slate-200 focus:outline-none focus:ring-1 focus:ring-emerald-500/20"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-400 uppercase tracking-wider mb-1.5">
              {t('testForm.description')}
            </label>
            <textarea
              required
              rows={3}
              placeholder={t('testForm.descriptionPlaceholder')}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full bg-slate-950 border border-slate-800 focus:border-emerald-500 rounded-xl px-4 py-2 text-sm text-slate-200 focus:outline-none focus:ring-1 focus:ring-emerald-500/20 placeholder:text-slate-600"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-400 uppercase tracking-wider mb-1.5">
              {t('testForm.prep')}
            </label>
            <input
              type="text"
              placeholder={t('testForm.prepPlaceholder')}
              value={preparationInstructions}
              onChange={(e) => setPreparationInstructions(e.target.value)}
              className="w-full bg-slate-950 border border-slate-800 focus:border-emerald-500 rounded-xl px-4 py-2.5 text-sm text-slate-200 focus:outline-none focus:ring-1 focus:ring-emerald-500/20 placeholder:text-slate-600"
            />
          </div>

          <div className="flex items-center gap-3 pt-2">
            <input
              type="checkbox"
              id="isActive"
              checked={isActive}
              onChange={(e) => setIsActive(e.target.checked)}
              className="h-4 w-4 bg-slate-950 border border-slate-850 text-emerald-500 rounded focus:ring-0 focus:ring-offset-0 cursor-pointer"
            />
            <label htmlFor="isActive" className="text-xs font-bold text-slate-350 select-none cursor-pointer">
              {t('testForm.active')}
            </label>
          </div>

          <div className="flex items-center gap-2.5 justify-end pt-4 border-t border-slate-850 mt-6 bg-slate-900 sticky bottom-0">
            <button
              type="button"
              onClick={onCancel}
              className="px-4 py-2 text-xs text-slate-400 bg-slate-950 hover:bg-slate-850 hover:text-slate-200 border border-slate-850 rounded-xl transition-all"
            >
              {t('common.cancel')}
            </button>
            <button
              type="submit"
              className="px-4 py-2 text-xs text-slate-950 bg-emerald-500 hover:bg-emerald-400 font-bold rounded-xl flex items-center gap-1.5 shadow-md shadow-emerald-500/10 active:scale-95 transition-all"
            >
              <Save className="h-3.5 w-3.5" /> {t('testForm.save')}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
