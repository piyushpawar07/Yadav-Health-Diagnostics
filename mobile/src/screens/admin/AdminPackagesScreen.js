import { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { Directory, File, Paths } from 'expo-file-system';
import { CalendarClock, Check, CircleAlert, ImageUp, Package, Pencil, Plus, Power, Square, Trash2, X } from 'lucide-react-native';
import { useState } from 'react';
import { Image, Pressable, StyleSheet, View } from 'react-native';
import { useAdminData, useAdminWrite } from '../../api/admin';
import { apiClient } from '../../api/client';
import { endpoints } from '../../api/endpoints';
import { AppText } from '../../components/ui/AppText';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { InlineAlert } from '../../components/ui/InlineAlert';
import { SearchField } from '../../components/ui/SearchField';
import { SegmentedControl } from '../../components/ui/SegmentedControl';
import { TextField } from '../../components/ui/TextField';
import { translate, useTranslation } from '../../i18n';
import {
  allocatePackageShares, getRegularTotal, validatePackageInput,
  PACKAGE_DESCRIPTION_MAX_LENGTH, PACKAGE_MAX_TESTS, PACKAGE_MIN_TESTS, PACKAGE_NAME_MAX_LENGTH,
} from '../../packages/packageRules';
import { colors, fontFamily, MIN_TOUCH_SIZE, radius, spacing } from '../../theme';
import { formatDateTime } from '../../utils/format';
import { AdminPage, confirm, money, useAction } from './AdminUI';
import { pickUpload } from './adminFiles';

// The website's admin "Health Packages" tab (frontend/src/components/AdminPackagesPanel.tsx) on the phone:
// list with status and warnings, switch on/off, delete, and a form with a test picker, live totals, the
// price split, dates, and a poster. Separate from the festival offer, which this screen never changes.
// Every rule is checked again by the server.

const STATUS_LOOK = {
  running: { color: colors.accent, background: colors.accentSoft, border: colors.accentBorder },
  scheduled: { color: colors.infoText, background: colors.infoSoft, border: colors.infoBorder },
  needs_attention: { color: colors.dangerText, background: colors.dangerSoft, border: colors.dangerBorder },
  off: { color: colors.textSecondary, background: colors.surfaceRaised, border: colors.border },
  expired: { color: colors.textSecondary, background: colors.surfaceRaised, border: colors.border },
};

const emptyForm = { name: '', description: '', testIds: [], price: '', startsAt: '', endsAt: '', isActive: true };

// Asks for a date, then a time (Android shows them as two dialogs)
function pickDateTime(currentIso, onPicked) {
  const start = currentIso ? new Date(currentIso) : new Date();
  DateTimePickerAndroid.open({
    value: start,
    mode: 'date',
    onValueChange: (_event, date) => {
      DateTimePickerAndroid.open({
        value: date,
        mode: 'time',
        onValueChange: (_e, time) => {
          const picked = new Date(date);
          picked.setHours(time.getHours(), time.getMinutes(), 0, 0);
          onPicked(picked.toISOString());
        },
      });
    },
  });
}

// The admin preview of a saved poster (works whatever the package's status), kept in the app's cache
async function loadPosterPreview(pkg) {
  const { data } = await apiClient.get(endpoints.admin.packagePoster(pkg.id), { responseType: 'arraybuffer' });
  const folder = new Directory(Paths.cache, 'package-posters');
  if (!folder.exists) folder.create({ intermediates: true });
  const file = new File(folder, `${pkg.id}-${encodeURIComponent(pkg.posterUpdatedAt)}.image`);
  file.create({ overwrite: true });
  await file.write(new Uint8Array(data));
  return file.uri;
}

function issueText(issue) {
  if (issue.code === 'TEST_MISSING') return translate('admin.packages.issueTestMissing');
  if (issue.code === 'TEST_INACTIVE') return translate('admin.packages.issueTestInactive', { name: issue.testName });
  return translate('admin.packages.issuePriceNotLower', { price: money(issue.packagePrice), total: money(issue.regularTotal) });
}

function PackageListCard({ pkg, busy, onEdit, onToggle, onDelete }) {
  const { t } = useTranslation();
  return (
    <Card testID={`admin-package-${pkg.id}`}>
      <View style={styles.headRow}>
        <AppText variant="subheading" style={styles.flex}>{pkg.name}</AppText>
        <Badge label={t(`admin.packages.status.${pkg.status}`)} {...STATUS_LOOK[pkg.status]} />
      </View>
      {pkg.description ? <AppText variant="small" color="textSecondary">{pkg.description}</AppText> : null}
      <View style={styles.priceRow}>
        <AppText style={styles.price} color="accent">{money(pkg.packagePrice)}</AppText>
        <AppText variant="small" color="textMuted" style={styles.strike}>{money(pkg.regularTotal)}</AppText>
        {pkg.savings > 0 ? <AppText variant="small" color="warningText">{t('admin.packages.saves', { amount: money(pkg.savings) })}</AppText> : null}
      </View>
      {pkg.tests.map(test => (
        <View key={test.id} style={styles.headRow}>
          {test.missing ? (
            <AppText variant="small" color="dangerText">{t('admin.packages.deletedTest')}</AppText>
          ) : (
            <>
              <AppText variant="small" color={test.isActive ? 'textStrong' : 'dangerText'} style={styles.flex}>
                {test.testName}{test.isActive ? '' : ` (${t('admin.packages.inactive')})`}
              </AppText>
              <AppText variant="small" color="textMuted">{money(test.sellingPrice)}</AppText>
            </>
          )}
        </View>
      ))}
      <AppText variant="small" color="textMuted">{t('admin.packages.period', { start: formatDateTime(pkg.startsAt), end: formatDateTime(pkg.endsAt) })}</AppText>
      {pkg.posterUpdatedAt ? <AppText variant="small" color="textMuted">{t('admin.packages.hasPoster')}</AppText> : null}
      {pkg.issues.length > 0 ? (
        <InlineAlert tone="error" title={t('admin.packages.hiddenBecause')} message={pkg.issues.map(issue => `• ${issueText(issue)}`).join('\n')} />
      ) : null}
      {pkg.festivalWarning ? (
        <InlineAlert tone="warning" message={t('admin.packages.festivalWarning', { offer: pkg.festivalWarning.offerName, total: money(pkg.festivalWarning.festivalTotal), price: money(pkg.packagePrice) })} />
      ) : null}
      <View style={styles.actions}>
        <Button title={t('admin.packages.edit')} icon={Pencil} variant="secondary" compact disabled={busy} onPress={() => onEdit(pkg)} style={styles.flex} />
        <Button title={pkg.isActive ? t('admin.packages.switchOff') : t('admin.packages.switchOn')} icon={Power} variant="secondary" compact disabled={busy} onPress={() => onToggle(pkg)} style={styles.flex} />
      </View>
      <Button title={t('admin.packages.delete')} icon={Trash2} variant="danger" compact disabled={busy} onPress={() => onDelete(pkg)} />
    </Card>
  );
}

function TestRow({ test, selected, label, danger, onPress }) {
  const Icon = selected ? Check : Square;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="checkbox"
      accessibilityState={{ checked: selected }}
      accessibilityLabel={label}
      android_ripple={{ color: colors.ripple }}
      style={styles.testRow}
    >
      <Icon color={selected ? colors.accent : colors.textMuted} size={20} />
      <AppText variant="small" color={danger ? 'dangerText' : 'textStrong'} style={styles.flex}>{label}</AppText>
      {test ? <AppText variant="small" color="textMuted">{money(test.sellingPrice)}</AppText> : null}
    </Pressable>
  );
}

export function AdminPackagesScreen() {
  const { t } = useTranslation();
  const query = useAdminData('packages');
  const testsQuery = useAdminData('tests'); // every test, inactive ones included, with base prices
  const write = useAdminWrite();
  const action = useAction();

  // null: list only; 'new': creating; otherwise the ID of the package being edited
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [filter, setFilter] = useState('');
  const [posterPreview, setPosterPreview] = useState(null);
  const [posterDraft, setPosterDraft] = useState(null); // new image waiting to be saved
  const [removePoster, setRemovePoster] = useState(false);

  const packages = query.data?.packages ?? [];
  const tests = testsQuery.data?.tests ?? [];
  const set = (field, value) => setForm(current => ({ ...current, [field]: value }));

  const openForm = pkg => {
    setEditing(pkg ? pkg.id : 'new');
    setForm(pkg
      ? { name: pkg.name, description: pkg.description, testIds: [...pkg.testIds], price: String(pkg.packagePrice), startsAt: pkg.startsAt, endsAt: pkg.endsAt, isActive: pkg.isActive }
      : emptyForm);
    setFilter('');
    setPosterDraft(null);
    setRemovePoster(false);
    setPosterPreview(null);
    if (pkg?.posterUpdatedAt) loadPosterPreview(pkg).then(setPosterPreview).catch(() => setPosterPreview(null));
  };
  const closeForm = () => {
    setEditing(null);
    setPosterDraft(null);
    setPosterPreview(null);
  };
  const toggleTest = id => set('testIds', form.testIds.includes(id) ? form.testIds.filter(x => x !== id) : [...form.testIds, id]);

  // ---------- Live figures (preview only; the server recalculates on save and on booking) ----------
  const packagePrice = form.price.trim() === '' ? NaN : Number(form.price);
  const priceValid = Number.isInteger(packagePrice) && packagePrice >= 1;
  const selectedTests = form.testIds.map(id => tests.find(test => test.id === id)).filter(Boolean);
  const regularTotal = getRegularTotal(form.testIds, tests);
  const baseTotal = selectedTests.reduce((sum, test) => sum + (test.basePrice || 0), 0);
  const shares = priceValid && regularTotal > 0 && selectedTests.length === form.testIds.length
    ? allocatePackageShares(packagePrice, selectedTests.map(test => test.sellingPrice))
    : null;
  const text = filter.trim().toLowerCase();
  const pickerTests = tests.filter(test => form.testIds.includes(test.id) || (test.isActive && (!text || test.testName.toLowerCase().includes(text) || test.category?.toLowerCase().includes(text))));
  const deletedIds = form.testIds.filter(id => !tests.some(test => test.id === id));

  const save = () => action.run(async () => {
    const result = validatePackageInput({ ...form, packagePrice }, tests);
    if (!result.ok) throw new Error(translate(`errors.PACKAGE_${result.code}`, result.params ?? {}));
    let saved = editing === 'new'
      ? (await write('post', endpoints.admin.packages, result.pkg)).package
      : (await write('put', endpoints.admin.package(editing), result.pkg)).package;
    setEditing(saved.id); // so a failed poster upload is retried on this package, never a second new one
    if (posterDraft) saved = (await write('put', endpoints.admin.packagePoster(saved.id), { image: posterDraft })).package;
    else if (removePoster && saved.posterUpdatedAt) saved = (await write('delete', endpoints.admin.packagePoster(saved.id))).package;
    closeForm();
  }, t('admin.packages.saved', { name: form.name.trim() }));

  const toggle = pkg => action.run(
    () => write('put', endpoints.admin.package(pkg.id), { isActive: !pkg.isActive }),
    t(pkg.isActive ? 'admin.packages.switchedOff' : 'admin.packages.switchedOn', { name: pkg.name })
  );
  const remove = pkg => confirm(t('admin.packages.deleteTitle'), t('admin.packages.confirmDelete', { name: pkg.name }), () =>
    action.run(async () => {
      await write('delete', endpoints.admin.package(pkg.id));
      if (editing === pkg.id) closeForm();
    }, t('admin.packages.deleted', { name: pkg.name })));

  const choosePoster = () => action.run(async () => {
    const file = await pickUpload(true);
    if (!file) return false;
    setPosterDraft(file.data);
    setPosterPreview(file.data);
    setRemovePoster(false);
  }, t('admin.packages.posterChosen'));

  return (
    <AdminPage query={query} title={t('admin.packages.title')}>
      <AppText variant="small" color="textSecondary">{t('admin.packages.help')}</AppText>
      {action.feedback}

      {editing === null ? (
        <>
          <Button title={t('admin.packages.add')} icon={Plus} disabled={action.busy || !testsQuery.data} onPress={() => openForm(null)} />
          {testsQuery.isError ? <InlineAlert tone="error" message={testsQuery.error.message} /> : null}
          {packages.length === 0 ? <AppText color="textMuted">{t('admin.packages.empty')}</AppText> : null}
          {packages.map(pkg => <PackageListCard key={pkg.id} pkg={pkg} busy={action.busy} onEdit={openForm} onToggle={toggle} onDelete={remove} />)}
        </>
      ) : (
        <>
          <AppText variant="heading">{editing === 'new' ? t('admin.packages.newTitle') : t('admin.packages.editTitle')}</AppText>
          <Card>
            <TextField label={t('admin.packages.name')} value={form.name} onChangeText={value => set('name', value)} placeholder={t('admin.packages.namePlaceholder')} maxLength={PACKAGE_NAME_MAX_LENGTH} />
            <TextField label={t('admin.packages.price')} value={form.price} onChangeText={value => set('price', value.replace(/[^\d]/g, ''))} placeholder={t('admin.packages.pricePlaceholder')} keyboardType="number-pad" />
            <TextField label={t('admin.packages.description')} value={form.description} onChangeText={value => set('description', value)} placeholder={t('admin.packages.descriptionPlaceholder')} maxLength={PACKAGE_DESCRIPTION_MAX_LENGTH} multiline />
            {['startsAt', 'endsAt'].map(field => (
              <View key={field} style={styles.dateBlock}>
                <AppText variant="label" color="textSecondary">{t(field === 'startsAt' ? 'admin.packages.starts' : 'admin.packages.ends')}</AppText>
                <Button
                  title={form[field] ? formatDateTime(form[field]) : t('admin.packages.chooseDateTime')}
                  icon={CalendarClock}
                  variant="secondary"
                  compact
                  onPress={() => pickDateTime(form[field], value => set(field, value))}
                />
              </View>
            ))}
            <SegmentedControl
              accessibilityLabel={t('admin.packages.active')}
              value={form.isActive ? 'on' : 'off'}
              onChange={value => set('isActive', value === 'on')}
              options={[{ value: 'on', label: t('admin.packages.activeOn') }, { value: 'off', label: t('admin.packages.activeOff') }]}
            />
            <AppText variant="small" color="textMuted">{t('admin.packages.activeHelp')}</AppText>
          </Card>

          <Card>
            <AppText variant="subheading">{t('admin.packages.tests', { min: PACKAGE_MIN_TESTS, max: PACKAGE_MAX_TESTS })}</AppText>
            <SearchField value={filter} onChangeText={setFilter} placeholder={t('admin.packages.searchTests')} accessibilityLabel={t('admin.packages.searchTests')} />
            <View style={styles.picker}>
              {pickerTests.length === 0 && deletedIds.length === 0 ? <AppText variant="small" color="textMuted">{t('admin.packages.noTestsMatch')}</AppText> : null}
              {pickerTests.map(test => (
                <TestRow
                  key={test.id}
                  test={test}
                  selected={form.testIds.includes(test.id)}
                  danger={!test.isActive}
                  label={test.isActive ? test.testName : `${test.testName} (${t('admin.packages.inactiveRemove')})`}
                  onPress={() => toggleTest(test.id)}
                />
              ))}
              {deletedIds.map(id => <TestRow key={id} selected danger label={t('admin.packages.deletedTestRemove')} onPress={() => toggleTest(id)} />)}
            </View>
          </Card>

          <Card>
            <View style={styles.summaryRow}><AppText color="textSecondary">{t('admin.packages.selected')}</AppText><AppText variant="bodyStrong">{form.testIds.length}</AppText></View>
            <View style={styles.summaryRow}><AppText color="textSecondary">{t('admin.packages.regularTotal')}</AppText><AppText style={styles.mono}>{money(regularTotal)}</AppText></View>
            <View style={styles.summaryRow}><AppText color="textSecondary">{t('admin.packages.packagePrice')}</AppText><AppText style={styles.mono} color="accent">{priceValid ? money(packagePrice) : '-'}</AppText></View>
            <View style={styles.summaryRow}><AppText color="textSecondary">{t('admin.packages.patientSaves')}</AppText><AppText style={styles.mono} color="warningText">{priceValid && packagePrice < regularTotal ? money(regularTotal - packagePrice) : '-'}</AppText></View>
            {priceValid && regularTotal > 0 && packagePrice >= regularTotal ? <InlineAlert tone="error" message={t('errors.PACKAGE_PRICE_NOT_LOWER', { regularTotal })} /> : null}
            {priceValid && baseTotal > 0 && packagePrice < baseTotal ? <InlineAlert tone="warning" message={t('admin.packages.belowCost', { total: money(baseTotal) })} /> : null}
            {shares ? (
              <View style={styles.split}>
                <AppText variant="label" color="textSecondary">{t('admin.packages.splitTitle')}</AppText>
                {selectedTests.map((test, index) => (
                  <View key={test.id} style={styles.summaryRow}>
                    <AppText variant="small" color="textStrong" style={styles.flex}>{test.testName}</AppText>
                    <AppText variant="small" color="textMuted" style={styles.strike}>{money(test.sellingPrice)}</AppText>
                    <AppText variant="small" color="accent" style={styles.share}>{money(shares[index])}</AppText>
                  </View>
                ))}
                <AppText variant="small" color="textMuted">{t('admin.packages.shareHelp')}</AppText>
              </View>
            ) : null}
          </Card>

          <Card>
            <AppText variant="subheading">{t('admin.packages.poster')}</AppText>
            {posterPreview && !removePoster ? (
              <Image source={{ uri: posterPreview }} style={styles.poster} resizeMode="contain" accessibilityLabel={t('admin.packages.posterAlt')} />
            ) : (
              <AppText variant="small" color="textMuted">{t('admin.packages.noPoster')}</AppText>
            )}
            <Button title={posterPreview && !removePoster ? t('admin.packages.replacePoster') : t('admin.packages.choosePoster')} icon={ImageUp} variant="secondary" compact disabled={action.busy} onPress={choosePoster} />
            {posterPreview && !removePoster ? (
              <Button title={t('admin.packages.removePoster')} icon={Trash2} variant="danger" compact disabled={action.busy} onPress={() => { setRemovePoster(true); setPosterDraft(null); }} />
            ) : null}
            <AppText variant="small" color="textMuted">{t('admin.packages.posterHelp')}</AppText>
          </Card>

          <Button title={t('admin.packages.save')} icon={Package} loading={action.busy} onPress={save} />
          <Button title={t('admin.packages.cancel')} icon={X} variant="ghost" disabled={action.busy} onPress={closeForm} />
          <View style={styles.footerNote}>
            <CircleAlert color={colors.textMuted} size={14} />
            <AppText variant="small" color="textMuted" style={styles.flex}>{t('admin.packages.serverChecks')}</AppText>
          </View>
        </>
      )}
    </AdminPage>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  headRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  priceRow: { flexDirection: 'row', alignItems: 'baseline', flexWrap: 'wrap', gap: spacing.md },
  price: { fontFamily: fontFamily.monoBold, fontSize: 20 },
  strike: { textDecorationLine: 'line-through' },
  actions: { flexDirection: 'row', gap: spacing.sm },
  dateBlock: { gap: spacing.xs },
  picker: { borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, overflow: 'hidden' },
  testRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, minHeight: MIN_TOUCH_SIZE, paddingHorizontal: spacing.md, borderBottomWidth: 1, borderBottomColor: colors.border },
  summaryRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: spacing.md },
  mono: { fontFamily: fontFamily.mono, fontSize: 15 },
  split: { gap: spacing.xs, marginTop: spacing.sm },
  share: { minWidth: 64, textAlign: 'right' },
  poster: { width: '100%', height: 220, borderRadius: radius.md, backgroundColor: colors.inputBackground },
  footerNote: { flexDirection: 'row', gap: spacing.xs, alignItems: 'center' },
});
