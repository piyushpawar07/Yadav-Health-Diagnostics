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
import { translate, useTranslation } from '../../i18n';
import { AdminPage, confirm, useAction } from './AdminUI';
import { pickUpload } from './adminFiles';

const localDate = value => value ? new Date(new Date(value).getTime() + 330 * 60000).toISOString().slice(0, 16) : '';
const offerState = offer => (new Date() < new Date(offer.startsAt) ? 'scheduled' : new Date() >= new Date(offer.endsAt) ? 'expired' : 'active');
export function AdminOffersScreen({ navigation }) {
  const { t } = useTranslation();
  const query = useAdminData('offer'); const tests = useAdminData('tests'); const write = useAdminWrite(); const action = useAction();
  const [draft, setDraft] = useState(null); const [poster, setPoster] = useState(null);
  const offer = query.data?.offer;
  const startEdit = () => setDraft(offer ? { ...offer, generalDiscountPercent: String(offer.generalDiscountPercent), startsAt: localDate(offer.startsAt), endsAt: localDate(offer.endsAt) } : { name: '', generalDiscountPercent: '', startsAt: '', endsAt: '', testDiscounts: {} });
  return <AdminPage query={query} title={t('admin.offers.title')}>
    {/* Health packages are separate from the festival offer; they are managed on their own screen */}
    {navigation && <Button title={t('admin.packages.openFromOffers')} variant="secondary" onPress={() => navigation.navigate('AdminPackages')} />}
    {action.feedback}
    {offer ? <Card><AppText variant="subheading">{offer.name}</AppText><AppText>{t('admin.offers.commonDiscount', { percent: offer.generalDiscountPercent })}</AppText><AppText>{t('admin.offers.period', { start: localDate(offer.startsAt), end: localDate(offer.endsAt) })}</AppText><AppText>{t(`admin.offers.${offerState(offer)}`)}</AppText></Card> : <AppText>{t('admin.offers.none')}</AppText>}
    <Button title={offer ? t('admin.offers.edit') : t('admin.offers.create')} onPress={startEdit} disabled={action.busy} />
    {draft && <Card>
      <TextField label={t('admin.offers.name')} value={draft.name} onChangeText={name => setDraft(d => ({ ...d, name }))} />
      <TextField label={t('admin.offers.discountField')} keyboardType="decimal-pad" value={draft.generalDiscountPercent} onChangeText={generalDiscountPercent => setDraft(d => ({ ...d, generalDiscountPercent }))} />
      {['startsAt', 'endsAt'].map(k => <TextField key={k} label={k === 'startsAt' ? t('admin.offers.start') : t('admin.offers.end')} value={draft[k]} autoCapitalize="none" onChangeText={v => setDraft(d => ({ ...d, [k]: v }))} />)}
      <AppText>{t('admin.offers.individualHelp')}</AppText>
      {tests.isPending && <AppText>{t('admin.offers.loadingTests')}</AppText>}{tests.isError && <AppText>{tests.error.message}</AppText>}
      {(tests.data?.tests ?? []).map(test => <TextField key={test.id} label={`${test.testName} (%)`} keyboardType="decimal-pad" value={String(draft.testDiscounts[test.id] ?? '')} onChangeText={v => setDraft(d => { const discounts = { ...d.testDiscounts }; if (v === '') delete discounts[test.id]; else discounts[test.id] = v; return { ...d, testDiscounts: discounts }; })} />)}
      <Button title={t('admin.offers.save')} loading={action.busy} disabled={!tests.data} onPress={() => action.run(async () => {
        const date = v => { if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(v)) throw new Error(translate('admin.offers.dateFormat')); return new Date(`${v}:00+05:30`).toISOString(); };
        if (draft.generalDiscountPercent.trim() === '') throw new Error(translate('admin.offers.discountRequired'));
        const ids = new Set(tests.data.tests.map(test => test.id));
        await write('put', endpoints.admin.offer, { ...draft, startsAt: date(draft.startsAt), endsAt: date(draft.endsAt), generalDiscountPercent: Number(draft.generalDiscountPercent), testDiscounts: Object.fromEntries(Object.entries(draft.testDiscounts).filter(([id]) => ids.has(id)).map(([id, v]) => [id, Number(v)])) }); setDraft(null);
      })} /><Button title={t('admin.ui.cancelEditing')} variant="ghost" disabled={action.busy} onPress={() => setDraft(null)} />
    </Card>}
    {offer && <>
      <Button title={t('admin.offers.uploadPoster')} disabled={action.busy} onPress={() => action.run(async () => { const file = await pickUpload(true); if (!file) return false; await write('put', endpoints.admin.offerPoster, { image: file.data }); setPoster(file.data); }, t('admin.offers.posterUploaded'))} />
      {offer.posterUpdatedAt && <><Button title={t('admin.offers.previewPoster')} disabled={action.busy} variant="secondary" onPress={() => action.run(async () => {
        const { data } = await apiClient.get(endpoints.admin.offerPoster, { responseType: 'arraybuffer' });
        const folder = new Directory(Paths.cache, 'reports'); if (!folder.exists) folder.create({ intermediates: true });
        const file = new File(folder, `offer-${encodeURIComponent(offer.posterUpdatedAt)}.image`); file.create({ overwrite: true });
        await file.write(new Uint8Array(data)); setPoster(file.uri);
      }, t('admin.offers.posterLoaded'))} />
      <Button title={t('admin.offers.removePoster')} variant="danger" disabled={action.busy} onPress={() => confirm(t('admin.offers.removePosterTitle'), t('admin.offers.removePosterText'), () => action.run(async () => { await write('delete', endpoints.admin.offerPoster); setPoster(null); }))} /></>}
      {poster && <Image source={{ uri: poster }} style={{ width: '100%', height: 320 }} resizeMode="contain" accessibilityLabel={t('admin.offers.poster')} />}
      <Button title={t('admin.offers.remove')} variant="danger" disabled={action.busy} onPress={() => confirm(t('admin.offers.removeTitle'), t('admin.offers.removeText'), () => action.run(async () => { await write('delete', endpoints.admin.offer); setDraft(null); setPoster(null); }))} />
    </>}
  </AdminPage>;
}
