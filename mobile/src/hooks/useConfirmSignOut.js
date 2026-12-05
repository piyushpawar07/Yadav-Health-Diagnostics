import { useCallback } from 'react';
import { Alert } from 'react-native';
import { useAuth } from '../auth/AuthProvider';
import { translate } from '../i18n';

// Asks before signing out, so a stray tap does not end the session
export function useConfirmSignOut() {
  const { signOut } = useAuth();
  return useCallback(() => {
    Alert.alert(translate('account.signOutTitle'), translate('account.signOutText'), [
      { text: translate('common.cancel'), style: 'cancel' },
      { text: translate('common.signOut'), style: 'destructive', onPress: () => signOut() },
    ]);
  }, [signOut]);
}
