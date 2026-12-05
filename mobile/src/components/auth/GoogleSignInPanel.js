import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useAuth } from '../../auth/AuthProvider';
import { getGoogleIdToken, isGoogleSignInAvailable } from '../../auth/googleAccount';
import { useTranslation } from '../../i18n';
import { colors, spacing } from '../../theme';
import { registerSchema, validate } from '../../validation/auth';
import { AppText } from '../ui/AppText';
import { Button } from '../ui/Button';
import { Card } from '../ui/Card';
import { InlineAlert } from '../ui/InlineAlert';
import { TextField } from '../ui/TextField';
import { GoogleLogo } from './GoogleLogo';

// The same mobile number and address checks as registration
const completeSchema = registerSchema.pick({ phone: true, address: true });

/**
 * "Continue with Google", the same steps as the website's panel (frontend/src/components/GoogleAuthPanel.tsx):
 * a known Google account signs in at once; a new one adds a mobile number first; an email that already
 * has an account confirms that account's password once to connect Google. Patients only: the backend
 * refuses staff accounts. Hidden when this build has no Google sign-in (Expo Go, or no client ID set).
 * @param {{ onForgotPassword: (email: string) => void, onStepChange?: (active: boolean) => void }} props
 */
export function GoogleSignInPanel({ onForgotPassword, onStepChange }) {
  const { t } = useTranslation();
  const { signInWithGoogle, completeGoogleSignup, linkGoogleAccount } = useAuth();
  const [available] = useState(isGoogleSignInAvailable);
  const [stage, setStage] = useState({ type: 'button' });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const [info, setInfo] = useState(null);
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [password, setPassword] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});

  useEffect(() => {
    onStepChange?.(stage.type !== 'button');
  }, [stage.type, onStepChange]);

  if (!available) return null;

  // Runs one step. Signing in replaces these screens, so busy is only reset when the step did not sign in.
  const run = async step => {
    if (busy) return;
    setBusy(true);
    setError(null);
    setInfo(null);
    try {
      await step();
    } catch (failure) {
      // An expired step must start again from the Google button
      if (failure.code === 'GOOGLE_TICKET_EXPIRED') setStage({ type: 'button' });
      setError(failure.message);
    }
    setBusy(false);
  };

  const start = () =>
    run(async () => {
      const credential = await getGoogleIdToken();
      if (!credential) {
        setInfo(t('google.cancelled'));
        return;
      }
      const reply = await signInWithGoogle(credential);
      if (reply.status === 'signup_required') {
        setPhone('');
        setAddress('');
        setFieldErrors({});
        setStage({ type: 'complete', signupToken: reply.signupToken, profile: reply.profile });
      } else if (reply.status === 'link_required') {
        setPassword('');
        setStage({ type: 'link', linkToken: reply.linkToken, email: reply.email });
      }
    });

  const complete = () => {
    const result = validate(completeSchema, { phone, address });
    setFieldErrors(result.errors);
    if (!result.ok) return;
    run(() => completeGoogleSignup({ signupToken: stage.signupToken, ...result.data }));
  };

  const link = () => {
    if (!password) {
      setFieldErrors({ password: t('validation.password') });
      return;
    }
    setFieldErrors({});
    run(() => linkGoogleAccount({ linkToken: stage.linkToken, password }));
  };

  const cancel = () => {
    setStage({ type: 'button' });
    setError(null);
    setInfo(t('google.cancelled'));
  };

  const alerts = (
    <>
      {error ? <InlineAlert tone="error" message={error} /> : null}
      {info ? <InlineAlert tone="info" message={info} /> : null}
    </>
  );

  if (stage.type === 'complete') {
    return (
      <Card>
        <AppText variant="heading">{t('google.completeTitle')}</AppText>
        <AppText color="textSecondary">{t('google.completeText')}</AppText>
        <AppText variant="small" color="textMuted">
          {t('google.signingUpAs')} {stage.profile.name} · {stage.profile.email}
        </AppText>
        <TextField
          label={t('common.mobileNumber')}
          value={phone}
          onChangeText={setPhone}
          error={fieldErrors.phone}
          placeholder={t('common.mobilePlaceholder')}
          keyboardType="phone-pad"
          autoComplete="tel"
        />
        <TextField
          label={t('auth.addressOptional')}
          value={address}
          onChangeText={setAddress}
          error={fieldErrors.address}
          placeholder={t('auth.addressPlaceholder')}
          autoComplete="street-address"
          multiline
        />
        {alerts}
        <Button title={t('google.completeSubmit')} onPress={complete} loading={busy} />
        <Button title={t('google.cancelFlow')} variant="ghost" onPress={cancel} disabled={busy} />
      </Card>
    );
  }

  if (stage.type === 'link') {
    return (
      <Card>
        <AppText variant="heading">{t('google.linkTitle')}</AppText>
        <AppText color="textSecondary">{t('google.linkText', { email: stage.email })}</AppText>
        <TextField
          label={t('google.linkPassword')}
          value={password}
          onChangeText={setPassword}
          error={fieldErrors.password}
          secure
          autoCapitalize="none"
          autoComplete="current-password"
          returnKeyType="go"
          onSubmitEditing={link}
        />
        {alerts}
        <Button title={t('google.linkSubmit')} onPress={link} loading={busy} />
        <Button title={t('google.linkForgot')} variant="ghost" onPress={() => onForgotPassword(stage.email)} disabled={busy} compact />
        <Button title={t('google.cancelFlow')} variant="ghost" onPress={cancel} disabled={busy} />
      </Card>
    );
  }

  return (
    <View style={styles.box}>
      <Button title={t('google.continue')} variant="secondary" icon={GoogleLogo} onPress={start} loading={busy} />
      {alerts}
      <View style={styles.divider} accessibilityRole="text">
        <View style={styles.line} />
        <AppText variant="small" color="textMuted">
          {t('google.orEmail')}
        </AppText>
        <View style={styles.line} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  box: { gap: spacing.md },
  divider: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  line: { flex: 1, height: StyleSheet.hairlineWidth, backgroundColor: colors.border },
});
