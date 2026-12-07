import { Building2, CalendarDays, ChevronRight, House, Package } from 'lucide-react-native';
import { memo } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { VISIT_TYPE_LABELS } from '../../booking/bookingStatus';
import { colors, fontFamily, radius, spacing } from '../../theme';
import { formatDate, formatRupees } from '../../utils/format';
import { useTranslation } from '../../i18n';
import { AppText } from '../ui/AppText';
import { StatusBadge } from './StatusBadge';

// One booking in the list: when, where, which tests, the amount and the lab's latest status
export const BookingCard = memo(function BookingCard({ booking, onOpen }) {
  const { t } = useTranslation();
  const VisitIcon = booking.visitType === 'lab_visit' ? Building2 : House;
  return (
    <Pressable
      onPress={() => onOpen(booking)}
      accessibilityRole="button"
      accessibilityLabel={t('bookings.cardLabel', { date: formatDate(booking.appointmentDate), time: booking.appointmentTime })}
      android_ripple={{ color: colors.ripple }}
      style={styles.card}
    >
      <View style={styles.topRow}>
        <StatusBadge status={booking.status} />
        <ChevronRight color={colors.textMuted} size={20} />
      </View>
      <View style={styles.line}>
        <CalendarDays color={colors.accent} size={16} />
        <AppText variant="bodyStrong" style={styles.flex}>
          {formatDate(booking.appointmentDate)} · {booking.appointmentTime}
        </AppText>
      </View>
      <View style={styles.line}>
        <VisitIcon color={colors.textSecondary} size={16} />
        <AppText variant="small" color="textSecondary">
          {VISIT_TYPE_LABELS[booking.visitType]}
        </AppText>
      </View>
      {booking.package ? (
        <View style={styles.line}>
          <Package color={colors.warningText} size={16} />
          <AppText variant="bodyStrong" color="warningText" style={styles.flex} numberOfLines={1}>
            {booking.package.name}
          </AppText>
        </View>
      ) : null}
      <AppText variant="small" color="textStrong" numberOfLines={2}>
        {booking.tests.map(test => test.testName).join(', ')}
      </AppText>
      <View style={styles.bottomRow}>
        {booking.package && booking.package.regularTotal > booking.totalAmount ? (
          <AppText variant="small" color="warningText" style={styles.flex} numberOfLines={1}>
            {t('packages.saved', { amount: formatRupees(booking.package.regularTotal - booking.totalAmount) })}
          </AppText>
        ) : booking.offerName ? (
          <AppText variant="small" color="warningText" style={styles.flex} numberOfLines={1}>
            {t('bookings.applied', { offer: booking.offerName })}
          </AppText>
        ) : (
          <View style={styles.flex} />
        )}
        <AppText style={styles.amount} color="accent">
          {formatRupees(booking.totalAmount)}
        </AppText>
      </View>
    </Pressable>
  );
});

const styles = StyleSheet.create({
  card: {
    gap: spacing.sm,
    padding: spacing.lg,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    overflow: 'hidden',
  },
  topRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  line: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  bottomRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, marginTop: spacing.xs },
  flex: { flex: 1 },
  amount: { fontFamily: fontFamily.monoBold, fontSize: 18 },
});
