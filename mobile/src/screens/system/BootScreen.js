import { LogOut } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';
import { useAuth } from '../../auth/AuthProvider';
import { LogoTile } from '../../components/brand/LogoTile';
import { Wordmark } from '../../components/brand/Wordmark';
import { ErrorState } from '../../components/feedback/ErrorState';
import { LoadingState } from '../../components/feedback/LoadingState';
import { Screen } from '../../components/ui/Screen';
import { spacing } from '../../theme';
import { useTranslation } from '../../i18n';

// Shown at start-up while the saved session is checked with the server, or if that check fails
export function BootScreen() {
  const { t } = useTranslation();
  const { status, error, retryRestore, signOut } = useAuth();

  return (
    <Screen edges={['top', 'bottom']}>
      <View style={styles.brand}>
        <LogoTile size={64} />
        <Wordmark size={24} />
      </View>
      {status === 'restoreFailed' ? (
        <ErrorState
          title={t('feedback.couldNotConnect')}
          error={error}
          onRetry={retryRestore}
          secondaryAction={{ title: t('common.signOut'), icon: LogOut, onPress: signOut }}
        />
      ) : (
        <LoadingState message={t('feedback.connecting')} />
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  brand: { alignItems: 'center', gap: spacing.md, marginTop: spacing.xxxl * 2 },
});
