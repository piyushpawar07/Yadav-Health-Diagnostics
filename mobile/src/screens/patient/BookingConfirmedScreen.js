import { CalendarDays, CircleCheck, House } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';
import { VISIT_TYPE_LABELS } from '../../booking/bookingStatus';
import { bookingSavings } from '../../cart/cartTotals';
import { AppText } from '../../components/ui/AppText';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { InlineAlert } from '../../components/ui/InlineAlert';
import { Screen } from '../../components/ui/Screen';
import { colors, fontFamily, spacing } from '../../theme';
import { formatDate, formatRupees } from '../../utils/format';
import { useTranslation } from '../../i18n';

function Detail({ label, value }) {
  return (
    <View style={styles.detail}>
      <AppText variant="small" color="textMuted">
        {label}
      </AppText>
      <AppText variant="body" color="textStrong">
        {value}
      </AppText>
    </View>
  );
}

// The website's "Your Slot Is Booked!" popup, using the booking exactly as the server saved it
export function BookingConfirmedScreen({ route, navigation }) {
  const { t } = useTranslation();
  const { booking, priceChanged } = route.params;
  const savings = bookingSavings(booking);

  return (
    <Screen scroll>
      <View style={styles.hero}>
        <CircleCheck color={colors.accent} size={56} />
        <AppText variant="title" align="center" accessibilityRole="header">
          {t('confirmed.title')}
        </AppText>
        <AppText variant="body" color="textSecondary" align="center">
          {t('confirmed.subtitle')}
        </AppText>
      </View>

      {priceChanged ? (
        <InlineAlert
          tone="warning"
          message={t('confirmed.priceChanged')}
        />
      ) : null}

      <Card>
        {booking.package ? <Detail label={t('packages.badge')} value={booking.package.name} /> : null}
        <Detail label={t('common.tests')} value={booking.tests.map(test => test.testName).join(', ')} />
        <Detail label={t('common.date')} value={formatDate(booking.appointmentDate)} />
        <Detail label={t('common.time')} value={booking.appointmentTime} />
        <Detail label={t('common.visit')} value={VISIT_TYPE_LABELS[booking.visitType]} />
        {booking.visitAddress ? (
          <Detail label={t('common.address')} value={`${booking.visitAddress}, ${booking.visitArea} - ${booking.visitPincode}`} />
        ) : null}
        {savings > 0 ? (
          <View style={styles.row}>
            <AppText variant="body" color="warningText">
              {booking.offerName ?? 'Offer'} {t('confirmed.savings')}
            </AppText>
            <AppText style={styles.money} color="warningText">
              -{formatRupees(savings)}
            </AppText>
          </View>
        ) : null}
        {booking.package && booking.package.regularTotal > booking.totalAmount ? (
          <View style={styles.row}>
            <AppText variant="body" color="warningText" style={styles.flex}>
              {t('packages.savedOn', { regular: formatRupees(booking.package.regularTotal) })}
            </AppText>
            <AppText style={styles.money} color="warningText">
              -{formatRupees(booking.package.regularTotal - booking.totalAmount)}
            </AppText>
          </View>
        ) : null}
        <View style={styles.row}>
          <AppText variant="bodyStrong">{t('common.total')}</AppText>
          <AppText style={[styles.money, styles.total]} color="accent">
            {formatRupees(booking.totalAmount)}
          </AppText>
        </View>
        <AppText variant="mono" color="textMuted" selectable>
          {t('common.bookingId')} {booking.id}
        </AppText>
      </Card>

      <Button title={t('confirmed.viewBookings')} icon={CalendarDays} onPress={() => navigation.goBack()} />
      <Button title={t('confirmed.backHome')} icon={House} variant="secondary" onPress={() => navigation.navigate('MainTabs', { screen: 'Home' })} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  hero: { alignItems: 'center', gap: spacing.sm, paddingVertical: spacing.lg },
  detail: { gap: spacing.xxs },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: spacing.md },
  flex: { flex: 1 },
  money: { fontFamily: fontFamily.mono, fontSize: 15 },
  total: { fontFamily: fontFamily.monoBold, fontSize: 20 },
});
