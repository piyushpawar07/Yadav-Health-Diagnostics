import { useCallback, useRef, useState } from 'react';
import { useAuth } from '../../auth/AuthProvider';
import { GoogleSignInPanel } from '../../components/auth/GoogleSignInPanel';
import { Button } from '../../components/ui/Button';
import { InlineAlert } from '../../components/ui/InlineAlert';
import { Screen } from '../../components/ui/Screen';
import { TextField } from '../../components/ui/TextField';
import { PASSWORD_HINT, registerSchema, validate } from '../../validation/auth';
import { AuthIntro } from './AuthIntro';
import { useTranslation } from '../../i18n';

const EMPTY = { name: '', email: '', phone: '', password: '', address: '' };

// Creates a patient account (the backend always gives new accounts the patient role) and signs in
export function RegisterScreen({ navigation }) {
  const { t } = useTranslation();
  const { register } = useAuth();
  const emailRef = useRef(null);
  const phoneRef = useRef(null);
  const passwordRef = useRef(null);
  const addressRef = useRef(null);
  const [values, setValues] = useState(EMPTY);
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [googleStep, setGoogleStep] = useState(false);
  const forgotPassword = useCallback(email => navigation.navigate('ForgotPassword', { email }), [navigation]);

  const field = name => ({
    value: values[name],
    error: errors[name],
    onChangeText: text => setValues(current => ({ ...current, [name]: text })),
  });

  const submit = async () => {
    if (submitting) return;
    setFormError(null);
    const result = validate(registerSchema, values);
    setErrors(result.errors);
    if (!result.ok) return;

    setSubmitting(true);
    try {
      await register(result.data);
    } catch (error) {
      setFormError(error.message);
      setSubmitting(false);
    }
  };

  return (
    <Screen scroll keyboard>
      <AuthIntro title={t('auth.registerTitle')} subtitle={t('auth.registerText')} />

      <GoogleSignInPanel onForgotPassword={forgotPassword} onStepChange={setGoogleStep} />

      {googleStep ? null : (
        <>
          <TextField
            label={t('auth.fullName')}
            {...field('name')}
            autoCapitalize="words"
            autoComplete="name"
            returnKeyType="next"
            onSubmitEditing={() => emailRef.current?.focus()}
            submitBehavior="submit"
          />
          <TextField
            ref={emailRef}
            label={t('common.emailAddress')}
            {...field('email')}
            placeholder="you@example.com"
            keyboardType="email-address"
            autoCapitalize="none"
            autoComplete="email"
            autoCorrect={false}
            returnKeyType="next"
            onSubmitEditing={() => phoneRef.current?.focus()}
            submitBehavior="submit"
          />
          <TextField
            ref={phoneRef}
            label={t('common.mobileNumber')}
            {...field('phone')}
            placeholder={t('common.mobilePlaceholder')}
            keyboardType="phone-pad"
            autoComplete="tel"
            returnKeyType="next"
            onSubmitEditing={() => passwordRef.current?.focus()}
            submitBehavior="submit"
          />
          <TextField
            ref={passwordRef}
            label={t('common.password')}
            {...field('password')}
            hint={t(PASSWORD_HINT)}
            secure
            autoCapitalize="none"
            autoComplete="new-password"
            returnKeyType="next"
            onSubmitEditing={() => addressRef.current?.focus()}
            submitBehavior="submit"
          />
          <TextField
            ref={addressRef}
            label={t('auth.addressOptional')}
            {...field('address')}
            placeholder={t('auth.addressPlaceholder')}
            autoComplete="street-address"
            multiline
          />

          {formError ? <InlineAlert tone="error" message={formError} /> : null}

          <Button title={t('auth.createAccount')} onPress={submit} loading={submitting} />
        </>
      )}
    </Screen>
  );
}
