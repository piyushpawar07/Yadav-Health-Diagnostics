import React from 'react';
import { Languages } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { setAppLanguage, SUPPORTED_LANGUAGES, AppLanguage } from '../i18n';

interface LanguageSwitcherProps {
  className?: string;
  // 'compact' fits the desktop navbar; 'full' is wider for the mobile menu
  variant?: 'compact' | 'full';
}

// Two-option toggle. Each option is labelled in its own language, so a reader of either
// language can find theirs without understanding the current one.
export default function LanguageSwitcher({ className = '', variant = 'compact' }: LanguageSwitcherProps) {
  const { t, i18n } = useTranslation();
  const current = (i18n.resolvedLanguage || i18n.language) as AppLanguage;

  return (
    <div
      role="group"
      aria-label={t('language.switchTo')}
      className={`inline-flex items-center gap-1 rounded-xl border border-slate-800 bg-slate-900/60 p-1 ${variant === 'full' ? 'w-full' : ''} ${className}`}
    >
      <Languages className="h-4 w-4 text-slate-400 mx-1 shrink-0" aria-hidden="true" />
      {SUPPORTED_LANGUAGES.map((lng) => {
        const active = current === lng;
        return (
          <button
            key={lng}
            type="button"
            lang={lng}
            aria-pressed={active}
            onClick={() => setAppLanguage(lng)}
            className={`min-h-[32px] px-2.5 rounded-lg text-xs font-bold transition cursor-pointer ${variant === 'full' ? 'flex-1' : ''} ${
              active
                ? 'bg-emerald-500 text-slate-950'
                : 'text-slate-300 hover:text-emerald-300 hover:bg-slate-800'
            }`}
          >
            {t(`language.${lng}`)}
          </button>
        );
      })}
    </div>
  );
}
