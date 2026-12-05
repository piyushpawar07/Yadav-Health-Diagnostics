import { useState } from 'react';
import { useAdminData } from '../../api/admin';
import { AppText } from '../../components/ui/AppText';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { TextField } from '../../components/ui/TextField';
import { useTranslation } from '../../i18n';
import { AdminPage, Results, matches } from './AdminUI';

export function AdminPatientsScreen({ navigation }) {
  const { t } = useTranslation();
  const query = useAdminData('patients'); const bookings = useAdminData('bookings'); const [search, setSearch] = useState(''); const [selected, setSelected] = useState(null);
  return <AdminPage query={query} title={t('admin.more.patients')}>
    <TextField label={t('admin.patients.search')} value={search} onChangeText={setSearch} />
    <Results items={(query.data?.patients ?? []).filter(p => matches(search, p.name, p.email, p.phone, p.id))}>{p => <Card key={p.id}>
      <AppText variant="subheading">{p.name}</AppText><AppText>{p.email} · {p.phone}</AppText><AppText>{p.address}</AppText><AppText>{t('admin.patients.registered', { id: p.id, date: p.createdAt?.slice(0, 10) || t('admin.patients.dateUnavailable') })}</AppText>
      <Button title={selected === p.id ? t('admin.patients.hideBookings') : t('admin.patients.viewBookings')} variant="secondary" onPress={() => setSelected(selected === p.id ? null : p.id)} />
      {selected === p.id && <>{bookings.isPending && <AppText>{t('admin.patients.loadingBookings')}</AppText>}{bookings.isError && <AppText>{bookings.error.message}</AppText>}{bookings.data && <Results items={bookings.data.bookings.filter(b => b.patientId === p.id)}>{b => <Button key={b.id} title={`${b.appointmentDate} · ${t(`status.${b.status}`)} · ${b.id}`} variant="ghost" onPress={() => navigation.navigate('AdminBookingDetails', { bookingId: b.id })} />}</Results>}</>}
    </Card>}</Results>
  </AdminPage>;
}
