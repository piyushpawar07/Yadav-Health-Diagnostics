import { CalendarDays, FlaskConical, LogIn, ShoppingCart, Trash2, TriangleAlert, UserPlus } from 'lucide-react-native';
import { Pressable, StyleSheet, View } from 'react-native';
import { useAuth } from '../../auth/AuthProvider';
import { OrderSummary } from '../../components/booking/OrderSummary';
import { useCartDetails } from '../../cart/useCartDetails';
import { ErrorState } from '../../components/feedback/ErrorState';
import { LoadingState } from '../../components/feedback/LoadingState';
import { PriceTag } from '../../components/tests/PriceTag';
import { AppText } from '../../components/ui/AppText';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { InlineAlert } from '../../components/ui/InlineAlert';
import { Screen } from '../../components/ui/Screen';
import { colors, MIN_TOUCH_SIZE, spacing } from '../../theme';
import { useTranslation } from '../../i18n';
import { categoryText } from '../../catalog/catalogText';

function RemoveButton({ name, onPress }) {
  const { t } = useTranslation();
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={t('cart.removeItem', { name })} hitSlop={6} style={styles.remove}>
      <Trash2 color={colors.dangerText} size={20} />
    </Pressable>
  );
}

// The website's "Selected Diagnostics Cart": the chosen tests with the latest server prices, offer
// savings and the total. Booking needs an account, so visitors are asked to sign in here.
export function CartScreen({ navigation }) {
  const { t } = useTranslation();
  const { isSignedIn } = useAuth();
  const { cart, catalog, items, unavailableIds, totals, activeOffer } = useCartDetails();

  if (cart.count === 0) {
    return (
      <Screen>
        <View style={styles.empty}>
          <ShoppingCart color={colors.textMuted} size={40} />
          <AppText variant="title" align="center">
            {t('booking.cartEmptyTitle')}
          </AppText>
          <AppText variant="body" color="textSecondary" align="center">
            {t('cart.emptyText')}
          </AppText>
          <Button title={t('cart.browseBlood')} icon={FlaskConical} onPress={() => navigation.navigate('MainTabs', { screen: t('common.tests') })} />
        </View>
      </Screen>
    );
  }
  if (catalog.isPending) return <Screen><LoadingState message={t('common.loadingPrices')} /></Screen>;
  if (catalog.isError && !catalog.data) {
    return (
      <Screen>
        <ErrorState title={t('cart.pricesUnavailable')} error={catalog.error} onRetry={catalog.refetch} />
      </Screen>
    );
  }

  return (
    <Screen scroll>
      <Card style={styles.list}>
        {items.map(({ id, test }) =>
          test ? (
            <View key={id} style={styles.item}>
              <View style={styles.itemTexts}>
                {test.category ? <Badge label={categoryText(test)} /> : null}
                <AppText variant="bodyStrong">{test.testName}</AppText>
                <PriceTag pricing={test.pricing} size="sm" />
              </View>
              <RemoveButton name={test.testName} onPress={() => cart.remove(id)} />
            </View>
          ) : (
            <View key={id} style={styles.item}>
              <View style={styles.itemTexts}>
                <View style={styles.unavailable}>
                  <TriangleAlert color={colors.warningText} size={16} />
                  <AppText variant="bodyStrong" color="warningText">
                    {t('cart.noLongerOffered')}
                  </AppText>
                </View>
                <AppText variant="small" color="textSecondary">
                  {t('cart.removedByLab')}
                </AppText>
              </View>
              <RemoveButton name="this test" onPress={() => cart.remove(id)} />
            </View>
          )
        )}
      </Card>

      <Card>
        <OrderSummary totals={totals} offerName={activeOffer?.name} />
        <AppText variant="small" color="textMuted">
          {t('cart.finalAmount')}
        </AppText>
      </Card>

      {unavailableIds.length > 0 ? (
        <InlineAlert tone="warning" message={t('booking.unavailableTests')} />
      ) : null}

      {isSignedIn ? (
        <Button
          title={t('cart.chooseSlot')}
          icon={CalendarDays}
          disabled={unavailableIds.length > 0 || totals.count === 0}
          onPress={() => navigation.navigate('BookAppointment')}
        />
      ) : (
        <View style={styles.signIn}>
          <InlineAlert tone="info" message={t('cart.signInToBook')} />
          <Button title={t('cart.signInButton')} icon={LogIn} onPress={() => navigation.navigate('Login')} />
          <Button title={t('common.createAnAccount')} icon={UserPlus} variant="secondary" onPress={() => navigation.navigate('Register')} />
        </View>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  empty: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: spacing.md, padding: spacing.xl },
  list: { gap: 0, paddingVertical: spacing.xs },
  item: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  itemTexts: { flex: 1, gap: spacing.xs },
  unavailable: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  remove: { width: MIN_TOUCH_SIZE, height: MIN_TOUCH_SIZE, alignItems: 'center', justifyContent: 'center' },
  signIn: { gap: spacing.sm },
});
