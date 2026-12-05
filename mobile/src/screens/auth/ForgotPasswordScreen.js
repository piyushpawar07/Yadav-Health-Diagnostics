import { useEffect, useRef, useState } from 'react';
import { requestPasswordReset } from '../../api/auth';
import { Button } from '../../components/ui/Button';
import { InlineAlert } from '../../components/ui/InlineAlert';
import { Screen } from '../../components/ui/Screen';
import { TextField } from '../../components/ui/TextField';
import { forgotPasswordSchema, validate } from '../../validation/auth';
import { AuthIntro } from './AuthIntro';
import { useTranslation } from '../../i18n';

// Asks the backend to email a reset link. The link opens the website, where the new password is set.
export function ForgotPasswordScreen({ navigation, route }) {
  const { t, i18n } = useTranslation();
  // The Google "connect your account" step opens this screen with the account's email filled in
  const [email, setEmail] = useState(route?.params?.email ?? '');
  const [error, setError] = useState(null);
  const [formError, setFormError] = useState(null);
  const [sentMessage, setSentMessage] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const sending = useRef(false);
  const [retryAt, setRetryAt] = useState(0);
  const [remaining, setRemaining] = useState(0);

  useEffect(() => {
    if (!retryAt) return undefined;
    const update = () => {
      const seconds = Math.max(0, Math.ceil((retryAt - Date.now()) / 1000));
      setRemaining(seconds);
      if (seconds === 0) setRetryAt(0);
    };
    update();
    const timer = setInterval(update, 1000);
    return () => clearInterval(timer);
  }, [retryAt]);

  const submit = async () => {
    if (sending.current || Date.now() < retryAt) return;
    setFormError(null);
    const result = validate(forgotPasswordSchema, { email });
    setError(result.errors.email);
    if (!result.ok) return;

    sending.current = true;
    setSubmitting(true);
    try {
      setSentMessage(await requestPasswordReset(result.data.email));
    } catch (requestError) {
      setFormError(requestError.message);
      if (requestError.retryAfterSeconds) {
        setRemaining(requestError.retryAfterSeconds);
        setRetryAt(Date.now() + requestError.retryAfterSeconds * 1000);
      }
    } finally {
      sending.current = false;
      setSubmitting(false);
    }
  };

  return (
    <Screen scroll keyboard>
      <AuthIntro title={t('auth.resetTitle')} subtitle={t('auth.resetText')} />

      {sentMessage ? (
        <>
          <InlineAlert tone="success" title={t('auth.checkEmail')} message={i18n.language === 'en' ? sentMessage : t('auth.forgotSent')} />
          <InlineAlert tone="info" message={t('auth.openLink')} />
          <Button title={t('auth.backToSignIn')} onPress={() => navigation.goBack()} />
        </>
      ) : (
        <>
          <TextField
            label={t('common.emailAddress')}
            value={email}
            onChangeText={value => { setEmail(value); setRetryAt(0); setRemaining(0); setFormError(null); }}
            error={error}
            placeholder="you@example.com"
            keyboardType="email-address"
            autoCapitalize="none"
            autoComplete="email"
            autoCorrect={false}
            returnKeyType="send"
            onSubmitEditing={submit}
          />
          {formError ? <InlineAlert tone="error" message={formError} /> : null}
          <Button title={remaining > 0 ? t('auth.tryAgainIn', { time: `${Math.floor(remaining / 60)}:${String(remaining % 60).padStart(2, '0')}` }) : t('auth.sendLink')} onPress={submit} loading={submitting} disabled={remaining > 0} />
        </>
      )}
    </Screen>
  );
}
