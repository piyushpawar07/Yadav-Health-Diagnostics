import React from 'react';
import { FlaskConical, Clock, Heart, ShoppingCart, Check } from 'lucide-react';
import { BloodTest } from '../types';
import PriceTag from './PriceTag';
import { useTranslation } from 'react-i18next';
import { categoryText, specimenText } from '../lib/testCatalog';

interface TestCardProps {
  key?: React.Key;
  test: BloodTest;
  onAddToCart: (test: BloodTest) => void;
  isAddedToCart: boolean;
  onViewDetails: (test: BloodTest) => void;
}

export default function TestCard({ test, onAddToCart, isAddedToCart, onViewDetails }: TestCardProps) {
  const { t } = useTranslation();
  return (
    <div className="bg-slate-900/60 border border-slate-800/80 rounded-2xl p-5 hover:border-emerald-500/30 transition-all duration-300 flex flex-col justify-between group shadow-lg shadow-black/10">
      <div>
        <div className="flex justify-between items-start gap-2 mb-3">
          <span className="px-2.5 py-1 bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 rounded-full text-[10px] font-bold uppercase tracking-wider">
            {categoryText(test, t)}
          </span>
          <span className="text-slate-500 text-xs font-mono flex items-center gap-1.5 bg-slate-950/30 px-2 py-0.5 rounded-md border border-slate-900">
            <Clock className="h-3 w-3 text-slate-400" /> {test.reportTime}
          </span>
        </div>

        <h3 className="font-extrabold text-lg text-slate-100 group-hover:text-emerald-400 transition-colors duration-250 leading-snug">
          {test.testName}
        </h3>

        <p className="text-slate-400 text-xs mt-2 line-clamp-2 leading-relaxed">
          {test.description}
        </p>

        <div className="mt-4 space-y-2 border-t border-slate-850 pt-3">
          <div className="flex items-center gap-2 text-[11px] text-slate-400">
            <span className="font-semibold text-slate-500">{t('testCard.specimen')}</span>
            <span className="bg-slate-950/40 text-slate-300 px-2 py-0.5 rounded border border-slate-900/60 font-mono">
              {specimenText(test, t)}
            </span>
          </div>
          {test.preparationInstructions && (
            <div className="text-[11px] text-slate-400 line-clamp-1">
              <span className="font-semibold text-slate-500">{t('testCard.preparation')}</span> {test.preparationInstructions}
            </div>
          )}
        </div>
      </div>

      <div className="mt-5 pt-4 border-t border-slate-850 flex flex-wrap items-center justify-between gap-3">
        <div>
          <span className="text-[11px] text-slate-500 uppercase tracking-wider block leading-none">{t('testCard.cost')}</span>
          <span className="inline-flex items-baseline mt-0.5">
            <PriceTag pricing={test.pricing} price={test.sellingPrice} />
          </span>
        </div>

        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => onViewDetails(test)}
            className="min-h-[36px] px-3 py-1.5 text-xs text-indigo-400 bg-indigo-500/5 hover:bg-indigo-500/10 border border-indigo-500/20 hover:border-indigo-400/30 rounded-xl transition-all font-medium"
          >
            {t('testCard.details')}
          </button>
          
          <button
            type="button"
            onClick={() => onAddToCart(test)}
            className={`min-h-[36px] px-3.5 py-1.5 text-xs rounded-xl transition-all flex items-center gap-1.5 font-bold whitespace-nowrap ${
              isAddedToCart
                ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/30 cursor-default'
                : 'bg-emerald-500 text-slate-950 hover:bg-emerald-400 active:scale-95'
            }`}
          >
            {isAddedToCart ? (
              <>
                <Check className="h-3.5 w-3.5 stroke-[3]" /> {t('testCard.added')}
              </>
            ) : (
              <>
                <ShoppingCart className="h-3.5 w-3.5" /> {t('testCard.book')}
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
