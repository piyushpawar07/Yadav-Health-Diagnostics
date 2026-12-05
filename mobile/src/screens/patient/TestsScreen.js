import { ArrowUpDown, FlaskConical, Sparkles } from 'lucide-react-native';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { FlatList, ScrollView, StyleSheet, View } from 'react-native';
import { useCatalog } from '../../api/catalog';
import { useCart } from '../../cart/CartProvider';
import { filterTests, getCategories, SORT_OPTIONS, sortTests } from '../../catalog/catalog';
import { CartBar } from '../../components/cart/CartBar';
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
  const searchRef = useRef(null);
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
  }
  const focusSearch = route.params?.focusSearch;
  useEffect(() => {
    if (focusSearch) searchRef.current?.focus();
  }, [nonce, focusSearch]);

  const tests = catalog.data?.tests;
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
            <Chip key={item} label={item} selected={category === item} onPress={() => setCategory(category === item ? null : item)} />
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
      <AppText variant="small" color="textMuted" accessibilityLiveRegion="polite">
        {visible.length} {visible.length === 1 ? 'test' : 'tests'}
      </AppText>
    </View>
  );

  return (
    <Screen padded={false} edges={[]}>
      <FlatList
        data={visible}
        keyExtractor={test => test.id}
        renderItem={({ item }) => <TestCard test={item} inCart={cart.ids.includes(item.id)} onOpen={onOpen} onAdd={onAdd} />}
        extraData={cart.ids}
        ListHeaderComponent={header}
        ListEmptyComponent={
          <View style={styles.empty}>
            <FlaskConical color={colors.textMuted} size={36} />
            <AppText variant="heading" align="center">
              {t('tests.emptyTitle')}
            </AppText>
            <AppText variant="body" color="textSecondary" align="center">
              {t('tests.emptyText')}
            </AppText>
          </View>
        }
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
  empty: { alignItems: 'center', gap: spacing.md, paddingVertical: spacing.xxxl, paddingHorizontal: spacing.lg },
});
