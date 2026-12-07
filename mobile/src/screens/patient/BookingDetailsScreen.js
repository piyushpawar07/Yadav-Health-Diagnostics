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
import { useTranslation } from '../../i18n';

function ReportSection({ booking, focused }) {
  const { t } = useTranslation();
  const reports = useMyReports({ subscribed: focused, enabled: hasReportStage(booking.status) });
  const actions = useReportActions();
  if (!hasReportStage(booking.status)) return null;

  const report = reports.data?.find(item => item.bookingId === booking.id);
  const busyAction = report ? actions.busyActionFor(report.id) : null;
  return (
    <Card>
      <AppText variant="subheading">{t('common.labReport')}</AppText>
      {reports.isPending ? (
        <LoadingState message={t('bookings.checkingReport')} fill={false} />
      ) : report ? (
        <>
          <AppText variant="small" color="textSecondary">
            {report.reportFileName || t('common.labReport')} {t('bookings.uploaded')} {formatDateTime(report.uploadedAt)}
          </AppText>
          <Button title={t('common.openReport')} icon={ExternalLink} loading={busyAction === 'open'} disabled={Boolean(busyAction)} onPress={() => actions.open(report)} />
          <View style={styles.row}>
            <Button title={t('common.save')} icon={Download} variant="secondary" compact loading={busyAction === 'save'} disabled={Boolean(busyAction)} onPress={() => actions.save(report)} style={styles.flex} />
            <Button title={t('common.share')} icon={Share2} variant="secondary" compact loading={busyAction === 'share'} disabled={Boolean(busyAction)} onPress={() => actions.share(report)} style={styles.flex} />
          </View>
        </>
      ) : (
        // The website's message for this case
        <AppText variant="body" color="textSecondary">
          {t('bookings.processing')}
        </AppText>
      )}
    </Card>
  );
}

// One booking in full: status from the lab, tests and amounts as the server charged them, where the
// sample is collected, and the report once it is uploaded.
export function BookingDetailsScreen({ route, navigation }) {
  const { t } = useTranslation();
  const { bookingId } = route.params;
  const isFocused = useIsFocused();
  const bookings = useMyBookings({ subscribed: isFocused });
  const labInfo = useLabInfo();
  const { refetch } = bookings;
  const refresh = useCallback(() => refetch(), [refetch]);
  const { refreshing, onRefresh } = usePullToRefresh(refresh);

  if (bookings.isPending) return <Screen><LoadingState message={t('bookings.loadingBooking')} /></Screen>;
  if (bookings.isError && !bookings.data) {
    return (
      <Screen>
        <ErrorState title={t('bookings.bookingUnavailable')} error={bookings.error} onRetry={refetch} />
      </Screen>
    );
  }
  const booking = bookings.data.find(item => item.id === bookingId);
  if (!booking) {
    return (
      <Screen>
        <ErrorState title={t('bookings.notFound')} message={t('bookings.notInAccount')} onRetry={() => navigation.goBack()} retryLabel={t('common.goBack')} />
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
          {t('common.bookingId')} {booking.id}
        </AppText>
      </Card>

      <Card style={styles.rows}>
        <InfoRow icon={CalendarDays} label={t('common.date')} value={formatDate(booking.appointmentDate)} />
        <InfoRow icon={Clock} label={t('common.time')} value={booking.appointmentTime} />
        <InfoRow icon={isHome ? House : Building2} label={t('common.visit')} value={VISIT_TYPE_LABELS[booking.visitType]} />
      </Card>

      {booking.package ? (
        // A package booking: one package price for all its tests, from the snapshot saved when it was booked
        <Card>
          <AppText variant="overline" color="warningText">
            {t('packages.badge')}
          </AppText>
          <AppText variant="subheading">{booking.package.name}</AppText>
          {booking.package.tests.map(test => (
            <AppText key={test.id} variant="body" color="textStrong">
              • {test.testName}
            </AppText>
          ))}
          {booking.package.regularTotal > booking.totalAmount ? (
            <>
              <View style={styles.testRow}>
                <AppText variant="body" color="textSecondary" style={styles.flex}>
                  {t('packages.regularTotal')}
                </AppText>
                <AppText style={[styles.money, styles.strike]} color="textMuted">
                  {formatRupees(booking.package.regularTotal)}
                </AppText>
              </View>
              <View style={styles.testRow}>
                <AppText variant="body" color="warningText" style={styles.flex}>
                  {t('packages.savingsLine')}
                </AppText>
                <AppText style={styles.money} color="warningText">
                  -{formatRupees(booking.package.regularTotal - booking.totalAmount)}
                </AppText>
              </View>
            </>
          ) : null}
          <View style={styles.testRow}>
            <AppText variant="bodyStrong" style={styles.flex}>
              {t('bookings.invoice')}
            </AppText>
            <AppText style={[styles.money, styles.total]} color="accent">
              {formatRupees(booking.totalAmount)}
            </AppText>
          </View>
        </Card>
      ) : (
      <Card>
        <AppText variant="subheading">{t('common.tests')}</AppText>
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
              {booking.offerName ?? 'Offer'} {t('confirmed.savings')}
            </AppText>
            <AppText style={styles.money} color="warningText">
              -{formatRupees(savings)}
            </AppText>
          </View>
        ) : null}
        <View style={styles.testRow}>
          <AppText variant="bodyStrong" style={styles.flex}>
            {t('bookings.invoice')}
          </AppText>
          <AppText style={[styles.money, styles.total]} color="accent">
            {formatRupees(booking.totalAmount)}
          </AppText>
        </View>
      </Card>
      )}

      {isHome ? (
        <Card style={styles.rows}>
          <AppText variant="subheading">{t('bookings.homeCollection')}</AppText>
          {booking.visitAddress ? (
            <InfoRow
              icon={MapPin}
              label={t('common.address')}
              value={`${booking.visitAddress}${booking.visitArea ? `, ${booking.visitArea}` : ''}${booking.visitPincode ? ` - ${booking.visitPincode}` : ''}`}
            />
          ) : null}
          {booking.visitLandmark ? <InfoRow icon={MapPin} label={t('bookings.landmark')} value={booking.visitLandmark} /> : null}
          {booking.contactPhone ? <InfoRow icon={Phone} label={t('bookings.contactNumber')} value={booking.contactPhone} /> : null}
          {booking.visitLocation ? (
            <Button
              title={t('bookings.seePin')}
              icon={MapPin}
              variant="secondary"
              compact
              onPress={() => openExternal(`https://maps.google.com/?q=${booking.visitLocation.latitude},${booking.visitLocation.longitude}`)}
            />
          ) : null}
        </Card>
      ) : lab ? (
        <Card style={styles.rows}>
          <AppText variant="subheading">{t('common.visitTheLab')}</AppText>
          <InfoRow icon={Building2} label={lab.labName} value={lab.address} />
          <Button title={t('common.directions')} icon={Navigation} variant="secondary" compact onPress={() => openExternal(labDirectionsUrl(lab))} />
        </Card>
      ) : null}

      <ReportSection booking={booking} focused={isFocused} />

      {lab ? <Button title={t('common.callLab')} icon={Phone} variant="secondary" onPress={() => callPhone(lab.phone)} /> : null}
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
