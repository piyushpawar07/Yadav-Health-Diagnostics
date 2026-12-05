import { StyleSheet, View } from 'react-native';
import { colors, fontFamily, radius, spacing } from '../../theme';
import { formatPercent, formatRupees } from '../../utils/format';
import { AppText } from '../ui/AppText';
import { useTranslation } from '../../i18n';

const FINAL_SIZE = { sm: 15, md: 20, lg: 26 };

/**
 * The server's price for a test, like the website's PriceTag: the original price crossed out with the
 * discount, then the price to pay. Nothing is calculated here.
 * @param {{ pricing: { originalPrice: number, discountPercent: number, discountAmount: number, finalPrice: number }, size?: 'sm'|'md'|'lg' }} props
 */
export function PriceTag({ pricing, size = 'md' }) {
  const { t } = useTranslation();
  const discounted = pricing.discountPercent > 0;
  const finalText = (
    <AppText style={[styles.final, { fontSize: FINAL_SIZE[size], lineHeight: FINAL_SIZE[size] * 1.25 }]} color="accent">
      {formatRupees(pricing.finalPrice)}
    </AppText>
  );

  if (!discounted) {
    return (
      <View accessible accessibilityLabel={t('tests.priceLabel', { price: formatRupees(pricing.finalPrice) })}>
        {finalText}
      </View>
    );
  }

  return (
    <View
      style={styles.box}
      accessible
      accessibilityLabel={t('tests.priceWasLabel', { price: formatRupees(pricing.finalPrice), was: formatRupees(pricing.originalPrice), percent: formatPercent(pricing.discountPercent) })}
    >
      <View style={styles.row}>
        <AppText variant="small" color="textMuted" style={styles.strike}>
          {formatRupees(pricing.originalPrice)}
        </AppText>
        <View style={styles.off}>
          <AppText variant="overline" color="warningText">
            {formatPercent(pricing.discountPercent)} {t('tests.off')}
          </AppText>
        </View>
      </View>
      {finalText}
      {size !== 'sm' ? (
        <AppText variant="small" color="warningText">
          {t('tests.youSave', { amount: formatRupees(pricing.discountAmount) })}
        </AppText>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  box: { gap: spacing.xxs },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, flexWrap: 'wrap' },
  strike: { textDecorationLine: 'line-through' },
  off: {
    paddingHorizontal: spacing.xs + 2,
    paddingVertical: 1,
    borderRadius: radius.sm / 2,
    backgroundColor: colors.warningSoft,
    borderWidth: 1,
    borderColor: colors.warningBorder,
  },
  final: { fontFamily: fontFamily.monoBold },
});
