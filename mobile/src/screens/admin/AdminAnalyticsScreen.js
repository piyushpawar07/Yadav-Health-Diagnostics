import { useAdminData } from '../../api/admin';
import { AppText } from '../../components/ui/AppText';
import { Card } from '../../components/ui/Card';
import { InlineAlert } from '../../components/ui/InlineAlert';
import { AdminPage, Results, money } from './AdminUI';

function Period({ row }) {
  return <Card><AppText variant="bodyStrong">{row.period}</AppText><AppText>Revenue: {money(row.revenue)} · Cost recorded: {money(row.cost)}</AppText><AppText color="accent">{row.missingCosts ? 'Provisional profit' : 'Profit'}: {money(row.profit)}</AppText>{row.missingCosts > 0 && <AppText>{row.missingCosts} test costs unavailable</AppText>}</Card>;
}
export function AdminAnalyticsScreen() {
  const query = useAdminData('analytics'); const data = query.data;
  return <AdminPage query={query} title="Revenue & profit">
    {data && <><Card><AppText variant="subheading">{data.bookings} bookings · {data.patients} patients</AppText><AppText>{data.pending} pending · {data.completed} completed</AppText></Card>
      <InlineAlert tone="info" message="Revenue and profit count completed bookings only. Profit is calculated by the server from booking prices and recorded internal costs, floored at zero per booking as on the website. Missing historical costs are disclosed; those profit figures are provisional." />
      <AppText variant="subheading">Monthly · {data.year} (IST)</AppText>{data.monthly.map(row => <Period key={row.period} row={row} />)}
      <AppText variant="subheading">Annual totals</AppText>{data.yearly.length === 0 && <AppText>No completed bookings.</AppText>}{data.yearly.map(row => <Period key={row.period} row={row} />)}
      <AppText variant="subheading">Completed booking ledger</AppText><Results items={data.ledger}>{row => <Card key={row.id}><AppText>{row.patientName} · {row.date}</AppText><AppText>{row.id}</AppText><AppText>Revenue {money(row.revenue)} · Cost {money(row.cost)} · {row.missingCosts ? 'Provisional profit' : 'Profit'} {money(row.profit)}</AppText></Card>}</Results>
    </>}
  </AdminPage>;
}
