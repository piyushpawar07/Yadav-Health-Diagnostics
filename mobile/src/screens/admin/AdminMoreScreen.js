import { Building2, ChevronRight, LogOut, Users } from 'lucide-react-native';
import { Pressable, StyleSheet } from 'react-native';
import { useAuth } from '../../auth/AuthProvider';
import { AppInfo } from '../../components/ui/AppInfo';
import { AppText } from '../../components/ui/AppText';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { ProfileCard } from '../../components/ui/ProfileCard';
import { Screen } from '../../components/ui/Screen';
import { useConfirmSignOut } from '../../hooks/useConfirmSignOut';
import { colors, MIN_TOUCH_SIZE, spacing } from '../../theme';

const LINKS = [
  { route: 'AdminLabSettings', label: 'Lab settings', icon: Building2 },
  { route: 'AdminPatients', label: 'Patients', icon: Users },
];

// The rest of the admin dashboard, the signed-in admin's details, and sign out
export function AdminMoreScreen({ navigation }) {
  const { user } = useAuth();
  const confirmSignOut = useConfirmSignOut();

  return (
    <Screen scroll>
      <ProfileCard user={user} roleLabel="Lab administrator" />

      <Card style={styles.list}>
        {LINKS.map(({ route, label, icon: Icon }) => (
          <Pressable
            key={route}
            onPress={() => navigation.navigate(route)}
            android_ripple={{ color: colors.ripple }}
            accessibilityRole="button"
            accessibilityLabel={label}
            style={styles.link}
          >
            <Icon color={colors.accent} size={20} />
            <AppText variant="bodyStrong" style={styles.linkText}>
              {label}
            </AppText>
            <ChevronRight color={colors.textMuted} size={20} />
          </Pressable>
        ))}
      </Card>

      <Button title="Sign out" variant="danger" icon={LogOut} onPress={confirmSignOut} />
      <AppInfo />
    </Screen>
  );
}

const styles = StyleSheet.create({
  list: { padding: 0, gap: 0, overflow: 'hidden' },
  link: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    minHeight: MIN_TOUCH_SIZE + 8,
    paddingHorizontal: spacing.lg,
  },
  linkText: { flex: 1 },
});
