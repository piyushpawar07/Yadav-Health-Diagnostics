import { KeyRound } from 'lucide-react-native';
import { useState } from 'react';
import { KeyboardAvoidingView, Modal, Platform, Pressable, StyleSheet, View } from 'react-native';
import { colors, radius, spacing } from '../../theme';
import { AppText } from '../ui/AppText';
import { Button } from '../ui/Button';
import { TextField } from '../ui/TextField';

// The website's staff passcode box. This is only a hidden door, not security: the code is inside the app
// and anyone can read it from the APK. Admin access is protected by the admin password and the server's role check.
export function StaffGateModal({ visible, expectedCode, onUnlocked, onClose }) {
  const [code, setCode] = useState('');
  const [error, setError] = useState('');

  const close = () => {
    setCode('');
    setError('');
    onClose();
  };

  const submit = () => {
    if (code.trim() !== expectedCode) {
      setError('That code is not correct.');
      return;
    }
    setCode('');
    setError('');
    onUnlocked();
  };

  return (
    // onRequestClose handles Android's back button
    <Modal visible={visible} transparent animationType="fade" onRequestClose={close} statusBarTranslucent navigationBarTranslucent>
      <KeyboardAvoidingView style={styles.backdrop} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
        <Pressable style={StyleSheet.absoluteFill} onPress={close} accessibilityLabel="Close" />
        <View style={styles.sheet}>
          <View style={styles.heading}>
            <KeyRound color={colors.accent} size={20} />
            <AppText variant="heading">Staff access</AppText>
          </View>
          <TextField
            label="Staff code"
            value={code}
            onChangeText={value => {
              setCode(value);
              setError('');
            }}
            error={error}
            secure
            keyboardType="number-pad"
            autoFocus
            returnKeyType="go"
            onSubmitEditing={submit}
            importantForAutofill="no"
          />
          <View style={styles.actions}>
            <Button title="Cancel" variant="secondary" onPress={close} style={styles.action} compact />
            <Button title="Continue" onPress={submit} style={styles.action} compact />
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, justifyContent: 'center', padding: spacing.xxl, backgroundColor: colors.overlay },
  sheet: {
    gap: spacing.lg,
    padding: spacing.xl,
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  heading: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  actions: { flexDirection: 'row', gap: spacing.md },
  action: { flex: 1 },
});
