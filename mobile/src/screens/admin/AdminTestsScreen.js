import { useState } from 'react';
import { Switch, View } from 'react-native';
import { useAdminData, useAdminWrite } from '../../api/admin';
import { endpoints } from '../../api/endpoints';
import { categoryKey, categoryText, isListedSpecimenText, specimenText } from '../../catalog/catalogText';
import { sortSpecimens, specimenProblem, specimensFor } from '../../catalog/specimenRules';
import { AppText } from '../../components/ui/AppText';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { InlineAlert } from '../../components/ui/InlineAlert';
import { SelectSheet } from '../../components/ui/SelectSheet';
import { TextField } from '../../components/ui/TextField';
import { translate, useTranslation } from '../../i18n';
import { AdminPage, Choices, Results, confirm, matches, money, useAction } from './AdminUI';

const blank = { testName: '', category: '', description: '', preparationInstructions: '', basePrice: '', sellingPrice: '', sampleType: '', reportTime: '', isActive: true };
// Typed fields. Category and sample type use pickers when the server sends its lists (catalogOptions).
const TEXT_KEYS = ['testName', 'description', 'preparationInstructions', 'basePrice', 'sellingPrice', 'reportTime'];
// The picker value for a category typed before the category list existed (e.g. "Vitamins")
const CURRENT_CATEGORY = '__current__';

// Names come from the app's translations, falling back to the server's English label for anything newer
const categoryLabel = (options, id) => translate(`catalog.categories.${id}`, { defaultValue: options.categories.find(c => c.id === id)?.label ?? id });
const specimenLabel = (options, id) => translate(`catalog.specimens.${id}`, { defaultValue: options.specimens.find(s => s.id === id)?.label ?? id });

function startEdit(test, options) {
  const fresh = { categoryChoice: null, specimenTypes: [], sampleTypeOther: '', specimenException: false, categoryChanged: false, specimensTouched: false, notice: '', specimenError: '' };
  if (!test) return { ...blank, ...fresh };
  const listed = options?.categories.some(c => c.id === test.categoryId);
  return { ...test, ...fresh, original: test, categoryChoice: listed ? test.categoryId : CURRENT_CATEGORY, specimenTypes: test.specimenTypes ?? [], sampleTypeOther: test.sampleTypeOther ?? '', specimenException: Boolean(test.specimenException) };
}

// What is sent. When editing, the stored category and specimen text go back unchanged unless the admin
// changed them, so older entries such as "Haematology" or "Whole Blood (EDTA)" are kept exactly.
function requestBody(edit, options) {
  const body = Object.fromEntries([...TEXT_KEYS, 'isActive'].map(k => [k, edit[k]]));
  if (!options) return { ...body, category: edit.category, sampleType: edit.sampleType };
  const { original } = edit;
  body.category = original && !edit.categoryChanged ? original.category : options.categories.find(c => c.id === edit.categoryChoice)?.label;
  body.specimenException = edit.specimenException;
  if (!original || edit.specimensTouched) {
    body.specimenTypes = edit.specimenTypes;
    body.sampleTypeOther = edit.specimenTypes.includes(options.otherSpecimenId) ? edit.sampleTypeOther.trim() : '';
  } else {
    body.sampleType = original.sampleType;
  }
  return body;
}

// The form's problem in the reader's language, or '' when it can be sent (the server checks again)
function formProblem(edit, options) {
  if (!options) return '';
  if (!edit.categoryChoice) return translate('admin.tests.chooseCategory');
  const { original } = edit;
  if (original && !edit.categoryChanged && !edit.specimensTouched && edit.specimenException === Boolean(original.specimenException)) return '';
  const categoryId = edit.categoryChoice === CURRENT_CATEGORY ? null : edit.categoryChoice;
  const problem = specimenProblem(options, { categoryId, specimenTypes: edit.specimenTypes, sampleTypeOther: edit.sampleTypeOther, specimenException: edit.specimenException });
  if (!problem) return '';
  return translate(`admin.tests.specimenErrors.${problem.code}`, {
    max: options.maxOtherLength,
    category: categoryId ? categoryLabel(options, categoryId) : original?.category ?? '',
    specimens: (problem.specimens ?? []).map(id => specimenLabel(options, id)).join(', '),
  });
}

function CatalogFields({ edit, setEdit, options }) {
  const { t } = useTranslation();
  const categoryId = edit.categoryChoice === CURRENT_CATEGORY ? null : edit.categoryChoice;
  const nameOf = id => (id ? categoryLabel(options, id) : edit.original?.category ?? '');

  // Keeps only the specimens the category (or exception setting) offers, and says which were removed
  const keepOffered = (current, nextCategoryId, exception) => {
    const allowed = specimensFor(options, nextCategoryId, exception);
    const removed = current.specimenTypes.filter(id => !allowed.includes(id));
    if (!removed.length) return { notice: '' };
    return {
      specimenTypes: current.specimenTypes.filter(id => allowed.includes(id)),
      specimensTouched: true,
      notice: t('admin.tests.specimensCleared', { category: nameOf(nextCategoryId), specimens: removed.map(id => specimenLabel(options, id)).join(', ') }),
    };
  };

  const categoryOptions = [
    ...(edit.original && !options.categories.some(c => c.id === edit.original.categoryId)
      ? [{ value: CURRENT_CATEGORY, label: t('admin.tests.legacyCategory', { category: edit.original.category }) }]
      : []),
    ...options.categories.map(c => ({ value: c.id, label: categoryLabel(options, c.id) })),
  ];
  const specimenOptions = specimensFor(options, categoryId, edit.specimenException).map(id => ({ value: id, label: specimenLabel(options, id) }));
  const showLegacyText = edit.original && !edit.specimensTouched && !isListedSpecimenText(edit.original);

  return (
    <>
      <SelectSheet
        label={t('admin.tests.field.category')}
        placeholder={t('admin.tests.chooseCategory')}
        options={categoryOptions}
        selected={edit.categoryChoice}
        searchable
        onChange={value => setEdit(e => ({ ...e, categoryChoice: value, categoryChanged: true, specimenError: '', ...keepOffered(e, value === CURRENT_CATEGORY ? null : value, e.specimenException) }))}
      />
      <SelectSheet
        multiple
        label={t('admin.tests.field.sampleType')}
        title={t('admin.tests.chooseSpecimens')}
        placeholder={t('admin.tests.chooseSpecimens')}
        hint={t('admin.tests.specimenHelp')}
        options={specimenOptions}
        selected={edit.specimenTypes}
        onChange={values => setEdit(e => ({ ...e, specimenTypes: sortSpecimens(options, values), specimensTouched: true, notice: '', specimenError: '' }))}
      />
      {showLegacyText ? <AppText variant="small" color="warningText">{t('admin.tests.legacySpecimen', { text: edit.original.sampleType })}</AppText> : null}
      {edit.specimenTypes.includes(options.otherSpecimenId) ? (
        <TextField
          label={t('admin.tests.otherSpecimen')}
          value={edit.sampleTypeOther}
          maxLength={options.maxOtherLength}
          onChangeText={v => setEdit(e => ({ ...e, sampleTypeOther: v, specimensTouched: true, specimenError: '' }))}
        />
      ) : null}
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <Switch
          accessibilityLabel={t('admin.tests.exception')}
          value={edit.specimenException}
          onValueChange={v => setEdit(e => ({ ...e, specimenException: v, specimenError: '', ...(v ? { notice: '' } : keepOffered(e, categoryId, false)) }))}
        />
        <AppText variant="small" style={{ flex: 1 }}>{t('admin.tests.exception')}</AppText>
      </View>
      {edit.notice ? <InlineAlert tone="warning" message={edit.notice} /> : null}
    </>
  );
}

export function AdminTestsScreen() {
  const { t } = useTranslation();
  const query = useAdminData('tests'); const write = useAdminWrite(); const action = useAction();
  const [edit, setEdit] = useState(null); const [search, setSearch] = useState(''); const [category, setCategory] = useState('All');
  const tests = query.data?.tests ?? [];
  const options = query.data?.catalogOptions ?? null;
  const categoryNames = new Map(tests.map(test => [categoryKey(test), categoryText(test)]));
  const save = () => {
    const problem = formProblem(edit, options);
    if (problem) { setEdit(e => ({ ...e, specimenError: problem })); return; }
    action.run(async () => {
      await write(edit.id ? 'put' : 'post', edit.id ? endpoints.admin.test(edit.id) : endpoints.admin.tests, requestBody(edit, options));
      setEdit(null);
    });
  };
  return <AdminPage query={query} title={t('admin.tests.title')}>
    {action.feedback}
    <Button title={t('admin.tests.add')} onPress={() => setEdit(startEdit(null, options))} disabled={action.busy} />
    {edit && <Card>
      <AppText variant="subheading">{edit.id ? t('admin.tests.edit') : t('admin.tests.new')}</AppText>
      {!options && <InlineAlert tone="warning" message={t('admin.tests.optionsUnavailable')} />}
      <TextField label={t('admin.tests.field.testName')} value={String(edit.testName ?? '')} onChangeText={v => setEdit(e => ({ ...e, testName: v }))} />
      {options
        ? <CatalogFields edit={edit} setEdit={setEdit} options={options} />
        : ['category', 'sampleType'].map(k => <TextField key={k} label={t(`admin.tests.field.${k}`)} value={String(edit[k] ?? '')} onChangeText={v => setEdit(e => ({ ...e, [k]: v }))} />)}
      {TEXT_KEYS.filter(k => k !== 'testName').map(k => <TextField key={k} label={t(`admin.tests.field.${k}`)} value={String(edit[k] ?? '')} onChangeText={v => setEdit(e => ({ ...e, [k]: v }))} keyboardType={k.includes('Price') ? 'decimal-pad' : 'default'} multiline={k === 'description' || k === 'preparationInstructions'} />)}
      <AppText>{t('admin.tests.available')}</AppText><Switch value={edit.isActive} onValueChange={v => setEdit(e => ({ ...e, isActive: v }))} />
      {edit.specimenError ? <InlineAlert tone="error" message={edit.specimenError} /> : null}
      <Button title={t('admin.tests.save')} loading={action.busy} onPress={save} /><Button title={t('admin.tests.closeEditor')} variant="ghost" disabled={action.busy} onPress={() => setEdit(null)} />
    </Card>}
    <TextField label={t('admin.tests.search')} value={search} onChangeText={setSearch} />
    <Choices values={['All', ...categoryNames.keys()].filter(Boolean)} value={category} onChange={setCategory} labelFor={v => (v === 'All' ? t('admin.ui.all') : categoryNames.get(v))} />
    <Results items={tests.filter(test => matches(search, test.testName, test.category, categoryText(test), test.sampleType, specimenText(test)) && (category === 'All' || category === categoryKey(test)))}>{test => <Card key={test.id}>
      <AppText variant="subheading">{test.testName}</AppText><AppText>{categoryText(test)} · {test.isActive ? t('admin.tests.active') : t('admin.tests.inactive')}</AppText>
      <AppText>{t('admin.tests.prices', { base: money(test.basePrice), selling: money(test.sellingPrice) })}</AppText>
      <AppText color="accent">{t('admin.tests.patientPrice', { price: money(test.pricing?.finalPrice ?? test.sellingPrice), percent: test.pricing?.discountPercent ?? 0 })}</AppText>
      <AppText>{test.description}</AppText><AppText>{specimenText(test)} · {test.reportTime}</AppText>
      <Button title={t('admin.tests.editNamed', { name: test.testName })} variant="secondary" onPress={() => setEdit(startEdit(test, options))} disabled={action.busy} />
      <Button title={t('admin.tests.deleteNamed', { name: test.testName })} variant="danger" disabled={action.busy} onPress={() => confirm(translate('admin.tests.deleteTitle'), translate('admin.tests.deleteText'), () => action.run(() => write('delete', endpoints.admin.test(test.id))))} />
    </Card>}</Results>
  </AdminPage>;
}
