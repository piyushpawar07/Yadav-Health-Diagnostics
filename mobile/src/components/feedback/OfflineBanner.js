import { useNetInfo } from '@react-native-community/netinfo';
import { WifiOff } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';
import { colors, spacing } from '../../theme';
import { AppText } from '../ui/AppText';
import { useTranslation } from '../../i18n';

// Shown at the top of a screen while the phone has no network connection
export function OfflineBanner() {
  const { t } = useTranslation();
  const { isConnected } = useNetInfo();
  // isConnected is null while Android is still checking; only a definite "no" shows the banner
  if (isConnected !== false) return null;

  return (
    <View style={styles.banner} accessibilityRole="alert" accessibilityLiveRegion="polite">
      <WifiOff color={colors.warningText} size={16} />
      <AppText variant="small" color="warningText">
        {t('feedback.offline')}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    backgroundColor: colors.warningSoft,
    borderBottomWidth: 1,
    borderBottomColor: colors.warningBorder,
  },
});
