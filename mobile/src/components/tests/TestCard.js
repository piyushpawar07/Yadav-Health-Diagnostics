import { Check, Clock, ShoppingCart } from 'lucide-react-native';
import { memo } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { colors, spacing } from '../../theme';
import { AppText } from '../ui/AppText';
import { Badge } from '../ui/Badge';
import { Button } from '../ui/Button';
import { Card } from '../ui/Card';
import { PriceTag } from './PriceTag';
import { useTranslation } from '../../i18n';
import { categoryText, specimenText } from '../../catalog/catalogText';

// One test in the catalogue, with the same details as the website's TestCard. Tapping the card opens
// the full details; the button adds the test to the cart once.
export const TestCard = memo(function TestCard({ test, inCart, onOpen, onAdd }) {
  const { t } = useTranslation();
  return (
    <Card style={styles.card}>
      <Pressable
        onPress={() => onOpen(test)}
        accessibilityRole="button"
        accessibilityLabel={t('home.openDetails', { name: test.testName })}
        style={({ pressed }) => [styles.body, pressed && styles.pressed]}
      >
        <View style={styles.topRow}>
          {test.category ? <Badge label={categoryText(test)} /> : <View />}
          {test.reportTime ? (
            <View style={styles.tat} accessible accessibilityLabel={t('tests.reportIn', { time: test.reportTime })}>
              <Clock color={colors.textSecondary} size={14} />
              <AppText variant="mono" color="textSecondary">
                {test.reportTime}
              </AppText>
            </View>
          ) : null}
        </View>
        <AppText variant="heading">{test.testName}</AppText>
        {test.description ? (
          <AppText variant="small" color="textSecondary" numberOfLines={2}>
            {test.description}
          </AppText>
        ) : null}
        {test.sampleType ? (
          <AppText variant="small" color="textMuted" numberOfLines={1}>
            {t('tests.specimen')} <AppText variant="small" color="textStrong">{specimenText(test)}</AppText>
          </AppText>
        ) : null}
        {test.preparationInstructions ? (
          <AppText variant="small" color="textMuted" numberOfLines={1}>
            {t('tests.preparation')} <AppText variant="small" color="textStrong">{test.preparationInstructions}</AppText>
          </AppText>
        ) : null}
      </Pressable>

      <View style={styles.footer}>
        <PriceTag pricing={test.pricing} />
        <Button
          title={inCart ? 'Added' : 'Add'}
          icon={inCart ? Check : ShoppingCart}
          variant={inCart ? 'secondary' : 'primary'}
          disabled={inCart}
          compact
          onPress={() => onAdd(test)}
          accessibilityHint={inCart ? undefined : t('tests.addsToCart', { name: test.testName })}
        />
      </View>
    </Card>
  );
});

const styles = StyleSheet.create({
  card: { gap: spacing.md },
  body: { gap: spacing.sm },
  pressed: { opacity: 0.75 },
  topRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: spacing.sm },
  tat: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  footer: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    gap: spacing.md,
    paddingTop: spacing.md,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
});
