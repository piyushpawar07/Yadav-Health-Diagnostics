import { useState } from 'react';
import { Switch } from 'react-native';
import { useAdminData, useAdminWrite } from '../../api/admin';
import { endpoints } from '../../api/endpoints';
import { AppText } from '../../components/ui/AppText';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { TextField } from '../../components/ui/TextField';
import { translate, useTranslation } from '../../i18n';
import { AdminPage, Choices, Results, confirm, matches, money, useAction } from './AdminUI';

const blank = { testName: '', category: '', description: '', preparationInstructions: '', basePrice: '', sellingPrice: '', sampleType: '', reportTime: '', isActive: true };
export function AdminTestsScreen() {
  const { t } = useTranslation();
  const query = useAdminData('tests'); const write = useAdminWrite(); const action = useAction();
  const [edit, setEdit] = useState(null); const [search, setSearch] = useState(''); const [category, setCategory] = useState('All');
  const tests = query.data?.tests ?? [];
  return <AdminPage query={query} title={t('admin.tests.title')}>
    {action.feedback}
    <Button title={t('admin.tests.add')} onPress={() => setEdit({ ...blank })} disabled={action.busy} />
    {edit && <Card>
      <AppText variant="subheading">{edit.id ? t('admin.tests.edit') : t('admin.tests.new')}</AppText>
      {Object.keys(blank).filter(k => k !== 'isActive').map(k => <TextField key={k} label={t(`admin.tests.field.${k}`)} value={String(edit[k] ?? '')} onChangeText={v => setEdit(e => ({ ...e, [k]: v }))} keyboardType={k.includes('Price') ? 'decimal-pad' : 'default'} multiline={k === 'description' || k === 'preparationInstructions'} />)}
      <AppText>{t('admin.tests.available')}</AppText><Switch value={edit.isActive} onValueChange={v => setEdit(e => ({ ...e, isActive: v }))} />
      <Button title={t('admin.tests.save')} loading={action.busy} onPress={() => action.run(async () => {
        await write(edit.id ? 'put' : 'post', edit.id ? endpoints.admin.test(edit.id) : endpoints.admin.tests, Object.fromEntries(Object.keys(blank).map(k => [k, edit[k]])));
        setEdit(null);
      })} /><Button title={t('admin.tests.closeEditor')} variant="ghost" disabled={action.busy} onPress={() => setEdit(null)} />
    </Card>}
    <TextField label={t('admin.tests.search')} value={search} onChangeText={setSearch} />
    <Choices values={['All', ...new Set(tests.map(test => test.category))]} value={category} onChange={setCategory} labelFor={v => (v === 'All' ? t('admin.ui.all') : v)} />
    <Results items={tests.filter(test => matches(search, test.testName, test.category) && (category === 'All' || category === test.category))}>{test => <Card key={test.id}>
      <AppText variant="subheading">{test.testName}</AppText><AppText>{test.category} · {test.isActive ? t('admin.tests.active') : t('admin.tests.inactive')}</AppText>
      <AppText>{t('admin.tests.prices', { base: money(test.basePrice), selling: money(test.sellingPrice) })}</AppText>
      <AppText color="accent">{t('admin.tests.patientPrice', { price: money(test.pricing?.finalPrice ?? test.sellingPrice), percent: test.pricing?.discountPercent ?? 0 })}</AppText>
      <AppText>{test.description}</AppText><AppText>{test.sampleType} · {test.reportTime}</AppText>
      <Button title={t('admin.tests.editNamed', { name: test.testName })} variant="secondary" onPress={() => setEdit({ ...test })} disabled={action.busy} />
      <Button title={t('admin.tests.deleteNamed', { name: test.testName })} variant="danger" disabled={action.busy} onPress={() => confirm(translate('admin.tests.deleteTitle'), translate('admin.tests.deleteText'), () => action.run(() => write('delete', endpoints.admin.test(test.id))))} />
    </Card>}</Results>
  </AdminPage>;
}
