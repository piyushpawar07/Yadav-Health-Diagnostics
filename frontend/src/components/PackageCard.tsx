import React, { forwardRef } from 'react';
import { Package, FlaskConical, CalendarClock } from 'lucide-react';
import { PublicPackage } from '../types';
import { formatRupees } from './PriceTag';
import { useTranslation } from 'react-i18next';
import { formatDate } from '../lib/dates';

interface PackageCardProps {
  pkg: PublicPackage;
  highlighted?: boolean; // Opened from a home page poster
  onBook: (pkg: PublicPackage) => void;
}

// A health package in Search Tests. Every number comes from the server. Savings are always measured against
// the tests' regular prices, never against festival prices, so the card never claims the package is cheaper
// than buying the tests individually during an offer.
const PackageCard = forwardRef<HTMLDivElement, PackageCardProps>(({ pkg, highlighted = false, onBook }, ref) => {
  const { t, i18n } = useTranslation();
  const endsOn = formatDate(pkg.endsAt, i18n.language, { day: 'numeric', month: 'short', year: 'numeric' });

  return (
    <div
      ref={ref}
      id={`package-${pkg.id}`}
      className={`bg-slate-900 border rounded-2xl p-5 flex flex-col gap-4 transition-all duration-500 ${
        highlighted ? 'border-amber-400 ring-4 ring-amber-400/25 shadow-xl shadow-amber-500/10' : 'border-slate-800 hover:border-emerald-500/40'
      }`}
    >
      <div className="space-y-1.5">
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-extrabold uppercase tracking-wider bg-amber-500/15 text-amber-300 border border-amber-500/25">
          <Package className="h-3 w-3" /> {t('packages.badge')}
        </span>
        <h3 className="text-lg font-extrabold text-slate-100 break-words">{pkg.name}</h3>
        {pkg.description && <p className="text-sm text-slate-400 break-words">{pkg.description}</p>}
      </div>

      <div>
        <p className="text-[11px] uppercase font-bold tracking-wider text-slate-500 mb-1.5">{t('packages.includes', { count: pkg.tests.length })}</p>
        <ul className="space-y-1 text-sm text-slate-300">
          {pkg.tests.map(test => (
            <li key={test.id} className="flex items-start gap-2">
              <FlaskConical className="h-3.5 w-3.5 text-slate-500 shrink-0 mt-0.5" />
              <span className="break-words">{test.testName}</span>
            </li>
          ))}
        </ul>
      </div>

      <div className="mt-auto space-y-3 pt-3 border-t border-slate-850">
        <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
          <span className="text-2xl font-black font-mono text-emerald-400">{formatRupees(pkg.packagePrice)}</span>
          <span className="text-sm text-slate-500">
            {t('packages.regular')} <span className="line-through font-mono">{formatRupees(pkg.regularTotal)}</span>
          </span>
        </div>
        {pkg.savings > 0 && (
          <p className="text-sm font-semibold text-amber-300">{t('packages.save', { amount: formatRupees(pkg.savings) })}</p>
        )}
        <p className="text-[11px] text-slate-500 flex items-center gap-1.5">
          <CalendarClock className="h-3.5 w-3.5" /> {t('packages.validUntil', { date: endsOn })}
        </p>
        <button
          type="button"
          onClick={() => onBook(pkg)}
          className="w-full py-2.5 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-extrabold text-sm rounded-xl transition cursor-pointer"
        >
          {t('packages.book')}
        </button>
      </div>
    </div>
  );
});

PackageCard.displayName = 'PackageCard';
export default PackageCard;
