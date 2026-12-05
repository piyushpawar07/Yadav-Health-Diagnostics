import { Mail, MapPin, Phone, UserRound } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';
import { colors, radius, spacing } from '../../theme';
import { AppText } from './AppText';
import { Card } from './Card';
import { InfoRow } from './InfoRow';
import { useTranslation } from '../../i18n';

// The signed-in person's details, as returned by the backend (/api/auth/me)
export function ProfileCard({ user, roleLabel }) {
  const { t } = useTranslation();
  return (
    <Card>
      <View style={styles.header}>
        <View style={styles.avatar}>
          <UserRound color={colors.accent} size={24} />
        </View>
        <View style={styles.names}>
          <AppText variant="heading">{user.name}</AppText>
          <AppText variant="overline" color="accent">
            {roleLabel}
          </AppText>
        </View>
      </View>
      <InfoRow icon={Mail} label={t('common.email')} value={user.email} />
      {user.phone ? <InfoRow icon={Phone} label={t('common.mobile')} value={user.phone} /> : null}
      {user.address ? <InfoRow icon={MapPin} label={t('common.address')} value={user.address} /> : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  avatar: {
    width: 48,
    height: 48,
    borderRadius: radius.full,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.accentSoft,
    borderWidth: 1,
    borderColor: colors.accentBorder,
  },
  names: { flex: 1, gap: spacing.xxs },
});
