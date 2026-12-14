import { ArrowUpDown, FlaskConical, Sparkles } from 'lucide-react-native';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { FlatList, ScrollView, StyleSheet, View } from 'react-native';
import { useCatalog } from '../../api/catalog';
import { useAuth } from '../../auth/AuthProvider';
import { useCart } from '../../cart/CartProvider';
import { filterTests, getCategories, SORT_OPTIONS, sortTests } from '../../catalog/catalog';
import { CartBar } from '../../components/cart/CartBar';
import { PackageCard } from '../../components/packages/PackageCard';
import { ErrorState } from '../../components/feedback/ErrorState';
import { LoadingState } from '../../components/feedback/LoadingState';
import { TestCard } from '../../components/tests/TestCard';
import { AppText } from '../../components/ui/AppText';
import { Chip } from '../../components/ui/Chip';
import { PullToRefresh } from '../../components/ui/PullToRefresh';
import { Screen } from '../../components/ui/Screen';
import { SearchField } from '../../components/ui/SearchField';
import { usePullToRefresh } from '../../hooks/usePullToRefresh';
import { colors, radius, spacing } from '../../theme';
import { useTranslation } from '../../i18n';

// The website's "Standard Biomarker Catalogue": every active test with the server's prices, searchable
// by name or category, with category filters and sorting added for phones.
export function TestsScreen({ navigation, route }) {
  const { t } = useTranslation();
  const catalog = useCatalog();
  const cart = useCart();
  const { isSignedIn } = useAuth();
  const searchRef = useRef(null);
  const listRef = useRef(null);
  const packageLayout = useRef({ section: null, cards: {} });
  const [highlightId, setHighlightId] = useState(route.params?.highlightPackageId ?? null);
  const [query, setQuery] = useState(route.params?.query ?? '');
  const [category, setCategory] = useState(null);
  const [sort, setSort] = useState('recommended');
  const { refreshing, onRefresh } = usePullToRefresh(catalog.refetch);

  // A search started from Home replaces the current one (React's pattern for reacting to new input)
  const nonce = route.params?.nonce;
  const [seenNonce, setSeenNonce] = useState(nonce);
  if (nonce !== seenNonce) {
    setSeenNonce(nonce);
    setQuery(route.params?.query ?? '');
    setCategory(null);
    setHighlightId(route.params?.highlightPackageId ?? null);
  }
  const focusSearch = route.params?.focusSearch;
  useEffect(() => {
    if (focusSearch) searchRef.current?.focus();
  }, [nonce, focusSearch]);

  const tests = catalog.data?.tests;
  const packages = catalog.data?.packages;
  // Packages match by their name, description or any included test, like the website
  const visiblePackages = useMemo(() => {
    const text = query.trim().toLowerCase();
    return (packages ?? []).filter(pkg => !text || pkg.name.toLowerCase().includes(text) || pkg.description.toLowerCase().includes(text) || pkg.tests.some(test => test.testName.toLowerCase().includes(text)));
  }, [packages, query]);

  // Scrolls to the package opened from a Home poster once its position is known
  const scrollToHighlight = useCallback(() => {
    const { section, cards } = packageLayout.current;
    const cardY = cards[highlightId];
    if (highlightId && section !== null && cardY !== undefined) {
      listRef.current?.scrollToOffset({ offset: Math.max(0, section + cardY), animated: true });
    }
  }, [highlightId]);
  useEffect(() => {
    const timer = setTimeout(scrollToHighlight, 250);
    return () => clearTimeout(timer);
  }, [scrollToHighlight, nonce]);

  // A package is booked on its own (never through the cart). Booking needs an account.
  const onBookPackage = useCallback(pkg => (isSignedIn ? navigation.navigate('BookAppointment', { packageId: pkg.id }) : navigation.navigate('Login')), [isSignedIn, navigation]);
  const categories = useMemo(() => getCategories(tests ?? []), [tests]);
  const visible = useMemo(() => sortTests(filterTests(tests ?? [], { query, category }), sort), [tests, query, category, sort]);

  const { add } = cart;
  const onAdd = useCallback(test => add(test.id), [add]);
  const onOpen = useCallback(test => navigation.navigate('TestDetails', { testId: test.id }), [navigation]);

  if (catalog.isPending) return <Screen><LoadingState message={t('common.loadingTests')} /></Screen>;
  if (catalog.isError && !catalog.data) {
    return (
      <Screen>
        <ErrorState title={t('common.testsUnavailable')} error={catalog.error} onRetry={catalog.refetch} />
      </Screen>
    );
  }

  const offer = catalog.data.activeOffer;
  const header = (
    <View style={styles.header}>
      <SearchField
        ref={searchRef}
        value={query}
        onChangeText={setQuery}
        placeholder={t('tests.searchPlaceholder')}
        accessibilityLabel={t('home.searchTests')}
      />
      {categories.length > 1 ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
          <Chip label={t('tests.all')} selected={!category} onPress={() => setCategory(null)} />
          {categories.map(item => (
            <Chip key={item.key} label={item.label} selected={category === item.key} onPress={() => setCategory(category === item.key ? null : item.key)} />
          ))}
        </ScrollView>
      ) : null}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
        <ArrowUpDown color={colors.textMuted} size={16} style={styles.sortIcon} />
        {SORT_OPTIONS.map(option => (
          <Chip key={option.value} label={option.label} selected={sort === option.value} onPress={() => setSort(option.value)} />
        ))}
      </ScrollView>
      {offer ? (
        <View style={styles.offer}>
          <Sparkles color={colors.warningText} size={16} />
          <AppText variant="small" color="warningText" style={styles.flex}>
            {offer.name} {t('tests.offerLive')}
          </AppText>
        </View>
      ) : null}
      {visiblePackages.length > 0 ? (
        <View style={styles.packages} onLayout={event => { packageLayout.current.section = event.nativeEvent.layout.y + spacing.lg; scrollToHighlight(); }}>
          <AppText variant="heading">{t('packages.sectionTitle')}</AppText>
          <AppText variant="small" color="textSecondary">
            {t('packages.sectionHelp')}{offer ? ` ${t('packages.festivalNote')}` : ''}
          </AppText>
          {visiblePackages.map(pkg => (
            <PackageCard
              key={pkg.id}
              pkg={pkg}
              highlighted={pkg.id === highlightId}
              onBook={onBookPackage}
              onLayout={event => { packageLayout.current.cards[pkg.id] = event.nativeEvent.layout.y; if (pkg.id === highlightId) scrollToHighlight(); }}
            />
          ))}
          <AppText variant="heading" style={styles.testsTitle}>{t('packages.testsTitle')}</AppText>
        </View>
      ) : null}
      <AppText variant="small" color="textMuted" accessibilityLiveRegion="polite">
        {visible.length} {visible.length === 1 ? 'test' : 'tests'}
      </AppText>
    </View>
  );

  return (
    <Screen padded={false} edges={[]}>
      <FlatList
        ref={listRef}
        data={visible}
        keyExtractor={test => test.id}
        renderItem={({ item }) => <TestCard test={item} inCart={cart.ids.includes(item.id)} onOpen={onOpen} onAdd={onAdd} />}
        extraData={cart.ids}
        ListHeaderComponent={header}
        ListEmptyComponent={visiblePackages.length > 0 ? null : (
          <View style={styles.empty}>
            <FlaskConical color={colors.textMuted} size={36} />
            <AppText variant="heading" align="center">
              {t('tests.emptyTitle')}
            </AppText>
            <AppText variant="body" color="textSecondary" align="center">
              {t('tests.emptyText')}
            </AppText>
          </View>
        )}
        contentContainerStyle={styles.list}
        refreshControl={<PullToRefresh refreshing={refreshing} onRefresh={onRefresh} />}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        initialNumToRender={6}
        windowSize={7}
      />
      <CartBar />
    </Screen>
  );
}

const styles = StyleSheet.create({
  list: { padding: spacing.lg, gap: spacing.md },
  header: { gap: spacing.md, marginBottom: spacing.xs },
  chips: { gap: spacing.sm, alignItems: 'center', paddingVertical: spacing.xxs },
  sortIcon: { marginRight: spacing.xxs },
  offer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    padding: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.warningBorder,
    backgroundColor: colors.warningSoft,
  },
  flex: { flex: 1 },
  packages: { gap: spacing.md },
  testsTitle: { marginTop: spacing.sm },
  empty: { alignItems: 'center', gap: spacing.md, paddingVertical: spacing.xxxl, paddingHorizontal: spacing.lg },
});
