import { useNavigation } from '@react-navigation/native';
import { Building2, ChevronRight, CircleUser, LogOut, ShoppingCart } from 'lucide-react-native';
import { Pressable, StyleSheet } from 'react-native';
import { useAuth } from '../../auth/AuthProvider';
import { useCart } from '../../cart/CartProvider';
import { SignInPrompt } from '../../components/feedback/SignInPrompt';
import { AppInfo } from '../../components/ui/AppInfo';
import { AppText } from '../../components/ui/AppText';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { ProfileCard } from '../../components/ui/ProfileCard';
import { Screen } from '../../components/ui/Screen';
import { useConfirmSignOut } from '../../hooks/useConfirmSignOut';
import { colors, MIN_TOUCH_SIZE, spacing } from '../../theme';

function LinkRow({ icon: Icon, label, onPress }) {
  return (
    <Pressable onPress={onPress} android_ripple={{ color: colors.ripple }} accessibilityRole="button" accessibilityLabel={label} style={styles.link}>
      <Icon color={colors.accent} size={20} />
      <AppText variant="bodyStrong" style={styles.flex}>
        {label}
      </AppText>
      <ChevronRight color={colors.textMuted} size={20} />
    </Pressable>
  );
}

function Links() {
  const navigation = useNavigation();
  const { count } = useCart();
  return (
    <Card style={styles.links}>
      <LinkRow icon={ShoppingCart} label={count ? `Your cart (${count})` : 'Your cart'} onPress={() => navigation.navigate('Cart')} />
      <LinkRow icon={Building2} label="Lab address & contact" onPress={() => navigation.navigate('LabInfo')} />
    </Card>
  );
}

// Visitors see sign in and register; patients see their details and can sign out
export function AccountScreen() {
  const { user, isSignedIn } = useAuth();
  const confirmSignOut = useConfirmSignOut();

  if (!isSignedIn) {
    return (
      <Screen scroll>
        <SignInPrompt
          icon={CircleUser}
          title="Your account"
          description="Sign in or create an account to book tests, track bookings and get your reports."
        />
        <Links />
        <AppInfo />
      </Screen>
    );
  }

  return (
    <Screen scroll>
      <ProfileCard user={user} roleLabel="Patient" />
      <Links />
      <Button title="Sign out" variant="danger" icon={LogOut} onPress={confirmSignOut} />
      <AppInfo />
    </Screen>
  );
}

const styles = StyleSheet.create({
  links: { padding: 0, gap: 0, overflow: 'hidden' },
  link: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, minHeight: MIN_TOUCH_SIZE + 8, paddingHorizontal: spacing.lg },
  flex: { flex: 1 },
});
