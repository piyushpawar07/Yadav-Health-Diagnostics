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
  const { booking, priceChanged } = route.params;
  const savings = bookingSavings(booking);

  return (
    <Screen scroll>
      <View style={styles.hero}>
        <CircleCheck color={colors.accent} size={56} />
        <AppText variant="title" align="center" accessibilityRole="header">
          Your Slot Is Booked!
        </AppText>
        <AppText variant="body" color="textSecondary" align="center">
          Our team will contact you if anything is needed.
        </AppText>
      </View>

      {priceChanged ? (
        <InlineAlert
          tone="warning"
          message="Prices changed while you were booking, for example because an offer ended. The total below is the price charged."
        />
      ) : null}

      <Card>
        <Detail label="Tests" value={booking.tests.map(test => test.testName).join(', ')} />
        <Detail label="Date" value={formatDate(booking.appointmentDate)} />
        <Detail label="Time" value={booking.appointmentTime} />
        <Detail label="Visit" value={VISIT_TYPE_LABELS[booking.visitType]} />
        {booking.visitAddress ? (
          <Detail label="Address" value={`${booking.visitAddress}, ${booking.visitArea} - ${booking.visitPincode}`} />
        ) : null}
        {savings > 0 ? (
          <View style={styles.row}>
            <AppText variant="body" color="warningText">
              {booking.offerName ?? 'Offer'} savings
            </AppText>
            <AppText style={styles.money} color="warningText">
              -{formatRupees(savings)}
            </AppText>
          </View>
        ) : null}
        <View style={styles.row}>
          <AppText variant="bodyStrong">Total</AppText>
          <AppText style={[styles.money, styles.total]} color="accent">
            {formatRupees(booking.totalAmount)}
          </AppText>
        </View>
        <AppText variant="mono" color="textMuted" selectable>
          Booking ID: {booking.id}
        </AppText>
      </Card>

      <Button title="View my bookings" icon={CalendarDays} onPress={() => navigation.goBack()} />
      <Button title="Back to home" icon={House} variant="secondary" onPress={() => navigation.navigate('MainTabs', { screen: 'Home' })} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  hero: { alignItems: 'center', gap: spacing.sm, paddingVertical: spacing.lg },
  detail: { gap: spacing.xxs },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  money: { fontFamily: fontFamily.mono, fontSize: 15 },
  total: { fontFamily: fontFamily.monoBold, fontSize: 20 },
});
