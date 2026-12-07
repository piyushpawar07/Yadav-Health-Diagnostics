import { Building2, ChevronRight, LogOut, Package, Users } from 'lucide-react-native';
import { Pressable, StyleSheet } from 'react-native';
import { useAuth } from '../../auth/AuthProvider';
import { AppInfo } from '../../components/ui/AppInfo';
import { AppText } from '../../components/ui/AppText';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { LanguageSwitcher } from '../../components/ui/LanguageSwitcher';
import { ProfileCard } from '../../components/ui/ProfileCard';
import { Screen } from '../../components/ui/Screen';
import { useConfirmSignOut } from '../../hooks/useConfirmSignOut';
import { translatedMap, useTranslation } from '../../i18n';
import { colors, MIN_TOUCH_SIZE, spacing } from '../../theme';

const LABELS = translatedMap({ AdminPackages: 'admin.packages.title', AdminLabSettings: 'admin.more.labSettings', AdminPatients: 'admin.more.patients' });
const LINKS = [
  { route: 'AdminPackages', icon: Package },
  { route: 'AdminLabSettings', icon: Building2 },
  { route: 'AdminPatients', icon: Users },
];

// The rest of the admin dashboard, the signed-in admin's details, and sign out
export function AdminMoreScreen({ navigation }) {
  const { t } = useTranslation();
  const { user } = useAuth();
  const confirmSignOut = useConfirmSignOut();

  return (
    <Screen scroll>
      <ProfileCard user={user} roleLabel={t('admin.more.role')} />

      <Card style={styles.list}>
        {LINKS.map(({ route, icon: Icon }) => {
          const label = LABELS[route];
          return (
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
          );
        })}
      </Card>

      <LanguageSwitcher />

      <Button title={t('common.signOut')} variant="danger" icon={LogOut} onPress={confirmSignOut} />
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
