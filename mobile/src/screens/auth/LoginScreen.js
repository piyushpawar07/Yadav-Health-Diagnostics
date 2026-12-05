import { useCallback, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useAuth } from '../../auth/AuthProvider';
import { GoogleSignInPanel } from '../../components/auth/GoogleSignInPanel';
import { AppText } from '../../components/ui/AppText';
import { Button } from '../../components/ui/Button';
import { InlineAlert } from '../../components/ui/InlineAlert';
import { Screen } from '../../components/ui/Screen';
import { SegmentedControl } from '../../components/ui/SegmentedControl';
import { TextField } from '../../components/ui/TextField';
import { spacing } from '../../theme';
import { signInSchema, validate } from '../../validation/auth';
import { AuthIntro } from './AuthIntro';
import { useTranslation } from '../../i18n';

// Patient sign in with email or mobile number, like the website. After sign in the app switches
// to the patient screens by itself, because the navigator follows the signed-in user.
export function LoginScreen({ navigation }) {
  const { t } = useTranslation();
  const methods = [
    { value: 'email', label: t('auth.emailMethod') },
    { value: 'phone', label: t('common.mobileNumber') },
  ];
  const { signIn } = useAuth();
  const passwordRef = useRef(null);
  const [method, setMethod] = useState('email');
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  // While a Google step (add mobile number / confirm password) is open, the email form is hidden
  const [googleStep, setGoogleStep] = useState(false);
  const forgotPassword = useCallback(email => navigation.navigate('ForgotPassword', { email }), [navigation]);

  const changeMethod = value => {
    setMethod(value);
    setIdentifier('');
    setErrors({});
    setFormError(null);
  };

  const submit = async () => {
    if (submitting) return;
    setFormError(null);
    const result = validate(signInSchema, { method, identifier, password });
    setErrors(result.errors);
    if (!result.ok) return;

    setSubmitting(true);
    try {
      await signIn({ identifier: result.data.identifier, password: result.data.password, portal: 'patient' });
    } catch (error) {
      setFormError(error.message);
      setSubmitting(false);
    }
  };

  return (
    <Screen scroll keyboard>
      <AuthIntro title={t('auth.welcome')} subtitle={t('auth.welcomeText')} />

      <GoogleSignInPanel onForgotPassword={forgotPassword} onStepChange={setGoogleStep} />

      {googleStep ? null : (
        <>
          <SegmentedControl options={methods} value={method} onChange={changeMethod} accessibilityLabel={t('auth.signInWith')} />

          {method === 'email' ? (
            <TextField
              key="email"
              label={t('common.emailAddress')}
              value={identifier}
              onChangeText={setIdentifier}
              error={errors.identifier}
              placeholder="you@example.com"
              keyboardType="email-address"
              autoCapitalize="none"
              autoComplete="email"
              autoCorrect={false}
              returnKeyType="next"
              onSubmitEditing={() => passwordRef.current?.focus()}
              submitBehavior="submit"
            />
          ) : (
            <TextField
              key="phone"
              label={t('common.mobileNumber')}
              value={identifier}
              onChangeText={setIdentifier}
              error={errors.identifier}
              placeholder={t('common.mobilePlaceholder')}
              keyboardType="phone-pad"
              autoComplete="tel"
              returnKeyType="next"
              onSubmitEditing={() => passwordRef.current?.focus()}
              submitBehavior="submit"
            />
          )}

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

          <Button title={t('common.signIn')} onPress={submit} loading={submitting} />

          <View style={styles.footer}>
            <AppText variant="body" color="textSecondary">
              {t('auth.newHere')}
            </AppText>
            <Button title={t('common.createAnAccount')} variant="ghost" onPress={() => navigation.navigate('Register')} compact />
          </View>
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  forgot: { alignSelf: 'flex-end', marginTop: -spacing.sm },
  footer: { alignItems: 'center', gap: spacing.xxs, marginTop: spacing.sm },
});
