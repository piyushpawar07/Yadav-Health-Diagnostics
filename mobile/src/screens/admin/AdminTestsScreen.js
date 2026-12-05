import { useState } from 'react';
import { Switch } from 'react-native';
import { useAdminData, useAdminWrite } from '../../api/admin';
import { endpoints } from '../../api/endpoints';
import { AppText } from '../../components/ui/AppText';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { TextField } from '../../components/ui/TextField';
import { AdminPage, Choices, Results, confirm, matches, money, useAction } from './AdminUI';

const blank = { testName: '', category: '', description: '', preparationInstructions: '', basePrice: '', sellingPrice: '', sampleType: '', reportTime: '', isActive: true };
export function AdminTestsScreen() {
  const query = useAdminData('tests'); const write = useAdminWrite(); const action = useAction();
  const [edit, setEdit] = useState(null); const [search, setSearch] = useState(''); const [category, setCategory] = useState('All');
  const tests = query.data?.tests ?? [];
  return <AdminPage query={query} title="Test catalogue & pricing">
    {action.feedback}
    <Button title="Add test" onPress={() => setEdit({ ...blank })} disabled={action.busy} />
    {edit && <Card>
      <AppText variant="subheading">{edit.id ? 'Edit test' : 'New test'}</AppText>
      {Object.keys(blank).filter(k => k !== 'isActive').map(k => <TextField key={k} label={k.replace(/([A-Z])/g, ' $1')} value={String(edit[k] ?? '')} onChangeText={v => setEdit(e => ({ ...e, [k]: v }))} keyboardType={k.includes('Price') ? 'decimal-pad' : 'default'} multiline={k === 'description' || k === 'preparationInstructions'} />)}
      <AppText>Available to patients</AppText><Switch value={edit.isActive} onValueChange={v => setEdit(e => ({ ...e, isActive: v }))} />
      <Button title="Save test" loading={action.busy} onPress={() => action.run(async () => {
        await write(edit.id ? 'put' : 'post', edit.id ? endpoints.admin.test(edit.id) : endpoints.admin.tests, Object.fromEntries(Object.keys(blank).map(k => [k, edit[k]])));
        setEdit(null);
      })} /><Button title="Close editor" variant="ghost" disabled={action.busy} onPress={() => setEdit(null)} />
    </Card>}
    <TextField label="Search tests" value={search} onChangeText={setSearch} />
    <Choices values={['All', ...new Set(tests.map(t => t.category))]} value={category} onChange={setCategory} />
    <Results items={tests.filter(t => matches(search, t.testName, t.category) && (category === 'All' || category === t.category))}>{t => <Card key={t.id}>
      <AppText variant="subheading">{t.testName}</AppText><AppText>{t.category} · {t.isActive ? 'Active' : 'Inactive'}</AppText>
      <AppText>Internal base: {money(t.basePrice)} · Selling: {money(t.sellingPrice)}</AppText>
      <AppText color="accent">Current patient price: {money(t.pricing?.finalPrice ?? t.sellingPrice)} ({t.pricing?.discountPercent ?? 0}% off)</AppText>
      <AppText>{t.description}</AppText><AppText>{t.sampleType} · {t.reportTime}</AppText>
      <Button title={`Edit ${t.testName}`} variant="secondary" onPress={() => setEdit({ ...t })} disabled={action.busy} />
      <Button title={`Delete ${t.testName}`} variant="danger" disabled={action.busy} onPress={() => confirm('Delete test?', 'This removes the test from the catalogue. Existing booking records remain.', () => action.run(() => write('delete', endpoints.admin.test(t.id))))} />
    </Card>}</Results>
  </AdminPage>;
}
