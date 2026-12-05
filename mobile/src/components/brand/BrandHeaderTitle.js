import { useNavigation } from '@react-navigation/native';
import { Activity } from 'lucide-react-native';
import { useCallback, useState } from 'react';
import { Alert, Pressable, StyleSheet } from 'react-native';
import { useAuth } from '../../auth/AuthProvider';
import { config } from '../../config/env';
import { useStaffGate } from '../../hooks/useStaffGate';
import { colors, spacing } from '../../theme';
import { logger } from '../../utils/logger';
import { StaffGateModal } from './StaffGateModal';
import { Wordmark } from './Wordmark';
import { translate } from '../../i18n';

// The header brand, as on the website: pulse icon plus "Yadav Diagnostics".
// With staffGate, three quick taps open the staff entrance, exactly like tapping the website's logo.
export function BrandHeaderTitle({ staffGate = false }) {
  const navigation = useNavigation();
  const { isSignedIn } = useAuth();
  const [askingCode, setAskingCode] = useState(false);

  const openStaffSignIn = useCallback(() => {
    setAskingCode(false);
    if (isSignedIn) {
      Alert.alert(translate('auth.staffTitle'), translate('auth.staffSignOutFirst'));
      return;
    }
    navigation.navigate('StaffLogin');
  }, [isSignedIn, navigation]);

  const onUnlock = useCallback(() => {
    if (config.staffGateCode) {
      setAskingCode(true);
      return;
    }
    logger.warn('EXPO_PUBLIC_STAFF_GATE_CODE is not set, so the staff entrance opens without a code');
    openStaffSignIn();
  }, [openStaffSignIn]);

  const onTap = useStaffGate(onUnlock);

  return (
    <>
      <Pressable
        onPress={staffGate ? onTap : undefined}
        disabled={!staffGate}
        style={styles.row}
        accessibilityRole="header"
        accessibilityLabel="Yadav Diagnostics"
      >
        <Activity color={colors.brandSecondary} size={22} />
        <Wordmark />
      </Pressable>
      {staffGate ? (
        <StaffGateModal
          visible={askingCode}
          expectedCode={config.staffGateCode}
          onUnlocked={openStaffSignIn}
          onClose={() => setAskingCode(false)}
        />
      ) : null}
    </>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, minHeight: 44 },
});
