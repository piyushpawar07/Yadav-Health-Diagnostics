import { useNavigation } from '@react-navigation/native';
import { LogIn } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';
import { colors, radius, spacing } from '../../theme';
import { AppText } from '../ui/AppText';
import { Button } from '../ui/Button';
import { useTranslation } from '../../i18n';

// Shown to visitors on sections that need an account, like "My Bookings" on the website
export function SignInPrompt({ icon: Icon = LogIn, title, description }) {
  const { t } = useTranslation();
  const navigation = useNavigation();
  return (
    <View style={styles.box}>
      <View style={styles.iconTile}>
        <Icon color={colors.accent} size={28} />
      </View>
      <AppText variant="title" align="center">
        {title}
      </AppText>
      <AppText variant="body" color="textSecondary" align="center">
        {description}
      </AppText>
      <View style={styles.actions}>
        <Button title={t('common.signIn')} onPress={() => navigation.navigate('Login')} />
        <Button title={t('common.createAnAccount')} variant="secondary" onPress={() => navigation.navigate('Register')} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  box: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: spacing.md, padding: spacing.xxl },
  iconTile: {
    width: 64,
    height: 64,
    borderRadius: radius.lg,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.accentSoft,
    borderWidth: 1,
    borderColor: colors.accentBorder,
  },
  actions: { alignSelf: 'stretch', gap: spacing.sm, marginTop: spacing.sm },
});
