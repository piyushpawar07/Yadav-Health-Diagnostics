import { CalendarCheck, CalendarClock, FlaskConical, Package } from 'lucide-react-native';
import { memo } from 'react';
import { StyleSheet, View } from 'react-native';
import { colors, fontFamily, radius, spacing } from '../../theme';
import { formatDate, formatRupees } from '../../utils/format';
import { useTranslation } from '../../i18n';
import { AppText } from '../ui/AppText';
import { Badge } from '../ui/Badge';
import { Button } from '../ui/Button';

// A health package in the Tests tab, like the website's PackageCard. Every number comes from the server.
// Savings are measured against the tests' regular prices only, never against festival prices.
export const PackageCard = memo(function PackageCard({ pkg, highlighted = false, onBook, onLayout }) {
  const { t } = useTranslation();
  return (
    <View onLayout={onLayout} style={[styles.card, highlighted && styles.highlighted]} testID={`package-${pkg.id}`}>
      <Badge label={t('packages.badge')} icon={Package} color={colors.warningText} background={colors.warningSoft} border={colors.warningBorder} />
      <AppText variant="heading">{pkg.name}</AppText>
      {pkg.description ? (
        <AppText variant="small" color="textSecondary">
          {pkg.description}
        </AppText>
      ) : null}

      <View style={styles.tests}>
        <AppText variant="overline" color="textMuted">
          {t('packages.includes', { count: pkg.tests.length })}
        </AppText>
        {pkg.tests.map(test => (
          <View key={test.id} style={styles.testLine}>
            <FlaskConical color={colors.textMuted} size={14} />
            <AppText variant="small" color="textStrong" style={styles.flex}>
              {test.testName}
            </AppText>
          </View>
        ))}
      </View>

      <View style={styles.priceRow}>
        <AppText style={styles.price} color="accent">
          {formatRupees(pkg.packagePrice)}
        </AppText>
        <AppText variant="small" color="textMuted">
          {t('packages.regular')}{' '}
          <AppText variant="small" color="textMuted" style={styles.strike}>
            {formatRupees(pkg.regularTotal)}
          </AppText>
        </AppText>
      </View>
      {pkg.savings > 0 ? (
        <AppText variant="bodyStrong" color="warningText">
          {t('packages.save', { amount: formatRupees(pkg.savings) })}
        </AppText>
      ) : null}
      <View style={styles.testLine}>
        <CalendarClock color={colors.textMuted} size={14} />
        <AppText variant="small" color="textMuted">
          {t('packages.validUntil', { date: formatDate(pkg.endsAt) })}
        </AppText>
      </View>
      <Button title={t('packages.book')} icon={CalendarCheck} onPress={() => onBook(pkg)} />
    </View>
  );
});

const styles = StyleSheet.create({
  card: {
    gap: spacing.md,
    padding: spacing.lg,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  highlighted: { borderColor: colors.warningText, borderWidth: 2 },
  tests: { gap: spacing.xs },
  testLine: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  flex: { flex: 1 },
  priceRow: { flexDirection: 'row', alignItems: 'baseline', flexWrap: 'wrap', gap: spacing.md },
  price: { fontFamily: fontFamily.monoBold, fontSize: 24 },
  strike: { textDecorationLine: 'line-through' },
});
