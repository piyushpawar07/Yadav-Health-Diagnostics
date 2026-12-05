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

function ReportList() {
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

  if (reports.isPending) return <LoadingState message="Loading your reports…" />;
  if (reports.isError && !reports.data) return <ErrorState title="Reports unavailable" error={reports.error} onRetry={refetch} />;

  return (
    <FlatList
      data={reports.data}
      keyExtractor={report => report.id}
      renderItem={renderItem}
      ListHeaderComponent={
        <View style={styles.header}>
          <AppText variant="title">Your Health Reports</AppText>
          <AppText variant="small" color="textSecondary">
            {"Reports open in your phone's PDF or image viewer. Use Save to keep a copy in a folder you choose."}
          </AppText>
        </View>
      }
      ListEmptyComponent={
        <View style={styles.empty}>
          <FileText color={colors.textMuted} size={36} />
          <AppText variant="heading" align="center">
            No Bio-Reports Published
          </AppText>
          <AppText variant="body" color="textSecondary" align="center">
            When our clinical pathologists compile and digitize your specimens, files will appear here.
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
  const { isSignedIn } = useAuth();
  return (
    <Screen padded={false} edges={[]}>
      {isSignedIn ? (
        <ReportList />
      ) : (
        <SignInPrompt icon={FileText} title="My reports" description="Sign in to see the lab reports for your tests." />
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  list: { padding: spacing.lg, gap: spacing.md },
  header: { gap: spacing.xs, marginBottom: spacing.xs },
  empty: { alignItems: 'center', gap: spacing.md, paddingVertical: spacing.xxxl },
});
