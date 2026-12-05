import { useAdminData } from '../../api/admin';
import { AppText } from '../../components/ui/AppText';
import { Card } from '../../components/ui/Card';
import { InlineAlert } from '../../components/ui/InlineAlert';
import { useTranslation } from '../../i18n';
import { AdminPage, Results, money } from './AdminUI';

const profitKey = row => (row.missingCosts ? 'admin.analytics.provisionalProfit' : 'admin.analytics.profit');
function Period({ row }) {
  const { t } = useTranslation();
  return <Card><AppText variant="bodyStrong">{row.period}</AppText><AppText>{t('admin.analytics.revenueCost', { revenue: money(row.revenue), cost: money(row.cost) })}</AppText><AppText color="accent">{t(profitKey(row), { amount: money(row.profit) })}</AppText>{row.missingCosts > 0 && <AppText>{t('admin.analytics.missingCosts', { count: row.missingCosts })}</AppText>}</Card>;
}
export function AdminAnalyticsScreen() {
  const { t } = useTranslation();
  const query = useAdminData('analytics'); const data = query.data;
  return <AdminPage query={query} title={t('admin.analytics.title')}>
    {data && <><Card><AppText variant="subheading">{t('admin.ui.summary', { bookings: data.bookings, patients: data.patients })}</AppText><AppText>{t('admin.ui.progress', { pending: data.pending, completed: data.completed })}</AppText></Card>
      <InlineAlert tone="info" message={t('admin.analytics.info')} />
      <AppText variant="subheading">{t('admin.analytics.monthly', { year: data.year })}</AppText>{data.monthly.map(row => <Period key={row.period} row={row} />)}
      <AppText variant="subheading">{t('admin.analytics.annual')}</AppText>{data.yearly.length === 0 && <AppText>{t('admin.analytics.noCompleted')}</AppText>}{data.yearly.map(row => <Period key={row.period} row={row} />)}
      <AppText variant="subheading">{t('admin.analytics.ledger')}</AppText><Results items={data.ledger}>{row => <Card key={row.id}><AppText>{row.patientName} · {row.date}</AppText><AppText>{row.id}</AppText><AppText>{t('admin.analytics.ledgerRow', { revenue: money(row.revenue), cost: money(row.cost) })} · {t(profitKey(row), { amount: money(row.profit) })}</AppText></Card>}</Results>
    </>}
  </AdminPage>;
}
