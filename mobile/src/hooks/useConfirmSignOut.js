import { useCallback } from 'react';
import { Alert } from 'react-native';
import { useAuth } from '../auth/AuthProvider';

// Asks before signing out, so a stray tap does not end the session
export function useConfirmSignOut() {
  const { signOut } = useAuth();
  return useCallback(() => {
    Alert.alert('Sign out?', 'You will need to sign in again to see your account.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Sign out', style: 'destructive', onPress: () => signOut() },
    ]);
  }, [signOut]);
}
