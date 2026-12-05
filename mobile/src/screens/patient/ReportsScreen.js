import { useIsFocused } from '@react-navigation/native';
import { FileText } from 'lucide-react-native';
import { useCallback, useMemo } from 'react';
import { FlatList, StyleSheet, View } from 'react-native';
import { useMyBookings } from '../../api/bookings';
import { useMyReports } from '../../api/reports';
import { useAuth } from '../../auth/AuthProvider';
import { ErrorState } from '../../components/feedback/ErrorState';
import { LoadingState } from '../../components/feedback/LoadingState';
import { SignInPrompt } from '../../components/feedback/SignInPrompt';
import { ReportCard } from '../../components/reports/ReportCard';
import { AppText } from '../../components/ui/AppText';
import { PullToRefresh } from '../../components/ui/PullToRefresh';
import { Screen } from '../../components/ui/Screen';
import { usePullToRefresh } from '../../hooks/usePullToRefresh';
import { useReportActions } from '../../reports/useReportActions';
import { colors, spacing } from '../../theme';
import { useTranslation } from '../../i18n';

function ReportList() {
  const { t } = useTranslation();
  const isFocused = useIsFocused();
  const reports = useMyReports({ subscribed: isFocused });
  // Only to show which booking each report belongs to; already cached when the patient saw My Bookings
  const bookings = useMyBookings({ subscribed: isFocused });
  const actions = useReportActions();
  const { refetch } = reports;
  const { refreshing, onRefresh } = usePullToRefresh(refetch);
  const bookingsById = useMemo(() => new Map((bookings.data ?? []).map(booking => [booking.id, booking])), [bookings.data]);

  const renderItem = useCallback(
    ({ item }) => (
      <ReportCard
        report={item}
        booking={bookingsById.get(item.bookingId)}
        busyAction={actions.busyActionFor(item.id)}
        onOpen={actions.open}
        onSave={actions.save}
        onShare={actions.share}
      />
    ),
    [bookingsById, actions]
  );

  if (reports.isPending) return <LoadingState message={t('reports.loading')} />;
  if (reports.isError && !reports.data) return <ErrorState title={t('reports.unavailable')} error={reports.error} onRetry={refetch} />;

  return (
    <FlatList
      data={reports.data}
      keyExtractor={report => report.id}
      renderItem={renderItem}
      ListHeaderComponent={
        <View style={styles.header}>
          <AppText variant="title">{t('reports.title')}</AppText>
          <AppText variant="small" color="textSecondary">
            {t('reports.hint')}
          </AppText>
        </View>
      }
      ListEmptyComponent={
        <View style={styles.empty}>
          <FileText color={colors.textMuted} size={36} />
          <AppText variant="heading" align="center">
            {t('reports.emptyTitle')}
          </AppText>
          <AppText variant="body" color="textSecondary" align="center">
            {t('reports.emptyText')}
          </AppText>
        </View>
      }
      contentContainerStyle={styles.list}
      refreshControl={<PullToRefresh refreshing={refreshing} onRefresh={onRefresh} />}
    />
  );
}

// The website's "My Bio-Reports"
export function ReportsScreen() {
  const { t } = useTranslation();
  const { isSignedIn } = useAuth();
  return (
    <Screen padded={false} edges={[]}>
      {isSignedIn ? (
        <ReportList />
      ) : (
        <SignInPrompt icon={FileText} title={t('reports.myReports')} description={t('reports.signInText')} />
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  list: { padding: spacing.lg, gap: spacing.md },
  header: { gap: spacing.xs, marginBottom: spacing.xs },
  empty: { alignItems: 'center', gap: spacing.md, paddingVertical: spacing.xxxl },
});
