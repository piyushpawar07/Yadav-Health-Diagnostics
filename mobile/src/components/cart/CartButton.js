import { useNavigation } from '@react-navigation/native';
import { ShoppingCart } from 'lucide-react-native';
import { Pressable, StyleSheet, View } from 'react-native';
import { useCart } from '../../cart/CartProvider';
import { colors, fontFamily, MIN_TOUCH_SIZE, radius } from '../../theme';
import { useTranslation } from '../../i18n';
import { AppText } from '../ui/AppText';

// The cart in the header, with the number of tests in it
export function CartButton() {
  const { t } = useTranslation();
  const navigation = useNavigation();
  const { count } = useCart();
  return (
    <Pressable
      onPress={() => navigation.navigate('Cart')}
      accessibilityRole="button"
      accessibilityLabel={count ? t('cart.button', { count }) : t('cart.buttonEmpty')}
      hitSlop={6}
      style={({ pressed }) => [styles.button, pressed && styles.pressed]}
    >
      <ShoppingCart color={colors.text} size={22} />
      {count > 0 ? (
        <View style={styles.badge}>
          <AppText style={styles.badgeText}>{count > 99 ? '99+' : count}</AppText>
        </View>
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: { width: MIN_TOUCH_SIZE, height: MIN_TOUCH_SIZE, alignItems: 'center', justifyContent: 'center', marginRight: 4 },
  pressed: { opacity: 0.6 },
  badge: {
    position: 'absolute',
    top: 6,
    right: 4,
    minWidth: 18,
    height: 18,
    paddingHorizontal: 4,
    borderRadius: radius.full,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeText: { color: colors.onPrimary, fontFamily: fontFamily.bold, fontSize: 11, lineHeight: 13 },
});
