import { ArrowRight, Clock, Mail, MapPin, Navigation, Phone, Search } from 'lucide-react-native';
import { useCallback } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useCatalog } from '../../api/catalog';
import { useLabInfo } from '../../api/lab';
import { useCart } from '../../cart/CartProvider';
import { ErrorState } from '../../components/feedback/ErrorState';
import { LoadingState } from '../../components/feedback/LoadingState';
import { HowItWorks } from '../../components/home/HowItWorks';
import { WellnessGuide } from '../../components/home/WellnessGuide';
import { OfferBanner } from '../../components/tests/OfferBanner';
import { AppText } from '../../components/ui/AppText';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { InfoRow } from '../../components/ui/InfoRow';
import { PullToRefresh } from '../../components/ui/PullToRefresh';
import { Screen } from '../../components/ui/Screen';
import { usePullToRefresh } from '../../hooks/usePullToRefresh';
import { colors, MIN_TOUCH_SIZE, radius, spacing } from '../../theme';
import { callPhone, sendEmail } from '../../utils/openExternal';

// The website's home page: festival offer, welcome text with search, how home collection works,
// the wellness guide and the lab's details. Everything shown comes live from the backend.
export function HomeScreen({ navigation }) {
  const catalog = useCatalog();
  const labInfo = useLabInfo();
  const cart = useCart();
  const { refetch: refetchCatalog } = catalog;
  const { refetch: refetchLab } = labInfo;
  const refresh = useCallback(() => Promise.all([refetchCatalog(), refetchLab()]), [refetchCatalog, refetchLab]);
  const { refreshing, onRefresh } = usePullToRefresh(refresh);

  // A nonce makes the Tests tab use this search even if it is the same text as last time
  const searchTests = (query, focusSearch = false) => navigation.navigate('Tests', { query, focusSearch, nonce: Date.now() });
  const openTest = test => navigation.navigate('TestDetails', { testId: test.id });
  const offer = catalog.data?.activeOffer;

  return (
    <Screen scroll refreshControl={<PullToRefresh refreshing={refreshing} onRefresh={onRefresh} />}>
      {offer ? <OfferBanner offer={offer} onBrowse={() => searchTests('')} /> : null}

      <View style={styles.hero}>
        <View style={styles.badge}>
          <AppText variant="overline" color="accent">
            Pathology & Diagnosis Automation
          </AppText>
        </View>
        <AppText variant="display">
          Accurate Health Tests.{'\n'}
          <AppText variant="display" color="accent">
            Delivered Instantly.
          </AppText>
        </AppText>
        {/* Same wording as the website's home page */}
        <AppText variant="body" color="textSecondary">
          Welcome to Yadav Health Diagnostics. Securely order blood tests, schedule home specimen sample draws, evaluate
          accurate price indexes, and access your digital biomarker files anytime
        </AppText>
        <Pressable
          onPress={() => searchTests('', true)}
          accessibilityRole="search"
          accessibilityLabel="Search tests"
          style={({ pressed }) => [styles.searchLauncher, pressed && styles.pressed]}
        >
          <Search color={colors.textMuted} size={18} />
          <AppText variant="body" color="placeholder">
            Search CBC, Lipid, Liver Panel...
          </AppText>
        </Pressable>
        <Button title="Explore catalogue" icon={ArrowRight} onPress={() => searchTests('')} />
      </View>

      <HowItWorks />

      {catalog.isPending ? (
        <Card>
          <LoadingState message="Loading tests…" fill={false} />
        </Card>
      ) : catalog.isError && !catalog.data ? (
        <Card>
          <ErrorState title="Tests unavailable" error={catalog.error} onRetry={refetchCatalog} fill={false} />
        </Card>
      ) : (
        <WellnessGuide
          tests={catalog.data.tests}
          isInCart={cart.has}
          onAdd={test => cart.add(test.id)}
          onOpenTest={openTest}
          onSearch={query => searchTests(query)}
        />
      )}

      <Card>
        <AppText variant="heading">Visit the lab</AppText>
        {labInfo.isPending ? (
          <LoadingState message="Loading lab details…" fill={false} />
        ) : labInfo.isError && !labInfo.data ? (
          <ErrorState title="Lab details unavailable" error={labInfo.error} onRetry={refetchLab} fill={false} />
        ) : (
          <View style={styles.rows}>
            <AppText variant="subheading" color="accent">
              {labInfo.data.labName}
            </AppText>
            <InfoRow icon={MapPin} label="Address" value={labInfo.data.address} />
            <InfoRow icon={Clock} label="Opening hours" value={labInfo.data.openingHours} />
            <Pressable onPress={() => callPhone(labInfo.data.phone)} accessibilityRole="link" accessibilityHint="Calls the lab">
              <InfoRow icon={Phone} label="Phone" value={labInfo.data.phone} />
            </Pressable>
            <Pressable onPress={() => sendEmail(labInfo.data.email)} accessibilityRole="link" accessibilityHint="Writes an email to the lab">
              <InfoRow icon={Mail} label="Email" value={labInfo.data.email} />
            </Pressable>
            <Button title="Map & directions" icon={Navigation} variant="secondary" onPress={() => navigation.navigate('LabInfo')} />
          </View>
        )}
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  hero: { gap: spacing.md, paddingVertical: spacing.sm },
  badge: {
    alignSelf: 'flex-start',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs + 2,
    borderRadius: radius.full,
    backgroundColor: colors.accentSoft,
    borderWidth: 1,
    borderColor: colors.accentBorder,
  },
  searchLauncher: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    minHeight: MIN_TOUCH_SIZE + 4,
    paddingHorizontal: spacing.lg,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.inputBackground,
  },
  pressed: { opacity: 0.75 },
  rows: { gap: spacing.lg },
});
