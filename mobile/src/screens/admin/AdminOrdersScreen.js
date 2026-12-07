import { useState } from 'react';
import { useAdminData, useAdminWrite } from '../../api/admin';
import { endpoints } from '../../api/endpoints';
import { BOOKING_STATUSES } from '../../api/schemas';
import { ReportCard } from '../../components/reports/ReportCard';
import { AppText } from '../../components/ui/AppText';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { TextField } from '../../components/ui/TextField';
import { useReportActions } from '../../reports/useReportActions';
import { translate, useTranslation } from '../../i18n';
import { openExternal } from '../../utils/openExternal';
import { AdminPage, Choices, Results, confirm, matches, money, useAction } from './AdminUI';
import { pickUpload } from './adminFiles';

const statusLabel = s => (s === 'All' ? translate('admin.ui.all') : translate(`status.${s}`));

export function AdminOrdersScreen({ navigation }) {
  const { t } = useTranslation();
  const query = useAdminData('bookings'); const stats = useAdminData('analytics');
  const [search, setSearch] = useState(''); const [status, setStatus] = useState('All'); const [date, setDate] = useState('');
  const bookings = [...(query.data?.bookings ?? [])].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  return <AdminPage query={query} title={t('admin.orders.title')}>
    {stats.data && <Card><AppText variant="subheading">{t('admin.ui.summary', { bookings: stats.data.bookings, patients: stats.data.patients })}</AppText><AppText>{t('admin.ui.progress', { pending: stats.data.pending, completed: stats.data.completed })}</AppText></Card>}
    {stats.isError && <AppText>{stats.error.message}</AppText>}
    <Button title={t('admin.orders.manageSlots')} variant="secondary" onPress={() => navigation.navigate('AdminLabSettings')} />
    <TextField label={t('admin.orders.search')} value={search} onChangeText={setSearch} />
    <TextField label={t('admin.orders.filterDate')} value={date} onChangeText={setDate} />
    <Choices values={['All', ...BOOKING_STATUSES]} value={status} onChange={setStatus} labelFor={statusLabel} />
    <Results items={bookings.filter(b => matches(search, b.patientName, b.patientEmail, b.id, b.tests.map(test => test.testName).join(' ')) && (status === 'All' || b.status === status) && (!date || b.appointmentDate === date))}>{b => <Card key={b.id}>
      <AppText variant="subheading">{b.patientName}</AppText><AppText>{b.id} · {t(`status.${b.status}`)}</AppText><AppText>{b.appointmentDate} · {b.appointmentTime}</AppText><AppText>{t(`visitType.${b.visitType}`)} · {money(b.totalAmount)}</AppText>{b.package && <AppText color="warningText">{t('admin.orders.packageLine', { name: b.package.name, regular: money(b.package.regularTotal) })}</AppText>}
      <Button title={t('admin.orders.details')} variant="secondary" onPress={() => navigation.navigate('AdminBookingDetails', { bookingId: b.id })} />
    </Card>}</Results>
  </AdminPage>;
}

export function AdminBookingDetailsScreen({ route }) {
  const { t } = useTranslation();
  const query = useAdminData('bookings'); const reports = useAdminData('reports', route.params.bookingId); const write = useAdminWrite(); const action = useAction(); const files = useReportActions();
  const [selectedFile, setSelectedFile] = useState(null);
  const booking = query.data?.bookings.find(b => b.id === route.params.bookingId);
  return <AdminPage query={query} title={t('admin.orders.details')}>
    {action.feedback}
    {booking ? <>
      <Card><AppText variant="subheading">{booking.patientName}</AppText><AppText>{booking.patientEmail}</AppText><AppText>{t('admin.orders.patient', { id: booking.id, patient: booking.patientId })}</AppText><AppText>{booking.appointmentDate} · {booking.appointmentTime}</AppText><AppText>{t(`visitType.${booking.visitType}`)} · {t(`status.${booking.status}`)}</AppText>
        {booking.package ? <>
          {/* Package booking: charged the package price; each test's share comes from the snapshot saved at booking */}
          <AppText variant="bodyStrong" color="warningText">{t('admin.orders.packageTitle', { name: booking.package.name })}</AppText>
          {booking.package.tests.map(pt => {
            const base = booking.tests.find(test => test.id === pt.id)?.basePrice;
            return <AppText key={pt.id}>{t('admin.orders.packageTestLine', { name: pt.testName, regular: money(pt.regularPrice), share: money(pt.packageShare), base: base === undefined ? t('admin.orders.unavailable') : money(base) })}</AppText>;
          })}
          <AppText variant="bodyStrong">{t('admin.orders.packageCharged', { amount: money(booking.totalAmount), regular: money(booking.package.regularTotal) })}</AppText>
        </> : <>
        {booking.tests.map(test => <AppText key={test.id}>{t('admin.orders.testLine', { name: test.testName, price: money(test.sellingPrice), base: test.basePrice === undefined ? t('admin.orders.unavailable') : money(test.basePrice) })}</AppText>)}
        <AppText>{t('admin.orders.totalCharged', { amount: money(booking.totalAmount) })} {booking.offerName ? `· ${booking.offerName}` : ''}</AppText>
        </>}
        {booking.visitType === 'home_visit' && <><AppText>{booking.contactPhone}</AppText><AppText>{booking.visitAddress} · {booking.visitArea} · {booking.visitPincode}</AppText><AppText>{booking.visitLandmark || t('admin.orders.noLandmark')}</AppText>
        {booking.visitLocation && <Button title={t('admin.orders.directions')} variant="secondary" onPress={() => openExternal(`https://www.google.com/maps/dir/?api=1&destination=${booking.visitLocation.latitude},${booking.visitLocation.longitude}`)} />}</>}
      </Card>
      <Card><AppText variant="subheading">{t('admin.orders.updateStatus')}</AppText>
      {BOOKING_STATUSES.map(s => <Button key={s} title={t(`status.${s}`)} variant={s === booking.status ? 'primary' : 'secondary'} disabled={action.busy || s === booking.status} onPress={() => confirm(t('admin.orders.changeStatus'), `${booking.patientName}: ${t(`status.${s}`)}`, () => action.run(() => write('put', endpoints.admin.bookingStatus(booking.id), { status: s })))} />)}
      </Card>
      <Button title={t('admin.orders.chooseReport')} loading={action.busy} onPress={() => action.run(async () => {
        const file = await pickUpload(); if (!file) return false;
        setSelectedFile(file);
      }, t('admin.orders.fileSelected'))} />
      {selectedFile && <Card>
        <AppText variant="bodyStrong">{t('admin.orders.publishTo', { patient: booking.patientName, id: booking.id })}</AppText>
        <TextField label={t('admin.orders.reportFilename')} value={selectedFile.name} onChangeText={name => setSelectedFile(f => ({ ...f, name }))} />
        <Button title={t('admin.orders.publish')} loading={action.busy} onPress={() => action.run(async () => {
          await write('post', endpoints.admin.uploadReport, { bookingId: booking.id, reportFileName: selectedFile.name, reportFileUrl: selectedFile.data });
          setSelectedFile(null);
        }, t('admin.orders.published'))} />
        <Button title={t('admin.orders.discardFile')} variant="ghost" disabled={action.busy} onPress={() => setSelectedFile(null)} />
      </Card>}
      <AppText>{t('admin.orders.uploadHelp')}</AppText>
      {reports.isPending && <AppText>{t('admin.orders.loadingReports')}</AppText>}
      {reports.isError && <><AppText>{reports.error.message}</AppText><Button title={t('admin.orders.retryReports')} onPress={reports.refetch} /></>}
      {reports.data && <Results items={reports.data.reports.filter(r => r.bookingId === booking.id)}>{r => <Card key={r.id}>
        <ReportCard report={r} booking={booking} busyAction={files.busyActionFor(r.id)} onOpen={files.open} onSave={files.save} onShare={files.share} />
        <Button title={t('admin.orders.removeReport')} variant="danger" disabled={action.busy} onPress={() => confirm(t('admin.orders.removeReportTitle'), t('admin.orders.removeReportText'), () => action.run(() => write('delete', endpoints.admin.report(r.id)), t('admin.orders.reportRemoved')))} />
      </Card>}</Results>}
    </> : <AppText>{t('admin.orders.notFound')}</AppText>}
  </AdminPage>;
}
