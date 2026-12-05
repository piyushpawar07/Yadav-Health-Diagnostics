import { ShieldCheck } from 'lucide-react-native';
import { useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useAuth } from '../../auth/AuthProvider';
import { Button } from '../../components/ui/Button';
import { InlineAlert } from '../../components/ui/InlineAlert';
import { Screen } from '../../components/ui/Screen';
import { TextField } from '../../components/ui/TextField';
import { colors, radius } from '../../theme';
import { staffSignInSchema, validate } from '../../validation/auth';
import { AuthIntro } from './AuthIntro';
import { useTranslation } from '../../i18n';

// Lab staff sign in. It sends portal "admin"; the backend refuses patient accounts here and admin
// accounts on the patient screen, so this screen gives no extra access by itself.
export function StaffLoginScreen({ navigation }) {
  const { t } = useTranslation();
  const { signIn } = useAuth();
  const passwordRef = useRef(null);
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  const submit = async () => {
    if (submitting) return;
    setFormError(null);
    const result = validate(staffSignInSchema, { identifier, password });
    setErrors(result.errors);
    if (!result.ok) return;

    setSubmitting(true);
    try {
      await signIn({ identifier: result.data.identifier, password: result.data.password, portal: 'admin' });
    } catch (error) {
      setFormError(error.message);
      setSubmitting(false);
    }
  };

  return (
    <Screen scroll keyboard>
      <AuthIntro
        title={t('auth.staffTitle')}
        subtitle={t('auth.staffText')}
        icon={
          <View style={styles.icon}>
            <ShieldCheck color={colors.accent} size={28} />
          </View>
        }
      />

      <TextField
        label={t('auth.staffEmail')}
        value={identifier}
        onChangeText={setIdentifier}
        error={errors.identifier}
        keyboardType="email-address"
        autoCapitalize="none"
        autoComplete="email"
        autoCorrect={false}
        returnKeyType="next"
        onSubmitEditing={() => passwordRef.current?.focus()}
        submitBehavior="submit"
      />
      <TextField
        ref={passwordRef}
        label={t('common.password')}
        value={password}
        onChangeText={setPassword}
        error={errors.password}
        secure
        autoCapitalize="none"
        autoComplete="current-password"
        returnKeyType="go"
        onSubmitEditing={submit}
      />

      <Button
        title={t('common.forgotPassword')}
        variant="ghost"
        onPress={() => navigation.navigate('ForgotPassword')}
        style={styles.forgot}
        compact
      />

      {formError ? <InlineAlert tone="error" message={formError} /> : null}

      <Button title={t('auth.staffSubmit')} onPress={submit} loading={submitting} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  icon: {
    width: 52,
    height: 52,
    borderRadius: radius.lg,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.accentSoft,
    borderWidth: 1,
    borderColor: colors.accentBorder,
  },
  forgot: { alignSelf: 'flex-end', marginTop: -12 },
});
