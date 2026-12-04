import { CircleCheck, Clock, Droplet, FlaskConical, ListChecks, ShoppingCart } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';
import { useCatalog } from '../../api/catalog';
import { useCart } from '../../cart/CartProvider';
import { ErrorState } from '../../components/feedback/ErrorState';
import { LoadingState } from '../../components/feedback/LoadingState';
import { PriceTag } from '../../components/tests/PriceTag';
import { AppText } from '../../components/ui/AppText';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { InfoRow } from '../../components/ui/InfoRow';
import { Screen } from '../../components/ui/Screen';
import { colors, spacing } from '../../theme';

// The website's test details window: what the test is, the sample, when the report comes, how to
// prepare, and the server's price. The test is read from the catalogue the app already has.
export function TestDetailsScreen({ route, navigation }) {
  const { testId } = route.params;
  const catalog = useCatalog();
  const cart = useCart();

  if (catalog.isPending) return <Screen><LoadingState message="Loading test…" /></Screen>;
  if (catalog.isError && !catalog.data) {
    return (
      <Screen>
        <ErrorState title="Test unavailable" error={catalog.error} onRetry={catalog.refetch} />
      </Screen>
    );
  }

  const test = catalog.data.tests.find(item => item.id === testId);
  if (!test) {
    return (
      <Screen>
        <ErrorState
          title="Test not available"
          message="The lab no longer offers this test. Please choose another one."
          secondaryAction={{ title: 'Browse tests', icon: FlaskConical, onPress: () => navigation.navigate('MainTabs', { screen: 'Tests' }) }}
        />
      </Screen>
    );
  }

  const inCart = cart.has(test.id);
  const offer = catalog.data.activeOffer;

  return (
    <Screen scroll>
      <Card>
        {test.category ? <Badge label={test.category} /> : null}
        <AppText variant="title">{test.testName}</AppText>
        {test.description ? (
          <AppText variant="body" color="textSecondary">
            {test.description}
          </AppText>
        ) : null}
      </Card>

      <Card style={styles.rows}>
        <InfoRow icon={Droplet} label="Specimen source" value={test.sampleType || 'Not specified'} />
        <InfoRow icon={Clock} label="Turnaround time (TAT)" value={test.reportTime || 'Not specified'} />
        <InfoRow icon={ListChecks} label="Required preparation" value={test.preparationInstructions || 'None required.'} />
      </Card>

      <Card>
        <AppText variant="overline" color="textMuted">
          Procedure pricing
        </AppText>
        <PriceTag pricing={test.pricing} size="lg" />
        {offer && test.pricing.discountPercent > 0 ? (
          <AppText variant="small" color="warningText">
            {offer.name} price
          </AppText>
        ) : null}
      </Card>

      {inCart ? (
        <View style={styles.actions}>
          <View style={styles.inCart}>
            <CircleCheck color={colors.accent} size={18} />
            <AppText variant="bodyStrong" color="accent">
              This test is in your cart
            </AppText>
          </View>
          <Button title="View cart" icon={ShoppingCart} onPress={() => navigation.navigate('Cart')} />
          <Button title="Continue browsing" variant="secondary" onPress={() => navigation.goBack()} />
        </View>
      ) : (
        <Button title="Add to cart" icon={ShoppingCart} onPress={() => cart.add(test.id)} />
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  rows: { gap: spacing.lg },
  actions: { gap: spacing.sm },
  inCart: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.sm, paddingVertical: spacing.xs },
});
