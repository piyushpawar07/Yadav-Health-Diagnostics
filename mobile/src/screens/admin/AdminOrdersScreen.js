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
import { openExternal } from '../../utils/openExternal';
import { AdminPage, Choices, Results, confirm, matches, money, useAction } from './AdminUI';
import { pickUpload } from './adminFiles';

export function AdminOrdersScreen({ navigation }) {
  const query = useAdminData('bookings'); const stats = useAdminData('analytics');
  const [search, setSearch] = useState(''); const [status, setStatus] = useState('All'); const [date, setDate] = useState('');
  const bookings = [...(query.data?.bookings ?? [])].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  return <AdminPage query={query} title="Bookings dashboard">
    {stats.data && <Card><AppText variant="subheading">{stats.data.bookings} bookings · {stats.data.patients} patients</AppText><AppText>{stats.data.pending} pending · {stats.data.completed} completed</AppText></Card>}
    {stats.isError && <AppText>{stats.error.message}</AppText>}
    <Button title="Manage slots & lab" variant="secondary" onPress={() => navigation.navigate('AdminLabSettings')} />
    <TextField label="Search patient, email, booking ID or test" value={search} onChangeText={setSearch} />
    <TextField label="Filter appointment date (YYYY-MM-DD)" value={date} onChangeText={setDate} />
    <Choices values={['All', ...BOOKING_STATUSES]} value={status} onChange={setStatus} />
    <Results items={bookings.filter(b => matches(search, b.patientName, b.patientEmail, b.id, b.tests.map(t => t.testName).join(' ')) && (status === 'All' || b.status === status) && (!date || b.appointmentDate === date))}>{b => <Card key={b.id}>
      <AppText variant="subheading">{b.patientName}</AppText><AppText>{b.id} · {b.status.replaceAll('_', ' ')}</AppText><AppText>{b.appointmentDate} · {b.appointmentTime}</AppText><AppText>{b.visitType.replaceAll('_', ' ')} · {money(b.totalAmount)}</AppText>
      <Button title="Booking details & reports" variant="secondary" onPress={() => navigation.navigate('AdminBookingDetails', { bookingId: b.id })} />
    </Card>}</Results>
  </AdminPage>;
}

export function AdminBookingDetailsScreen({ route }) {
  const query = useAdminData('bookings'); const reports = useAdminData('reports', route.params.bookingId); const write = useAdminWrite(); const action = useAction(); const files = useReportActions();
  const [selectedFile, setSelectedFile] = useState(null);
  const booking = query.data?.bookings.find(b => b.id === route.params.bookingId);
  return <AdminPage query={query} title="Booking details & reports">
    {action.feedback}
    {booking ? <>
      <Card><AppText variant="subheading">{booking.patientName}</AppText><AppText>{booking.patientEmail}</AppText><AppText>{booking.id} · Patient: {booking.patientId}</AppText><AppText>{booking.appointmentDate} · {booking.appointmentTime}</AppText><AppText>{booking.visitType.replaceAll('_', ' ')} · {booking.status.replaceAll('_', ' ')}</AppText>
        {booking.tests.map(t => <AppText key={t.id}>{t.testName}: {money(t.sellingPrice)} · Internal base: {t.basePrice === undefined ? 'Unavailable' : money(t.basePrice)}</AppText>)}
        <AppText>Total charged: {money(booking.totalAmount)} {booking.offerName ? `· ${booking.offerName}` : ''}</AppText>
        {booking.visitType === 'home_visit' && <><AppText>{booking.contactPhone}</AppText><AppText>{booking.visitAddress} · {booking.visitArea} · {booking.visitPincode}</AppText><AppText>{booking.visitLandmark || 'No landmark supplied'}</AppText>
        {booking.visitLocation && <Button title="Directions to patient" variant="secondary" onPress={() => openExternal(`https://www.google.com/maps/dir/?api=1&destination=${booking.visitLocation.latitude},${booking.visitLocation.longitude}`)} />}</>}
      </Card>
      <Card><AppText variant="subheading">Update status</AppText>
      {BOOKING_STATUSES.map(s => <Button key={s} title={s.replaceAll('_', ' ')} variant={s === booking.status ? 'primary' : 'secondary'} disabled={action.busy || s === booking.status} onPress={() => confirm('Change booking status?', `${booking.patientName}: ${s.replaceAll('_', ' ')}`, () => action.run(() => write('put', endpoints.admin.bookingStatus(booking.id), { status: s })))} />)}
      </Card>
      <Button title="Choose report file" loading={action.busy} onPress={() => action.run(async () => {
        const file = await pickUpload(); if (!file) return false;
        setSelectedFile(file);
      }, 'File selected. Review the patient and filename before publishing.')} />
      {selectedFile && <Card>
        <AppText variant="bodyStrong">Publish to {booking.patientName} · {booking.id}</AppText>
        <TextField label="Report filename" value={selectedFile.name} onChangeText={name => setSelectedFile(f => ({ ...f, name }))} />
        <Button title="Publish report to patient" loading={action.busy} onPress={() => action.run(async () => {
          await write('post', endpoints.admin.uploadReport, { bookingId: booking.id, reportFileName: selectedFile.name, reportFileUrl: selectedFile.data });
          setSelectedFile(null);
        }, 'Report published to the patient.')} />
        <Button title="Discard selected file" variant="ghost" disabled={action.busy} onPress={() => setSelectedFile(null)} />
      </Card>}
      <AppText>PDF, JPEG, PNG or WebP, up to 7 MB. Publishing makes the report available immediately to this booking’s patient and marks the booking report uploaded.</AppText>
      {reports.isPending && <AppText>Loading reports…</AppText>}
      {reports.isError && <><AppText>{reports.error.message}</AppText><Button title="Retry reports" onPress={reports.refetch} /></>}
      {reports.data && <Results items={reports.data.reports.filter(r => r.bookingId === booking.id)}>{r => <Card key={r.id}>
        <ReportCard report={r} booking={booking} busyAction={files.busyActionFor(r.id)} onOpen={files.open} onSave={files.save} onShare={files.share} />
        <Button title="Remove report from patient access" variant="danger" disabled={action.busy} onPress={() => confirm('Remove this report?', 'This permanently removes the server copy. Copies already saved or shared cannot be recalled.', () => action.run(() => write('delete', endpoints.admin.report(r.id)), 'Report removed.'))} />
      </Card>}</Results>}
    </> : <AppText>Booking no longer exists.</AppText>}
  </AdminPage>;
}
