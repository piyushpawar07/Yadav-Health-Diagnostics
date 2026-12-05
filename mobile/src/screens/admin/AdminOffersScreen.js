import { useState } from 'react';
import { Image } from 'react-native';
import { Directory, File, Paths } from 'expo-file-system';
import { useAdminData, useAdminWrite } from '../../api/admin';
import { apiClient } from '../../api/client';
import { endpoints } from '../../api/endpoints';
import { AppText } from '../../components/ui/AppText';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { TextField } from '../../components/ui/TextField';
import { AdminPage, confirm, useAction } from './AdminUI';
import { pickUpload } from './adminFiles';

const localDate = value => value ? new Date(new Date(value).getTime() + 330 * 60000).toISOString().slice(0, 16) : '';
export function AdminOffersScreen() {
  const query = useAdminData('offer'); const tests = useAdminData('tests'); const write = useAdminWrite(); const action = useAction();
  const [draft, setDraft] = useState(null); const [poster, setPoster] = useState(null);
  const offer = query.data?.offer;
  const startEdit = () => setDraft(offer ? { ...offer, generalDiscountPercent: String(offer.generalDiscountPercent), startsAt: localDate(offer.startsAt), endsAt: localDate(offer.endsAt) } : { name: '', generalDiscountPercent: '', startsAt: '', endsAt: '', testDiscounts: {} });
  return <AdminPage query={query} title="Festival offers">
    {action.feedback}
    {offer ? <Card><AppText variant="subheading">{offer.name}</AppText><AppText>{offer.generalDiscountPercent}% common discount</AppText><AppText>{localDate(offer.startsAt)} to {localDate(offer.endsAt)} IST</AppText><AppText>{new Date() < new Date(offer.startsAt) ? 'Scheduled' : new Date() >= new Date(offer.endsAt) ? 'Expired' : 'Active'}</AppText></Card> : <AppText>No festival offer saved.</AppText>}
    <Button title={offer ? 'Edit offer' : 'Create offer'} onPress={startEdit} disabled={action.busy} />
    {draft && <Card>
      <TextField label="Offer name" value={draft.name} onChangeText={name => setDraft(d => ({ ...d, name }))} />
      <TextField label="Common discount (%)" keyboardType="decimal-pad" value={draft.generalDiscountPercent} onChangeText={generalDiscountPercent => setDraft(d => ({ ...d, generalDiscountPercent }))} />
      {['startsAt', 'endsAt'].map(k => <TextField key={k} label={`${k === 'startsAt' ? 'Start' : 'End'} in IST (YYYY-MM-DDTHH:mm)`} value={draft[k]} autoCapitalize="none" onChangeText={v => setDraft(d => ({ ...d, [k]: v }))} />)}
      <AppText>Individual discounts override the common discount. Leave blank to use the common discount.</AppText>
      {tests.isPending && <AppText>Loading tests…</AppText>}{tests.isError && <AppText>{tests.error.message}</AppText>}
      {(tests.data?.tests ?? []).map(t => <TextField key={t.id} label={`${t.testName} (%)`} keyboardType="decimal-pad" value={String(draft.testDiscounts[t.id] ?? '')} onChangeText={v => setDraft(d => { const discounts = { ...d.testDiscounts }; if (v === '') delete discounts[t.id]; else discounts[t.id] = v; return { ...d, testDiscounts: discounts }; })} />)}
      <Button title="Save offer" loading={action.busy} disabled={!tests.data} onPress={() => action.run(async () => {
        const date = v => { if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(v)) throw new Error('Use YYYY-MM-DDTHH:mm for dates.'); return new Date(`${v}:00+05:30`).toISOString(); };
        if (draft.generalDiscountPercent.trim() === '') throw new Error('Enter the common discount.');
        const ids = new Set(tests.data.tests.map(t => t.id));
        await write('put', endpoints.admin.offer, { ...draft, startsAt: date(draft.startsAt), endsAt: date(draft.endsAt), generalDiscountPercent: Number(draft.generalDiscountPercent), testDiscounts: Object.fromEntries(Object.entries(draft.testDiscounts).filter(([id]) => ids.has(id)).map(([id, v]) => [id, Number(v)])) }); setDraft(null);
      })} /><Button title="Cancel editing" variant="ghost" disabled={action.busy} onPress={() => setDraft(null)} />
    </Card>}
    {offer && <>
      <Button title="Upload or replace poster" disabled={action.busy} onPress={() => action.run(async () => { const file = await pickUpload(true); if (!file) return false; await write('put', endpoints.admin.offerPoster, { image: file.data }); setPoster(file.data); }, 'Poster uploaded.')} />
      {offer.posterUpdatedAt && <><Button title="Preview saved poster" disabled={action.busy} variant="secondary" onPress={() => action.run(async () => {
        const { data } = await apiClient.get(endpoints.admin.offerPoster, { responseType: 'arraybuffer' });
        const folder = new Directory(Paths.cache, 'reports'); if (!folder.exists) folder.create({ intermediates: true });
        const file = new File(folder, `offer-${encodeURIComponent(offer.posterUpdatedAt)}.image`); file.create({ overwrite: true });
        await file.write(new Uint8Array(data)); setPoster(file.uri);
      }, 'Poster loaded.')} />
      <Button title="Remove poster" variant="danger" disabled={action.busy} onPress={() => confirm('Remove poster?', 'The offer will remain active.', () => action.run(async () => { await write('delete', endpoints.admin.offerPoster); setPoster(null); }))} /></>}
      {poster && <Image source={{ uri: poster }} style={{ width: '100%', height: 320 }} resizeMode="contain" accessibilityLabel="Festival poster" />}
      <Button title="Remove festival offer" variant="danger" disabled={action.busy} onPress={() => confirm('Remove offer?', 'This also removes its poster. Patients return to normal selling prices.', () => action.run(async () => { await write('delete', endpoints.admin.offer); setDraft(null); setPoster(null); }))} />
    </>}
  </AdminPage>;
}
