import React, { useState } from 'react';
import { Package, ArrowRight } from 'lucide-react';
import { PublicPackage } from '../types';
import axiosClient from '../lib/axios';
import { formatRupees } from './PriceTag';
import { useTranslation } from 'react-i18next';

interface PackagePosterRowProps {
  packages: PublicPackage[]; // Running packages only (the server sends no others)
  onOpen: (packageId: string) => void; // Opens Search Tests with this package highlighted
}

// Home page: every running package in one horizontally scrolling row below the festival banner.
// A package without a poster gets a text card of the same size, so all running packages can be found here.
export default function PackagePosterRow({ packages, onOpen }: PackagePosterRowProps) {
  const { t } = useTranslation();
  if (packages.length === 0) return null;

  return (
    <section aria-label={t('packages.rowTitle')} className="space-y-3">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-lg font-extrabold text-slate-100 flex items-center gap-2">
          <Package className="h-5 w-5 text-amber-300" /> {t('packages.rowTitle')}
        </h2>
        {packages.length > 1 && <span className="text-[11px] text-slate-500 hidden sm:block">{t('packages.scrollHint')}</span>}
      </div>
      <div className="flex gap-4 overflow-x-auto snap-x snap-mandatory pb-2 -mx-1 px-1">
        {packages.map(pkg => <PosterCard key={pkg.id} pkg={pkg} onOpen={onOpen} single={packages.length === 1} />)}
      </div>
    </section>
  );
}

interface PosterCardProps {
  pkg: PublicPackage;
  onOpen: (id: string) => void;
  single: boolean;
}

const PosterCard: React.FC<PosterCardProps> = ({ pkg, onOpen, single }) => {
  const { t } = useTranslation();
  const [posterFailed, setPosterFailed] = useState(false);
  const posterSrc = pkg.posterUrl ? `${axiosClient.defaults.baseURL || ''}${pkg.posterUrl}` : null;
  const showPoster = posterSrc && !posterFailed;

  return (
    <button
      type="button"
      onClick={() => onOpen(pkg.id)}
      aria-label={t('packages.openAria', { name: pkg.name, price: formatRupees(pkg.packagePrice) })}
      className={`snap-start shrink-0 text-left rounded-2xl overflow-hidden border border-amber-500/30 bg-slate-900/60 hover:border-amber-400 transition cursor-pointer shadow-lg ${
        single ? 'w-full' : 'w-[85%] sm:w-[420px]'
      }`}
    >
      <div className="relative h-44 sm:h-52 overflow-hidden bg-slate-950">
        {showPoster ? (
          // Any poster shape fits: the whole poster stays visible, with a blurred copy filling the sides
          <>
            <img src={posterSrc} alt="" aria-hidden="true" className="absolute inset-0 h-full w-full object-cover scale-110 blur-2xl opacity-60" />
            <img src={posterSrc} alt={t('packages.posterAlt', { name: pkg.name })} onError={() => setPosterFailed(true)} className="relative h-full w-full object-contain" />
          </>
        ) : (
          <div className="h-full w-full bg-gradient-to-br from-emerald-500/20 via-slate-900 to-amber-500/15 flex flex-col justify-center p-6">
            <Package className="h-8 w-8 text-amber-300 mb-2" />
            <p className="text-xl font-extrabold text-slate-100 break-words line-clamp-2">{pkg.name}</p>
            <p className="text-sm text-slate-400 mt-1">{t('packages.includes', { count: pkg.tests.length })}</p>
          </div>
        )}
      </div>
      <div className="p-3.5 flex items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="font-bold text-sm text-slate-100 truncate">{pkg.name}</p>
          <p className="text-xs text-slate-400">
            <span className="font-mono font-bold text-emerald-400">{formatRupees(pkg.packagePrice)}</span>
            {pkg.savings > 0 && <span className="text-amber-300"> · {t('packages.save', { amount: formatRupees(pkg.savings) })}</span>}
          </p>
        </div>
        <span className="shrink-0 inline-flex items-center gap-1 text-xs font-bold text-amber-300">
          {t('packages.view')} <ArrowRight className="h-3.5 w-3.5" />
        </span>
      </div>
    </button>
  );
};
