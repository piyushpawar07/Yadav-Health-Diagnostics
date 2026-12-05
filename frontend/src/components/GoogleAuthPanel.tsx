import React, { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { RefreshCw, AlertCircle, Info, Link2, UserPlus } from 'lucide-react';
import axiosClient from '../lib/axios';
import { apiErrorMessage } from '../lib/apiError';
import type { User } from '../types';

// Public OAuth Web client ID. It is not a secret; the secret never comes to the browser.
// The Google ID token is checked by our backend, which then issues our own session token.
export const GOOGLE_CLIENT_ID = String(import.meta.env.VITE_GOOGLE_SIGNIN_CLIENT_ID || '').trim();

declare global {
  interface Window { google?: any }
}

const GIS_SRC = 'https://accounts.google.com/gsi/client';
let gisLoader: Promise<void> | null = null;
// One initialize() for the whole page; the active panel receives the credential through this ref
let credentialHandler: ((credential: string) => void) | null = null;
let gisInitialized = false;

function loadGoogleIdentityServices(): Promise<void> {
  if (window.google?.accounts?.id) return Promise.resolve();
  if (gisLoader) return gisLoader;
  gisLoader = new Promise<void>((resolve, reject) => {
    const script = document.createElement('script');
    script.src = GIS_SRC;
    script.async = true;
    script.defer = true;
    script.onload = () => resolve();
    script.onerror = () => {
      gisLoader = null; // Allow a retry on the next render
      script.remove();
      reject(new Error('Google Identity Services failed to load'));
    };
    document.head.appendChild(script);
  });
  return gisLoader;
}

function ensureInitialized() {
  if (gisInitialized) return;
  window.google.accounts.id.initialize({
    client_id: GOOGLE_CLIENT_ID,
    callback: (response: { credential?: string }) => {
      if (response?.credential) credentialHandler?.(response.credential);
    },
    ux_mode: 'popup',
    auto_select: false,
    cancel_on_tap_outside: true,
  });
  gisInitialized = true;
}

// Call on logout so Google does not silently pick the same account next time
export function googleSignOutHint() {
  try {
    window.google?.accounts?.id?.disableAutoSelect();
  } catch {
    // Google script not loaded: nothing to do
  }
}

type Stage =
  | { type: 'button' }
  | { type: 'complete'; signupToken: string; profile: { name: string; email: string } }
  | { type: 'link'; linkToken: string; email: string };

interface GoogleAuthPanelProps {
  onSignedIn: (token: string, user: User) => void;
  onForgotPassword: (email: string) => void;
  // Lets the page hide its email/password form while a Google step is open
  onStepActiveChange?: (active: boolean) => void;
}

export default function GoogleAuthPanel({ onSignedIn, onForgotPassword, onStepActiveChange }: GoogleAuthPanelProps) {
  const { t, i18n } = useTranslation();
  const buttonRef = useRef<HTMLDivElement>(null);
  const [scriptState, setScriptState] = useState<'loading' | 'ready' | 'failed'>('loading');
  const [stage, setStage] = useState<Stage>({ type: 'button' });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');

  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [password, setPassword] = useState('');

  useEffect(() => {
    onStepActiveChange?.(stage.type !== 'button');
  }, [stage.type]);

  // Hand Google's credential to the backend. Nothing about the user is decided here.
  const handleCredential = async (credential: string) => {
    setBusy(true);
    setError('');
    setInfo('');
    try {
      const { data } = await axiosClient.post('/api/auth/google', { credential });
      if (data.status === 'signed_in') {
        onSignedIn(data.token, data.user);
      } else if (data.status === 'signup_required') {
        setPhone('');
        setAddress('');
        setStage({ type: 'complete', signupToken: data.signupToken, profile: data.profile });
      } else {
        setError(t('errors.GOOGLE_FAILED'));
      }
    } catch (err: any) {
      const body = err?.response?.data;
      if (err?.response?.status === 409 && body?.code === 'GOOGLE_LINK_REQUIRED') {
        setPassword('');
        setStage({ type: 'link', linkToken: body.linkToken, email: body.email });
      } else {
        setError(apiErrorMessage(err, t, 'errors.GOOGLE_FAILED'));
      }
    } finally {
      setBusy(false);
    }
  };

  const handlerRef = useRef(handleCredential);
  handlerRef.current = handleCredential;

  // Load Google's script and draw its button. Redrawn when the language changes, so the button text matches.
  useEffect(() => {
    if (!GOOGLE_CLIENT_ID || stage.type !== 'button') return;
    let cancelled = false;
    credentialHandler = (credential) => handlerRef.current(credential);

    loadGoogleIdentityServices()
      .then(() => {
        if (cancelled || !buttonRef.current) return;
        ensureInitialized();
        const width = Math.max(200, Math.min(400, buttonRef.current.offsetWidth || 320));
        buttonRef.current.innerHTML = '';
        window.google.accounts.id.renderButton(buttonRef.current, {
          type: 'standard',
          theme: 'filled_black',
          size: 'large',
          text: 'continue_with',
          shape: 'pill',
          logo_alignment: 'left',
          width,
          locale: i18n.language,
        });
        setScriptState('ready');
      })
      .catch(() => {
        if (!cancelled) setScriptState('failed');
      });

    return () => {
      cancelled = true;
    };
  }, [i18n.language, stage.type]);

  // Stop routing credentials here once this panel is gone
  useEffect(() => () => { credentialHandler = null; }, []);

  const cancelStep = () => {
    setStage({ type: 'button' });
    setError('');
    setInfo(t('google.cancelled'));
  };

  const submitComplete = async (e: React.FormEvent) => {
    e.preventDefault();
    if (stage.type !== 'complete') return;
    setBusy(true);
    setError('');
    try {
      const { data } = await axiosClient.post('/api/auth/google/complete', { signupToken: stage.signupToken, phone, address });
      onSignedIn(data.token, data.user);
    } catch (err: any) {
      if (err?.response?.data?.code === 'GOOGLE_TICKET_EXPIRED') setStage({ type: 'button' });
      setError(apiErrorMessage(err, t, 'errors.GOOGLE_FAILED'));
    } finally {
      setBusy(false);
    }
  };

  const submitLink = async (e: React.FormEvent) => {
    e.preventDefault();
    if (stage.type !== 'link') return;
    setBusy(true);
    setError('');
    try {
      const { data } = await axiosClient.post('/api/auth/google/link', { linkToken: stage.linkToken, password });
      onSignedIn(data.token, data.user);
    } catch (err: any) {
      if (err?.response?.data?.code === 'GOOGLE_TICKET_EXPIRED') setStage({ type: 'button' });
      setError(apiErrorMessage(err, t, 'errors.GOOGLE_FAILED'));
    } finally {
      setBusy(false);
    }
  };

  if (!GOOGLE_CLIENT_ID) {
    if (import.meta.env.DEV) console.info('[google] VITE_GOOGLE_SIGNIN_CLIENT_ID is not set, so the Google button is hidden.');
    return null;
  }

  const inputClass = 'w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-2.5 text-sm text-slate-200 focus:outline-none focus:border-emerald-500 transition-colors';
  const labelClass = 'block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1';

  const messages = (
    <>
      {error && (
        <div role="alert" className="p-3 bg-red-500/10 border border-red-500/20 rounded-xl text-red-400 text-xs flex items-start gap-2">
          <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}
      {info && !error && (
        <div role="status" className="p-3 bg-slate-950 border border-slate-800 rounded-xl text-slate-300 text-xs flex items-start gap-2">
          <Info className="h-4 w-4 shrink-0 mt-0.5" />
          <span>{info}</span>
        </div>
      )}
    </>
  );

  if (stage.type === 'complete') {
    return (
      <form onSubmit={submitComplete} className="space-y-4 text-slate-300" aria-busy={busy}>
        <div className="text-center space-y-1">
          <UserPlus className="h-8 w-8 text-emerald-400 mx-auto" />
          <h3 className="text-xl font-bold text-slate-100">{t('google.completeTitle')}</h3>
          <p className="text-sm text-slate-400 leading-relaxed">{t('google.completeText')}</p>
        </div>
        <div className="p-3 bg-slate-950 rounded-xl border border-slate-800 text-sm">
          <span className="text-slate-400">{t('google.signingUpAs')} </span>
          <span className="font-semibold text-slate-100 break-all">{stage.profile.name} ({stage.profile.email})</span>
        </div>
        {messages}
        <div>
          <label htmlFor="google-phone" className={labelClass}>{t('auth.contactPhone')}</label>
          <input id="google-phone" type="tel" inputMode="tel" autoComplete="tel" required value={phone} onChange={(e) => setPhone(e.target.value)} placeholder={t('auth.phonePlaceholder')} className={inputClass} />
        </div>
        <div>
          <label htmlFor="google-address" className={labelClass}>{t('auth.address')}</label>
          <input id="google-address" type="text" autoComplete="street-address" value={address} onChange={(e) => setAddress(e.target.value)} placeholder={t('auth.addressPlaceholder')} className={inputClass} />
        </div>
        <button type="submit" disabled={busy} className="w-full py-3 bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-slate-950 text-sm font-bold rounded-xl transition cursor-pointer inline-flex items-center justify-center gap-2">
          {busy && <RefreshCw className="h-4 w-4 animate-spin" />}
          {busy ? t('google.completing') : t('google.completeSubmit')}
        </button>
        <button type="button" onClick={cancelStep} disabled={busy} className="w-full py-2 text-sm text-slate-400 hover:text-slate-200 font-semibold cursor-pointer">
          {t('google.cancelFlow')}
        </button>
      </form>
    );
  }

  if (stage.type === 'link') {
    return (
      <form onSubmit={submitLink} className="space-y-4 text-slate-300" aria-busy={busy}>
        <div className="text-center space-y-1">
          <Link2 className="h-8 w-8 text-emerald-400 mx-auto" />
          <h3 className="text-xl font-bold text-slate-100">{t('google.linkTitle')}</h3>
          <p className="text-sm text-slate-400 leading-relaxed break-words">{t('google.linkText', { email: stage.email })}</p>
        </div>
        {messages}
        <div>
          <label htmlFor="google-link-password" className={labelClass}>{t('google.linkPassword')}</label>
          <input id="google-link-password" type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} className={inputClass} />
        </div>
        <button type="submit" disabled={busy} className="w-full py-3 bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-slate-950 text-sm font-bold rounded-xl transition cursor-pointer inline-flex items-center justify-center gap-2">
          {busy && <RefreshCw className="h-4 w-4 animate-spin" />}
          {busy ? t('google.linking') : t('google.linkSubmit')}
        </button>
        <button type="button" onClick={() => onForgotPassword(stage.email)} disabled={busy} className="w-full text-sm text-emerald-400 hover:underline font-semibold cursor-pointer">
          {t('google.linkForgot')}
        </button>
        <button type="button" onClick={cancelStep} disabled={busy} className="w-full py-2 text-sm text-slate-400 hover:text-slate-200 font-semibold cursor-pointer">
          {t('google.cancelFlow')}
        </button>
      </form>
    );
  }

  return (
    <div className="space-y-3">
      {messages}
      {busy && (
        <div role="status" className="flex items-center justify-center gap-2 py-3 text-sm text-slate-300 bg-slate-950 border border-slate-800 rounded-full">
          <RefreshCw className="h-4 w-4 animate-spin" />
          <span>{t('google.verifying')}</span>
        </div>
      )}
      {scriptState === 'failed' && (
        <p className="text-xs text-amber-300 text-center">{t('google.scriptFailed')}</p>
      )}
      {/* Google draws its own button here. Kept mounted (only hidden) so it is not lost while busy. */}
      <div className={`justify-center min-h-[44px] ${busy || scriptState === 'failed' ? 'hidden' : 'flex'}`}>
        <div ref={buttonRef} className="w-full max-w-[400px] flex justify-center" />
        {scriptState === 'loading' && <span className="sr-only">{t('common.loading')}</span>}
      </div>
      <div className="flex items-center gap-3 text-[11px] text-slate-500" aria-hidden="true">
        <span className="h-px flex-1 bg-slate-800" />
        <span>{t('google.orEmail')}</span>
        <span className="h-px flex-1 bg-slate-800" />
      </div>
    </div>
  );
}
