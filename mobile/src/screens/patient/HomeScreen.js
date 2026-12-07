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
import { PackagePosterRow } from '../../components/packages/PackagePosterRow';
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
import { useTranslation } from '../../i18n';

// The website's home page: festival offer, welcome text with search, how home collection works,
// the wellness guide and the lab's details. Everything shown comes live from the backend.
export function HomeScreen({ navigation }) {
  const { t } = useTranslation();
  const catalog = useCatalog();
  const labInfo = useLabInfo();
  const cart = useCart();
  const { refetch: refetchCatalog } = catalog;
  const { refetch: refetchLab } = labInfo;
  const refresh = useCallback(() => Promise.all([refetchCatalog(), refetchLab()]), [refetchCatalog, refetchLab]);
  const { refreshing, onRefresh } = usePullToRefresh(refresh);

  // A nonce makes the Tests tab use this search even if it is the same text as last time
  const searchTests = (query, focusSearch = false) => navigation.navigate(t('common.tests'), { query, focusSearch, nonce: Date.now() });
  const openTest = test => navigation.navigate('TestDetails', { testId: test.id });
  const offer = catalog.data?.activeOffer;
  // A poster opens the Tests tab with that package highlighted above the tests
  const openPackage = packageId => navigation.navigate(t('common.tests'), { query: '', highlightPackageId: packageId, nonce: Date.now() });

  return (
    <Screen scroll refreshControl={<PullToRefresh refreshing={refreshing} onRefresh={onRefresh} />}>
      {offer ? <OfferBanner offer={offer} onBrowse={() => searchTests('')} /> : null}
      <PackagePosterRow packages={catalog.data?.packages} onOpen={openPackage} />

      <View style={styles.hero}>
        <View style={styles.badge}>
          <AppText variant="overline" color="accent">
            {t('home.badge')}
          </AppText>
        </View>
        <AppText variant="display">
          {t('home.heroLine1')}{'\n'}
          <AppText variant="display" color="accent">
            {t('home.heroLine2')}
          </AppText>
        </AppText>
        {/* Same wording as the website's home page */}
        <AppText variant="body" color="textSecondary">
          {t('home.welcome')}
        </AppText>
        <Pressable
          onPress={() => searchTests('', true)}
          accessibilityRole="search"
          accessibilityLabel={t('home.searchTests')}
          style={({ pressed }) => [styles.searchLauncher, pressed && styles.pressed]}
        >
          <Search color={colors.textMuted} size={18} />
          <AppText variant="body" color="placeholder">
            {t('home.searchPlaceholder')}
          </AppText>
        </Pressable>
        <Button title={t('home.exploreCatalogue')} icon={ArrowRight} onPress={() => searchTests('')} />
      </View>

      <HowItWorks />

      {catalog.isPending ? (
        <Card>
          <LoadingState message={t('common.loadingTests')} fill={false} />
        </Card>
      ) : catalog.isError && !catalog.data ? (
        <Card>
          <ErrorState title={t('common.testsUnavailable')} error={catalog.error} onRetry={refetchCatalog} fill={false} />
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
        <AppText variant="heading">{t('common.visitTheLab')}</AppText>
        {labInfo.isPending ? (
          <LoadingState message={t('common.loadingLab')} fill={false} />
        ) : labInfo.isError && !labInfo.data ? (
          <ErrorState title={t('common.labUnavailable')} error={labInfo.error} onRetry={refetchLab} fill={false} />
        ) : (
          <View style={styles.rows}>
            <AppText variant="subheading" color="accent">
              {labInfo.data.labName}
            </AppText>
            <InfoRow icon={MapPin} label={t('common.address')} value={labInfo.data.address} />
            <InfoRow icon={Clock} label={t('home.openingHours')} value={labInfo.data.openingHours} />
            <Pressable onPress={() => callPhone(labInfo.data.phone)} accessibilityRole="link" accessibilityHint={t('home.labPhoneHint')}>
              <InfoRow icon={Phone} label={t('common.phone')} value={labInfo.data.phone} />
            </Pressable>
            <Pressable onPress={() => sendEmail(labInfo.data.email)} accessibilityRole="link" accessibilityHint={t('home.labEmailHint')}>
              <InfoRow icon={Mail} label={t('common.email')} value={labInfo.data.email} />
            </Pressable>
            <Button title={t('home.mapDirections')} icon={Navigation} variant="secondary" onPress={() => navigation.navigate('LabInfo')} />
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
