import { useRef, useState } from 'react';
import { Alert, RefreshControl, View } from 'react-native';
import { ErrorState } from '../../components/feedback/ErrorState';
import { LoadingState } from '../../components/feedback/LoadingState';
import { AppText } from '../../components/ui/AppText';
import { Button } from '../../components/ui/Button';
import { Chip } from '../../components/ui/Chip';
import { InlineAlert } from '../../components/ui/InlineAlert';
import { Screen } from '../../components/ui/Screen';
import { translate, useTranslation } from '../../i18n';

export const money = n => `₹${Number(n).toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;
export const matches = (query, ...values) => values.join(' ').toLowerCase().includes(query.trim().toLowerCase());
// labelFor turns a filter value into the text shown on its chip; the value itself (e.g. 'All') never changes
export function Choices({ values, value, onChange, labelFor = v => v.replaceAll('_', ' ') }) {
  return <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>{values.map(v => <Chip key={v} label={labelFor(v)} selected={v === value} onPress={() => onChange(v)} />)}</View>;
}
export function AdminPage({ query, title, children }) {
  if (query.isPending) return <Screen><LoadingState /></Screen>;
  if (!query.data) return <Screen><ErrorState error={query.error} onRetry={query.refetch} /></Screen>;
  return <Screen scroll keyboard refreshControl={<RefreshControl refreshing={query.isRefetching} onRefresh={query.refetch} />}>
    <AppText variant="title">{title}</AppText>
    {query.isError && <InlineAlert tone="error" message={query.error.message} />}{children}
  </Screen>;
}
export function useAction() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(null);
  const lock = useRef(false);
  const run = async (fn, message = translate('admin.ui.saved')) => {
    if (lock.current) return;
    lock.current = true; setBusy(true); setError(null); setSuccess(null);
    try { const result = await fn(); if (result !== false) setSuccess(message); } catch (e) { setError(e.message); }
    finally { lock.current = false; setBusy(false); }
  };
  return { busy, run, feedback: <>{error && <InlineAlert tone="error" message={error} />}{success && <InlineAlert tone="success" message={success} />}</> };
}
export function confirm(title, message, action) {
  Alert.alert(title, message, [{ text: translate('admin.ui.keep'), style: 'cancel' }, { text: translate('admin.ui.confirm'), style: 'destructive', onPress: action }]);
}
export function Results({ items, children }) {
  const { t } = useTranslation();
  const [limit, setLimit] = useState(25);
  return <>{items.length === 0 && <AppText>{t('admin.ui.noResults')}</AppText>}{items.slice(0, limit).map(children)}{items.length > limit && <Button title={t('admin.ui.showMore')} variant="secondary" onPress={() => setLimit(n => n + 25)} />}</>;
}
