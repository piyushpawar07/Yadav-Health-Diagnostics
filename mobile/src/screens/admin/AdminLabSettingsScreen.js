import { useState } from 'react';
import { useAdminData, useAdminWrite } from '../../api/admin';
import { endpoints } from '../../api/endpoints';
import { AppText } from '../../components/ui/AppText';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { TextField } from '../../components/ui/TextField';
import { nowInIndia, isValidDate } from '../../booking/schedule';
import { translate, useTranslation } from '../../i18n';
import { AdminPage, confirm, useAction } from './AdminUI';

const times = ['08:00 AM - 09:00 AM', '09:00 AM - 11:00 AM', '11:00 AM - 01:00 PM', '01:00 PM - 03:00 PM', '04:00 PM - 06:00 PM', '06:00 PM - 08:00 PM'];
export function AdminLabSettingsScreen() {
  const { t } = useTranslation();
  const query = useAdminData('labInfo'); const write = useAdminWrite(); const action = useAction();
  const [draft, setDraft] = useState(null); const [date, setDate] = useState(nowInIndia().date);
  const lab = query.data?.labInfo;
  const save = body => write('put', endpoints.admin.labInfo, body);
  return <AdminPage query={query} title={t('admin.lab.title')}>
    {action.feedback}
    {lab && <><Card><AppText variant="subheading">{lab.labName}</AppText><AppText>{lab.address}</AppText><AppText>{lab.phone} · {lab.email}</AppText><AppText>{lab.openingHours}</AppText><AppText>{lab.latitude}, {lab.longitude}</AppText><AppText>{lab.googleMapLink}</AppText><Button title={t('admin.lab.edit')} onPress={() => setDraft({ ...lab })} disabled={action.busy} /></Card>
    {draft && <Card>{['labName', 'address', 'phone', 'email', 'openingHours', 'googleMapLink', 'latitude', 'longitude'].map(k => <TextField key={k} label={t(`admin.lab.field.${k}`)} value={String(draft[k])} onChangeText={v => setDraft(d => ({ ...d, [k]: v }))} />)}
    <Button title={t('admin.lab.save')} loading={action.busy} onPress={() => action.run(async () => { const fields = ['labName', 'address', 'phone', 'email', 'openingHours', 'googleMapLink', 'latitude', 'longitude']; if (String(draft.latitude).trim() === '' || String(draft.longitude).trim() === '') throw new Error(translate('admin.lab.coordinatesRequired')); await save(Object.fromEntries(fields.map(k => [k, ['latitude', 'longitude'].includes(k) ? Number(draft[k]) : draft[k]]))); setDraft(null); })} /><Button title={t('admin.ui.cancelEditing')} variant="ghost" disabled={action.busy} onPress={() => setDraft(null)} /></Card>}
    <AppText variant="subheading">{t('admin.lab.slots')}</AppText>
    <TextField label={t('admin.lab.date')} value={date} onChangeText={setDate} />
    {date !== '' && !isValidDate(date) ? <AppText>{t('admin.lab.invalidDate')}</AppText> : times.map((time, i) => {
      const key = date ? `${date}_${time}` : time;
      const frozen = lab.frozenSlots.includes(time) || lab.frozenSlots.includes(key);
      const capacity = lab.slotCapacities[key] ?? lab.slotCapacities[time] ?? (i === 0 ? 1 : 3);
      return <Card key={key}><AppText variant="bodyStrong">{time}</AppText><AppText>{t('admin.lab.capacity', { state: frozen ? t('admin.lab.frozen') : t('admin.lab.open'), capacity })}</AppText>
        <Button title={frozen ? t('admin.lab.unfreeze') : t('admin.lab.freeze')} variant="secondary" disabled={action.busy || (date !== '' && lab.frozenSlots.includes(time))} onPress={() => confirm(t('admin.lab.changeSlot'), `${date || t('admin.lab.everyDay')} · ${time}`, () => action.run(() => save({ frozenSlots: frozen ? lab.frozenSlots.filter(k => k !== key) : [...lab.frozenSlots, key] })))} />
        {date !== '' && lab.frozenSlots.includes(time) && <AppText>{t('admin.lab.frozenEveryDay')}</AppText>}
        <Button title={t('admin.lab.decrease')} variant="secondary" disabled={action.busy || capacity <= 1} onPress={() => action.run(() => save({ slotCapacities: { ...lab.slotCapacities, [key]: capacity - 1 } }))} />
        <Button title={t('admin.lab.increase')} variant="secondary" disabled={action.busy || capacity >= 50} onPress={() => action.run(() => save({ slotCapacities: { ...lab.slotCapacities, [key]: capacity + 1 } }))} />
        {lab.slotCapacities[key] !== undefined && <Button title={t('admin.lab.restore')} variant="ghost" disabled={action.busy} onPress={() => action.run(() => { const capacities = { ...lab.slotCapacities }; delete capacities[key]; return save({ slotCapacities: capacities }); })} />}
      </Card>;
    })}</>}
  </AdminPage>;
}
