import React, { useEffect, useState } from 'react';
import { Package, Plus, Pencil, Trash2, Save, RefreshCw, AlertCircle, CheckCircle2, Upload, X, Power, Search } from 'lucide-react';
import { BloodTest, HealthPackage, PackageStatus } from '../types';
import axiosClient from '../lib/axios';
import {
  allocatePackageShares, getRegularTotal, validatePackageInput,
  PACKAGE_DESCRIPTION_MAX_LENGTH, PACKAGE_MAX_TESTS, PACKAGE_MIN_TESTS, PACKAGE_NAME_MAX_LENGTH, PackageIssue,
} from '../lib/packages';
import { compressPoster, dataUrlBytes, toLocalInput, POSTER_MAX_BYTES } from '../lib/posterImage';
import { formatRupees } from './PriceTag';
import { useTranslation } from 'react-i18next';
import { apiErrorMessage } from '../lib/apiError';

// Health packages: a fixed price for a set of tests. Separate from the festival offer, which this panel never changes.
// Every rule is checked again by the server; the checks here only give the admin quicker feedback.

interface AdminPackagesPanelProps {
  onPackagesChanged: () => void; // Reload the public catalogue shown elsewhere in the app
}

// A package as GET /api/admin/packages returns it
interface AdminPackage extends HealthPackage {
  status: PackageStatus;
  regularTotal: number;
  savings: number;
  tests: ({ id: string; testName: string; sellingPrice: number; basePrice: number; isActive: boolean; missing?: undefined } | { id: string; missing: true })[];
  issues: PackageIssue[];
  festivalWarning: { offerName: string; festivalTotal: number } | null;
}

const STATUS_STYLE: Record<PackageStatus, string> = {
  running: 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30',
  scheduled: 'bg-indigo-500/15 text-indigo-300 border-indigo-500/30',
  needs_attention: 'bg-rose-500/15 text-rose-300 border-rose-500/30',
  off: 'bg-slate-800 text-slate-400 border-slate-700',
  expired: 'bg-slate-800 text-slate-400 border-slate-700',
};

const emptyForm = { name: '', description: '', testIds: [] as string[], price: '', startsAt: '', endsAt: '', isActive: true };

export default function AdminPackagesPanel({ onPackagesChanged }: AdminPackagesPanelProps) {
  const { t } = useTranslation();
  const [packages, setPackages] = useState<AdminPackage[]>([]);
  const [tests, setTests] = useState<BloodTest[]>([]); // Every test, inactive ones included, with base prices
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // null: list only; 'new': creating; otherwise the ID of the package being edited
  const [editing, setEditing] = useState<string | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [testFilter, setTestFilter] = useState('');
  const [posterPreview, setPosterPreview] = useState<string | null>(null);
  const [posterDraft, setPosterDraft] = useState<string | null>(null); // New image waiting to be saved
  const [removePoster, setRemovePoster] = useState(false);

  const load = async () => {
    const [packagesRes, testsRes] = await Promise.all([axiosClient.get('/api/admin/packages'), axiosClient.get('/api/admin/tests')]);
    setPackages(packagesRes.data.packages);
    setTests(testsRes.data.tests);
  };

  useEffect(() => {
    (async () => {
      try {
        await load();
      } catch (err: any) {
        setNotice({ type: 'error', text: apiErrorMessage(err, t, 'packagePanel.loadFailed') });
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  // Release object URLs made for admin previews
  useEffect(() => () => {
    if (posterPreview?.startsWith('blob:')) URL.revokeObjectURL(posterPreview);
  }, [posterPreview]);

  const openForm = async (pkg: AdminPackage | null) => {
    setNotice(null);
    setEditing(pkg ? pkg.id : 'new');
    setForm(pkg
      ? { name: pkg.name, description: pkg.description, testIds: [...pkg.testIds], price: String(pkg.packagePrice), startsAt: toLocalInput(pkg.startsAt), endsAt: toLocalInput(pkg.endsAt), isActive: pkg.isActive }
      : emptyForm);
    setTestFilter('');
    setPosterDraft(null);
    setRemovePoster(false);
    setPosterPreview(null);
    if (pkg?.posterUpdatedAt) {
      try {
        const res = await axiosClient.get(`/api/admin/packages/${pkg.id}/poster`, { responseType: 'blob' });
        setPosterPreview(URL.createObjectURL(res.data));
      } catch {
        setPosterPreview(null);
      }
    }
  };

  const closeForm = () => {
    setEditing(null);
    setPosterDraft(null);
    setPosterPreview(null);
  };

  const toggleTest = (id: string) =>
    setForm(f => ({ ...f, testIds: f.testIds.includes(id) ? f.testIds.filter(x => x !== id) : [...f.testIds, id] }));

  const handlePosterFile = async (file: File | undefined) => {
    if (!file) return;
    setNotice(null);
    try {
      const dataUrl = await compressPoster(file);
      if (dataUrlBytes(dataUrl) > POSTER_MAX_BYTES) {
        setNotice({ type: 'error', text: t('offerPanel.posterTooLarge') });
        return;
      }
      setPosterDraft(dataUrl);
      setPosterPreview(dataUrl);
      setRemovePoster(false);
    } catch (err: any) {
      setNotice({ type: 'error', text: err.message === 'POSTER_UNREADABLE' ? t('offerPanel.posterUnreadable') : err.message });
    }
  };

  // ---------- Live figures for the form (preview only; the server recalculates on save and on booking) ----------
  const draftInput = {
    name: form.name,
    description: form.description,
    testIds: form.testIds,
    packagePrice: form.price.trim() === '' ? NaN : Number(form.price),
    startsAt: form.startsAt,
    endsAt: form.endsAt,
    isActive: form.isActive,
  };
  const selectedTests = form.testIds.map(id => tests.find(test => test.id === id)).filter(Boolean) as BloodTest[];
  const regularTotal = getRegularTotal(form.testIds, tests);
  const baseTotal = selectedTests.reduce((sum, test) => sum + (test.basePrice || 0), 0);
  const priceValid = Number.isInteger(draftInput.packagePrice) && draftInput.packagePrice >= 1;
  const shares = priceValid && regularTotal > 0 && selectedTests.length === form.testIds.length
    ? allocatePackageShares(draftInput.packagePrice, selectedTests.map(test => test.sellingPrice))
    : null;
  const filter = testFilter.trim().toLowerCase();
  const pickerTests = tests.filter(test =>
    form.testIds.includes(test.id) || (test.isActive && (!filter || test.testName.toLowerCase().includes(filter) || test.category?.toLowerCase().includes(filter))));

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setNotice(null);
    const result = validatePackageInput(draftInput, tests);
    if (result.ok === false) {
      setNotice({ type: 'error', text: t(`errors.PACKAGE_${result.code}`, { ...(result.params || {}), defaultValue: result.error }) });
      return;
    }

    setBusy(true);
    try {
      let saved: AdminPackage = editing === 'new'
        ? (await axiosClient.post('/api/admin/packages', result.pkg)).data.package
        : (await axiosClient.put(`/api/admin/packages/${editing}`, result.pkg)).data.package;
      if (posterDraft) {
        saved = (await axiosClient.put(`/api/admin/packages/${saved.id}/poster`, { image: posterDraft })).data.package;
      } else if (removePoster && saved.posterUpdatedAt) {
        saved = (await axiosClient.delete(`/api/admin/packages/${saved.id}/poster`)).data.package;
      }
      await load();
      closeForm();
      setNotice({ type: 'success', text: t('packagePanel.saved', { name: saved.name }) });
      onPackagesChanged();
    } catch (err: any) {
      // A package created before a failed poster upload is still listed after a reload
      await load().catch(() => {});
      setNotice({ type: 'error', text: apiErrorMessage(err, t, 'packagePanel.saveFailed') });
    } finally {
      setBusy(false);
    }
  };

  const handleToggle = async (pkg: AdminPackage) => {
    setBusy(true);
    setNotice(null);
    try {
      await axiosClient.put(`/api/admin/packages/${pkg.id}`, { isActive: !pkg.isActive });
      await load();
      setNotice({ type: 'success', text: t(pkg.isActive ? 'packagePanel.switchedOff' : 'packagePanel.switchedOn', { name: pkg.name }) });
      onPackagesChanged();
    } catch (err: any) {
      setNotice({ type: 'error', text: apiErrorMessage(err, t, 'packagePanel.saveFailed') });
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async (pkg: AdminPackage) => {
    if (!confirm(t('packagePanel.confirmDelete', { name: pkg.name }))) return;
    setBusy(true);
    setNotice(null);
    try {
      await axiosClient.delete(`/api/admin/packages/${pkg.id}`);
      if (editing === pkg.id) closeForm();
      await load();
      setNotice({ type: 'success', text: t('packagePanel.deleted', { name: pkg.name }) });
      onPackagesChanged();
    } catch (err: any) {
      setNotice({ type: 'error', text: apiErrorMessage(err, t, 'packagePanel.deleteFailed') });
    } finally {
      setBusy(false);
    }
  };

  const issueText = (issue: PackageIssue) =>
    issue.code === 'TEST_MISSING' ? t('packagePanel.issueTestMissing')
      : issue.code === 'TEST_INACTIVE' ? t('packagePanel.issueTestInactive', { name: issue.testName })
        : t('packagePanel.issuePriceNotLower', { price: formatRupees(issue.packagePrice), total: formatRupees(issue.regularTotal) });

  const formatDate = (iso: string) => new Date(iso).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });

  const inputClass = 'w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm text-slate-200 focus:outline-none focus:border-emerald-400';
  const labelClass = 'block text-[11px] font-bold uppercase tracking-widest text-slate-400 mb-1.5';

  if (loading) {
    return (
      <div className="bg-slate-900 border border-slate-800/80 rounded-2xl p-10 text-center text-slate-400 text-sm">
        <RefreshCw className="h-5 w-5 animate-spin mx-auto mb-2" /> {t('packagePanel.loading')}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="bg-slate-900 border border-slate-800/80 rounded-2xl p-6 shadow-xl space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
          <div>
            <h3 className="font-bold text-slate-200 text-sm flex items-center gap-1.5">
              <Package className="h-4 w-4 text-emerald-400" /> {t('packagePanel.title')}
            </h3>
            <p className="text-[11px] text-slate-400 mt-1 leading-relaxed max-w-2xl">{t('packagePanel.help')}</p>
          </div>
          {editing === null && (
            <button type="button" onClick={() => openForm(null)} disabled={busy} className="w-fit px-4 py-2 bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-slate-950 font-extrabold text-xs rounded-xl transition cursor-pointer inline-flex items-center gap-1.5">
              <Plus className="h-4 w-4" /> {t('packagePanel.add')}
            </button>
          )}
        </div>

        {notice && (
          <div role={notice.type === 'error' ? 'alert' : 'status'} className={`p-3 rounded-xl text-xs flex items-start gap-2 border ${
            notice.type === 'error' ? 'bg-rose-500/10 border-rose-500/20 text-rose-300' : 'bg-emerald-500/10 border-emerald-500/20 text-emerald-300'
          }`}>
            {notice.type === 'error' ? <AlertCircle className="h-4 w-4 shrink-0" /> : <CheckCircle2 className="h-4 w-4 shrink-0" />}
            <span>{notice.text}</span>
          </div>
        )}

        {/* ---------- List ---------- */}
        {editing === null && (packages.length === 0 ? (
          <p className="text-xs text-slate-500 py-6 text-center">{t('packagePanel.empty')}</p>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {packages.map(pkg => (
              <div key={pkg.id} className="border border-slate-800 rounded-xl p-4 bg-slate-950/40 space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="font-bold text-slate-100 text-sm break-words">{pkg.name}</p>
                    {pkg.description && <p className="text-[11px] text-slate-400 mt-0.5 break-words">{pkg.description}</p>}
                  </div>
                  <span className={`shrink-0 px-2.5 py-0.5 rounded-full border text-[10px] font-bold uppercase ${STATUS_STYLE[pkg.status]}`}>
                    {t(`packagePanel.status.${pkg.status}`)}
                  </span>
                </div>

                <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                  <span className="text-lg font-black font-mono text-emerald-400">{formatRupees(pkg.packagePrice)}</span>
                  <span className="text-xs text-slate-500 line-through font-mono">{formatRupees(pkg.regularTotal)}</span>
                  {pkg.savings > 0 && <span className="text-[11px] text-amber-300 font-semibold">{t('packagePanel.saves', { amount: formatRupees(pkg.savings) })}</span>}
                </div>

                <ul className="text-[11px] text-slate-300 space-y-0.5">
                  {pkg.tests.map(test => (
                    <li key={test.id} className="flex justify-between gap-2">
                      {test.missing ? (
                        <span className="text-rose-300">{t('packagePanel.deletedTest')}</span>
                      ) : (
                        <>
                          <span className={test.isActive ? '' : 'text-rose-300'}>{test.testName}{!test.isActive && ` (${t('packagePanel.inactive')})`}</span>
                          <span className="font-mono text-slate-500">{formatRupees(test.sellingPrice)}</span>
                        </>
                      )}
                    </li>
                  ))}
                </ul>

                <p className="text-[10px] text-slate-500">{t('packagePanel.period', { start: formatDate(pkg.startsAt), end: formatDate(pkg.endsAt) })}</p>
                {pkg.posterUpdatedAt && <p className="text-[10px] text-slate-500">{t('packagePanel.hasPoster')}</p>}

                {pkg.issues.length > 0 && (
                  <div role="alert" className="p-2.5 rounded-lg bg-rose-500/10 border border-rose-500/20 text-[11px] text-rose-300 space-y-1">
                    <p className="font-bold flex items-center gap-1"><AlertCircle className="h-3.5 w-3.5" /> {t('packagePanel.hiddenBecause')}</p>
                    {pkg.issues.map((issue, i) => <p key={i}>• {issueText(issue)}</p>)}
                  </div>
                )}
                {pkg.festivalWarning && (
                  <div className="p-2.5 rounded-lg bg-amber-500/10 border border-amber-500/20 text-[11px] text-amber-200 flex items-start gap-1.5">
                    <AlertCircle className="h-3.5 w-3.5 shrink-0 mt-0.5" />
                    <span>{t('packagePanel.festivalWarning', { offer: pkg.festivalWarning.offerName, total: formatRupees(pkg.festivalWarning.festivalTotal), price: formatRupees(pkg.packagePrice) })}</span>
                  </div>
                )}

                <div className="flex flex-wrap gap-2 pt-1">
                  <button type="button" disabled={busy} onClick={() => openForm(pkg)} className="px-3 py-1.5 rounded-lg border border-slate-700 text-slate-200 hover:border-emerald-400 disabled:opacity-50 text-[11px] font-bold cursor-pointer inline-flex items-center gap-1">
                    <Pencil className="h-3.5 w-3.5" /> {t('packagePanel.edit')}
                  </button>
                  <button type="button" disabled={busy} onClick={() => handleToggle(pkg)} aria-pressed={pkg.isActive} className="px-3 py-1.5 rounded-lg border border-slate-700 text-slate-200 hover:border-emerald-400 disabled:opacity-50 text-[11px] font-bold cursor-pointer inline-flex items-center gap-1">
                    <Power className="h-3.5 w-3.5" /> {pkg.isActive ? t('packagePanel.switchOff') : t('packagePanel.switchOn')}
                  </button>
                  <button type="button" disabled={busy} onClick={() => handleDelete(pkg)} className="px-3 py-1.5 rounded-lg border border-rose-500/30 text-rose-300 hover:bg-rose-500/10 disabled:opacity-50 text-[11px] font-bold cursor-pointer inline-flex items-center gap-1">
                    <Trash2 className="h-3.5 w-3.5" /> {t('packagePanel.delete')}
                  </button>
                </div>
              </div>
            ))}
          </div>
        ))}

        {/* ---------- Create / edit form ---------- */}
        {editing !== null && (
          <form onSubmit={handleSave} className="space-y-6 border-t border-slate-850 pt-5">
            <h4 className="font-bold text-slate-200 text-sm">{editing === 'new' ? t('packagePanel.newTitle') : t('packagePanel.editTitle')}</h4>

            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
              <div className="md:col-span-2">
                <label className={labelClass} htmlFor="package-name">{t('packagePanel.name')}</label>
                <input id="package-name" value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} placeholder={t('packagePanel.namePlaceholder')} maxLength={PACKAGE_NAME_MAX_LENGTH} className={inputClass} />
              </div>
              <div className="md:col-span-2">
                <label className={labelClass} htmlFor="package-price">{t('packagePanel.price')}</label>
                <input id="package-price" type="number" min={1} step={1} value={form.price} onChange={e => setForm({ ...form, price: e.target.value })} placeholder={t('packagePanel.pricePlaceholder')} className={inputClass} />
              </div>
              <div className="md:col-span-4">
                <label className={labelClass} htmlFor="package-description">{t('packagePanel.description')}</label>
                <textarea id="package-description" rows={2} value={form.description} onChange={e => setForm({ ...form, description: e.target.value })} placeholder={t('packagePanel.descriptionPlaceholder')} maxLength={PACKAGE_DESCRIPTION_MAX_LENGTH} className={inputClass} />
              </div>
              <div className="md:col-span-2">
                <label className={labelClass} htmlFor="package-start">{t('packagePanel.starts')}</label>
                <input id="package-start" type="datetime-local" value={form.startsAt} onChange={e => setForm({ ...form, startsAt: e.target.value })} className={inputClass} />
              </div>
              <div className="md:col-span-2">
                <label className={labelClass} htmlFor="package-end">{t('packagePanel.ends')}</label>
                <input id="package-end" type="datetime-local" value={form.endsAt} onChange={e => setForm({ ...form, endsAt: e.target.value })} className={inputClass} />
              </div>
              <label className="md:col-span-4 inline-flex items-center gap-2 text-xs text-slate-300 cursor-pointer w-fit">
                <input type="checkbox" checked={form.isActive} onChange={e => setForm({ ...form, isActive: e.target.checked })} className="accent-emerald-500 h-4 w-4" />
                {t('packagePanel.active')}
              </label>
            </div>

            {/* Test picker */}
            <div>
              <p className={labelClass}>{t('packagePanel.tests', { min: PACKAGE_MIN_TESTS, max: PACKAGE_MAX_TESTS })}</p>
              <div className="relative mb-2 max-w-sm">
                <Search className="h-3.5 w-3.5 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
                <input value={testFilter} onChange={e => setTestFilter(e.target.value)} placeholder={t('packagePanel.searchTests')} aria-label={t('packagePanel.searchTests')} className={`${inputClass} pl-8`} />
              </div>
              <div className="border border-slate-850 rounded-xl max-h-72 overflow-y-auto divide-y divide-slate-850">
                {pickerTests.length === 0 && <p className="p-3 text-xs text-slate-500">{t('packagePanel.noTestsMatch')}</p>}
                {pickerTests.map(test => (
                  <label key={test.id} className="flex items-center gap-3 p-2.5 text-xs cursor-pointer hover:bg-slate-850/30">
                    <input type="checkbox" checked={form.testIds.includes(test.id)} onChange={() => toggleTest(test.id)} className="accent-emerald-500 h-4 w-4 shrink-0" />
                    <span className={`flex-1 ${test.isActive ? 'text-slate-200' : 'text-rose-300'}`}>
                      {test.testName}{!test.isActive && ` (${t('packagePanel.inactiveRemove')})`}
                    </span>
                    <span className="font-mono text-slate-400">{formatRupees(test.sellingPrice)}</span>
                  </label>
                ))}
                {form.testIds.filter(id => !tests.some(test => test.id === id)).map(id => (
                  <label key={id} className="flex items-center gap-3 p-2.5 text-xs cursor-pointer">
                    <input type="checkbox" checked onChange={() => toggleTest(id)} className="accent-emerald-500 h-4 w-4 shrink-0" />
                    <span className="flex-1 text-rose-300">{t('packagePanel.deletedTestRemove')}</span>
                  </label>
                ))}
              </div>
            </div>

            {/* Live summary */}
            <div className="border border-slate-850 rounded-xl p-4 bg-slate-950/40 space-y-3">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                <div><p className="text-slate-500">{t('packagePanel.selected')}</p><p className="font-bold text-slate-200">{form.testIds.length}</p></div>
                <div><p className="text-slate-500">{t('packagePanel.regularTotal')}</p><p className="font-bold font-mono text-slate-200">{formatRupees(regularTotal)}</p></div>
                <div><p className="text-slate-500">{t('packagePanel.packagePrice')}</p><p className="font-bold font-mono text-emerald-400">{priceValid ? formatRupees(draftInput.packagePrice) : '-'}</p></div>
                <div><p className="text-slate-500">{t('packagePanel.patientSaves')}</p><p className="font-bold font-mono text-amber-300">{priceValid && draftInput.packagePrice < regularTotal ? formatRupees(regularTotal - draftInput.packagePrice) : '-'}</p></div>
              </div>
              {priceValid && regularTotal > 0 && draftInput.packagePrice >= regularTotal && (
                <p className="text-xs text-rose-300 flex items-center gap-1.5"><AlertCircle className="h-4 w-4 shrink-0" /> {t('errors.PACKAGE_PRICE_NOT_LOWER', { regularTotal })}</p>
              )}
              {priceValid && baseTotal > 0 && draftInput.packagePrice < baseTotal && (
                <p className="text-xs text-amber-300 flex items-center gap-1.5"><AlertCircle className="h-4 w-4 shrink-0" /> {t('packagePanel.belowCost', { total: formatRupees(baseTotal) })}</p>
              )}
              {shares && (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-[11px] min-w-[420px]">
                    <thead className="text-slate-500 uppercase tracking-wider text-[10px]">
                      <tr><th className="py-1.5">{t('packagePanel.colTest')}</th><th className="py-1.5">{t('packagePanel.colRegular')}</th><th className="py-1.5">{t('packagePanel.colShare')}</th></tr>
                    </thead>
                    <tbody className="divide-y divide-slate-850">
                      {selectedTests.map((test, i) => (
                        <tr key={test.id}>
                          <td className="py-1.5 text-slate-300">{test.testName}</td>
                          <td className="py-1.5 font-mono text-slate-400">{formatRupees(test.sellingPrice)}</td>
                          <td className="py-1.5 font-mono text-emerald-400">{formatRupees(shares[i])}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  <p className="text-[10px] text-slate-500 mt-1.5">{t('packagePanel.shareHelp')}</p>
                </div>
              )}
            </div>

            {/* Poster */}
            <div>
              <p className={labelClass}>{t('packagePanel.poster')}</p>
              <div className="flex flex-col sm:flex-row gap-4 items-start">
                {posterPreview && !removePoster ? (
                  <img src={posterPreview} alt={t('packagePanel.posterAlt')} className="w-full sm:w-72 rounded-xl border border-slate-800 object-contain bg-slate-950" />
                ) : (
                  <p className="text-xs text-slate-500">{t('packagePanel.noPoster')}</p>
                )}
                <div className="flex flex-wrap gap-2">
                  <label className="px-3 py-2 rounded-xl border border-slate-700 bg-slate-950 text-slate-200 text-xs font-bold cursor-pointer inline-flex items-center gap-1.5 hover:border-emerald-400">
                    <Upload className="h-3.5 w-3.5" /> {posterPreview && !removePoster ? t('offerPanel.replacePoster') : t('offerPanel.choosePoster')}
                    <input type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={e => { handlePosterFile(e.target.files?.[0]); e.target.value = ''; }} />
                  </label>
                  {posterPreview && !removePoster && (
                    <button type="button" onClick={() => { setRemovePoster(true); setPosterDraft(null); }} className="px-3 py-2 rounded-xl border border-rose-500/30 text-rose-300 text-xs font-bold cursor-pointer inline-flex items-center gap-1.5">
                      <Trash2 className="h-3.5 w-3.5" /> {t('offerPanel.removePoster')}
                    </button>
                  )}
                </div>
              </div>
              <p className="text-[11px] text-slate-500 mt-2">{t('packagePanel.posterHelp')}</p>
            </div>

            <div className="flex flex-col sm:flex-row gap-3 border-t border-slate-850 pt-5">
              <button type="submit" disabled={busy} className="px-5 py-2.5 bg-emerald-500 hover:bg-emerald-400 disabled:bg-slate-800 disabled:text-slate-500 text-slate-950 font-extrabold text-sm rounded-xl transition cursor-pointer inline-flex items-center justify-center gap-2">
                {busy ? <RefreshCw className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                {busy ? t('packagePanel.saving') : t('packagePanel.save')}
              </button>
              <button type="button" disabled={busy} onClick={closeForm} className="px-5 py-2.5 border border-slate-700 text-slate-300 hover:bg-slate-800 disabled:opacity-50 font-bold text-sm rounded-xl transition cursor-pointer inline-flex items-center justify-center gap-2">
                <X className="h-4 w-4" /> {t('packagePanel.cancel')}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
