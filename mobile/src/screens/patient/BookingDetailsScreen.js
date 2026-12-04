import { useIsFocused } from '@react-navigation/native';
import { CalendarDays, Clock, Download, ExternalLink, House, Building2, MapPin, Navigation, Phone, Share2 } from 'lucide-react-native';
import { useCallback } from 'react';
import { StyleSheet, View } from 'react-native';
import { useMyBookings } from '../../api/bookings';
import { useLabInfo } from '../../api/lab';
import { useMyReports } from '../../api/reports';
import { hasReportStage, STATUS_DETAILS, VISIT_TYPE_LABELS } from '../../booking/bookingStatus';
import { bookingSavings } from '../../cart/cartTotals';
import { StatusBadge } from '../../components/bookings/StatusBadge';
import { ErrorState } from '../../components/feedback/ErrorState';
import { LoadingState } from '../../components/feedback/LoadingState';
import { AppText } from '../../components/ui/AppText';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { InfoRow } from '../../components/ui/InfoRow';
import { PullToRefresh } from '../../components/ui/PullToRefresh';
import { Screen } from '../../components/ui/Screen';
import { usePullToRefresh } from '../../hooks/usePullToRefresh';
import { labDirectionsUrl } from '../../maps/mapUrls';
import { useReportActions } from '../../reports/useReportActions';
import { fontFamily, spacing } from '../../theme';
import { formatDate, formatDateTime, formatRupees } from '../../utils/format';
import { callPhone, openExternal } from '../../utils/openExternal';

function ReportSection({ booking, focused }) {
  const reports = useMyReports({ subscribed: focused, enabled: hasReportStage(booking.status) });
  const actions = useReportActions();
  if (!hasReportStage(booking.status)) return null;

  const report = reports.data?.find(item => item.bookingId === booking.id);
  const busyAction = report ? actions.busyActionFor(report.id) : null;
  return (
    <Card>
      <AppText variant="subheading">Lab report</AppText>
      {reports.isPending ? (
        <LoadingState message="Checking for your report…" fill={false} />
      ) : report ? (
        <>
          <AppText variant="small" color="textSecondary">
            {report.reportFileName || 'Lab report'} · uploaded {formatDateTime(report.uploadedAt)}
          </AppText>
          <Button title="Open report" icon={ExternalLink} loading={busyAction === 'open'} disabled={Boolean(busyAction)} onPress={() => actions.open(report)} />
          <View style={styles.row}>
            <Button title="Save" icon={Download} variant="secondary" compact loading={busyAction === 'save'} disabled={Boolean(busyAction)} onPress={() => actions.save(report)} style={styles.flex} />
            <Button title="Share" icon={Share2} variant="secondary" compact loading={busyAction === 'share'} disabled={Boolean(busyAction)} onPress={() => actions.share(report)} style={styles.flex} />
          </View>
        </>
      ) : (
        // The website's message for this case
        <AppText variant="body" color="textSecondary">
          Report is being processed. It will display shortly.
        </AppText>
      )}
    </Card>
  );
}

// One booking in full: status from the lab, tests and amounts as the server charged them, where the
// sample is collected, and the report once it is uploaded.
export function BookingDetailsScreen({ route, navigation }) {
  const { bookingId } = route.params;
  const isFocused = useIsFocused();
  const bookings = useMyBookings({ subscribed: isFocused });
  const labInfo = useLabInfo();
  const { refetch } = bookings;
  const refresh = useCallback(() => refetch(), [refetch]);
  const { refreshing, onRefresh } = usePullToRefresh(refresh);

  if (bookings.isPending) return <Screen><LoadingState message="Loading booking…" /></Screen>;
  if (bookings.isError && !bookings.data) {
    return (
      <Screen>
        <ErrorState title="Booking unavailable" error={bookings.error} onRetry={refetch} />
      </Screen>
    );
  }
  const booking = bookings.data.find(item => item.id === bookingId);
  if (!booking) {
    return (
      <Screen>
        <ErrorState title="Booking not found" message="This booking is not in your account." onRetry={() => navigation.goBack()} retryLabel="Go back" />
      </Screen>
    );
  }

  const status = STATUS_DETAILS[booking.status] ?? STATUS_DETAILS.pending;
  const savings = bookingSavings(booking);
  const lab = labInfo.data;
  const isHome = booking.visitType !== 'lab_visit';

  return (
    <Screen scroll refreshControl={<PullToRefresh refreshing={refreshing} onRefresh={onRefresh} />}>
      <Card>
        <StatusBadge status={booking.status} />
        <AppText variant="body" color="textStrong">
          {status.description}
        </AppText>
        <AppText variant="mono" color="textMuted" selectable>
          Booking ID: {booking.id}
        </AppText>
      </Card>

      <Card style={styles.rows}>
        <InfoRow icon={CalendarDays} label="Date" value={formatDate(booking.appointmentDate)} />
        <InfoRow icon={Clock} label="Time" value={booking.appointmentTime} />
        <InfoRow icon={isHome ? House : Building2} label="Visit" value={VISIT_TYPE_LABELS[booking.visitType]} />
      </Card>

      <Card>
        <AppText variant="subheading">Tests</AppText>
        {booking.tests.map(test => (
          <View key={test.id} style={styles.testRow}>
            <AppText variant="body" color="textStrong" style={styles.flex}>
              {test.testName}
            </AppText>
            <View style={styles.prices}>
              {test.originalPrice !== undefined && test.originalPrice > test.sellingPrice ? (
                <AppText variant="small" color="textMuted" style={styles.strike}>
                  {formatRupees(test.originalPrice)}
                </AppText>
              ) : null}
              <AppText style={styles.money} color="textStrong">
                {formatRupees(test.sellingPrice)}
              </AppText>
            </View>
          </View>
        ))}
        {savings > 0 ? (
          <View style={styles.testRow}>
            <AppText variant="body" color="warningText" style={styles.flex}>
              {booking.offerName ?? 'Offer'} savings
            </AppText>
            <AppText style={styles.money} color="warningText">
              -{formatRupees(savings)}
            </AppText>
          </View>
        ) : null}
        <View style={styles.testRow}>
          <AppText variant="bodyStrong" style={styles.flex}>
            Invoice amount
          </AppText>
          <AppText style={[styles.money, styles.total]} color="accent">
            {formatRupees(booking.totalAmount)}
          </AppText>
        </View>
      </Card>

      {isHome ? (
        <Card style={styles.rows}>
          <AppText variant="subheading">Home collection</AppText>
          {booking.visitAddress ? (
            <InfoRow
              icon={MapPin}
              label="Address"
              value={`${booking.visitAddress}${booking.visitArea ? `, ${booking.visitArea}` : ''}${booking.visitPincode ? ` - ${booking.visitPincode}` : ''}`}
            />
          ) : null}
          {booking.visitLandmark ? <InfoRow icon={MapPin} label="Landmark" value={booking.visitLandmark} /> : null}
          {booking.contactPhone ? <InfoRow icon={Phone} label="Contact number" value={booking.contactPhone} /> : null}
          {booking.visitLocation ? (
            <Button
              title="See my pin in Google Maps"
              icon={MapPin}
              variant="secondary"
              compact
              onPress={() => openExternal(`https://maps.google.com/?q=${booking.visitLocation.latitude},${booking.visitLocation.longitude}`)}
            />
          ) : null}
        </Card>
      ) : lab ? (
        <Card style={styles.rows}>
          <AppText variant="subheading">Visit the lab</AppText>
          <InfoRow icon={Building2} label={lab.labName} value={lab.address} />
          <Button title="Directions" icon={Navigation} variant="secondary" compact onPress={() => openExternal(labDirectionsUrl(lab))} />
        </Card>
      ) : null}

      <ReportSection booking={booking} focused={isFocused} />

      {lab ? <Button title="Call the lab" icon={Phone} variant="secondary" onPress={() => callPhone(lab.phone)} /> : null}
      <View style={styles.spacer} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  rows: { gap: spacing.lg },
  row: { flexDirection: 'row', gap: spacing.sm },
  flex: { flex: 1 },
  testRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  prices: { alignItems: 'flex-end' },
  strike: { textDecorationLine: 'line-through' },
  money: { fontFamily: fontFamily.mono, fontSize: 15 },
  total: { fontFamily: fontFamily.monoBold, fontSize: 20 },
  spacer: { height: spacing.sm },
});
