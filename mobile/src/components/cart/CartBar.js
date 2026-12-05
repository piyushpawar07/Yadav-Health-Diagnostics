import { useNavigation } from '@react-navigation/native';
import { ShoppingCart } from 'lucide-react-native';
import { Pressable, StyleSheet, View } from 'react-native';
import { useCartDetails } from '../../cart/useCartDetails';
import { colors, MIN_TOUCH_SIZE, radius, spacing } from '../../theme';
import { formatRupees } from '../../utils/format';
import { AppText } from '../ui/AppText';
import { useTranslation } from '../../i18n';

// A bar under the test list while the cart has tests in it
export function CartBar() {
  const { t } = useTranslation();
  const navigation = useNavigation();
  const { cart, totals } = useCartDetails();
  if (cart.count === 0) return null;

  const label = t('cart.summary', { count: cart.count, total: formatRupees(totals.total) });
  return (
    <View style={styles.wrapper}>
      <Pressable
        onPress={() => navigation.navigate('Cart')}
        accessibilityRole="button"
        accessibilityLabel={t('cart.viewCartLabel', { label })}
        android_ripple={{ color: colors.ripple }}
        style={styles.bar}
      >
        <ShoppingCart color={colors.onPrimary} size={20} />
        <AppText variant="bodyStrong" style={[styles.text, styles.grow]} numberOfLines={1}>
          {label}
        </AppText>
        <AppText variant="button" style={styles.text}>
          {t('common.viewCart')}
        </AppText>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    borderTopWidth: 1,
    borderTopColor: colors.borderSubtle,
    backgroundColor: colors.background,
  },
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    minHeight: MIN_TOUCH_SIZE,
    paddingHorizontal: spacing.lg,
    borderRadius: radius.md,
    backgroundColor: colors.primary,
    overflow: 'hidden',
  },
  text: { color: colors.onPrimary },
  grow: { flex: 1 },
});
