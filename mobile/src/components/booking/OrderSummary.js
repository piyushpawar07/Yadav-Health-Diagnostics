import { StyleSheet, View } from 'react-native';
import { colors, fontFamily, spacing } from '../../theme';
import { formatRupees } from '../../utils/format';
import { AppText } from '../ui/AppText';
import { useTranslation } from '../../i18n';

function Row({ label, value, tone, strong }) {
  return (
    <View style={styles.row}>
      <AppText variant={strong ? 'bodyStrong' : 'body'} color={tone ?? 'textSecondary'} style={styles.label}>
        {label}
      </AppText>
      <AppText style={[styles.value, strong && styles.strongValue]} color={tone ?? (strong ? 'accent' : 'textStrong')}>
        {value}
      </AppText>
    </View>
  );
}

// Subtotal, festival savings and total, from server prices (see cartTotals.js)
export function OrderSummary({ totals, offerName }) {
  const { t } = useTranslation();
  return (
    <View style={styles.box}>
      {totals.savings > 0 ? (
        <>
          <Row label={t('common.tests')} value={formatRupees(totals.subtotal)} />
          <Row label={t('booking.savingsLabel', { offer: offerName ?? t('booking.festivalOffer') })} value={`-${formatRupees(totals.savings)}`} tone="warningText" />
          <View style={styles.divider} />
        </>
      ) : null}
      <Row label={t('booking.totalToPay')} value={formatRupees(totals.total)} strong />
    </View>
  );
}

const styles = StyleSheet.create({
  box: { gap: spacing.sm },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: spacing.md },
  label: { flex: 1 },
  value: { fontFamily: fontFamily.mono, fontSize: 15 },
  strongValue: { fontFamily: fontFamily.monoBold, fontSize: 20 },
  divider: { height: 1, backgroundColor: colors.border },
});

// A health package: the tests' regular price, the package saving and the package price (all from the server).
// The saving is against regular prices only; festival discounts never apply to a package.
export function PackageSummary({ pkg }) {
  const { t } = useTranslation();
  return (
    <View style={styles.box}>
      {pkg.savings > 0 ? (
        <>
          <Row label={t('packages.regularTotal')} value={formatRupees(pkg.regularTotal)} />
          <Row label={t('packages.savingsLine')} value={`-${formatRupees(pkg.savings)}`} tone="warningText" />
          <View style={styles.divider} />
        </>
      ) : null}
      <Row label={t('packages.packagePrice')} value={formatRupees(pkg.packagePrice)} strong />
    </View>
  );
}
