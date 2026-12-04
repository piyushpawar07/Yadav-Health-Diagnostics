import { useIsFocused } from '@react-navigation/native';
import { CalendarDays, FlaskConical } from 'lucide-react-native';
import { useCallback } from 'react';
import { FlatList, StyleSheet, View } from 'react-native';
import { useMyBookings } from '../../api/bookings';
import { useAuth } from '../../auth/AuthProvider';
import { BookingCard } from '../../components/bookings/BookingCard';
import { ErrorState } from '../../components/feedback/ErrorState';
import { LoadingState } from '../../components/feedback/LoadingState';
import { SignInPrompt } from '../../components/feedback/SignInPrompt';
import { AppText } from '../../components/ui/AppText';
import { Button } from '../../components/ui/Button';
import { PullToRefresh } from '../../components/ui/PullToRefresh';
import { Screen } from '../../components/ui/Screen';
import { usePullToRefresh } from '../../hooks/usePullToRefresh';
import { colors, spacing } from '../../theme';

function BookingList({ navigation }) {
  // Checked again while this screen is open, so status changes made by the lab show up
  const isFocused = useIsFocused();
  const bookings = useMyBookings({ subscribed: isFocused });
  const { refreshing, onRefresh } = usePullToRefresh(bookings.refetch);
  const onOpen = useCallback(booking => navigation.navigate('BookingDetails', { bookingId: booking.id }), [navigation]);

  if (bookings.isPending) return <LoadingState message="Loading your bookings…" />;
  if (bookings.isError && !bookings.data) return <ErrorState title="Bookings unavailable" error={bookings.error} onRetry={bookings.refetch} />;

  return (
    <FlatList
      data={bookings.data}
      keyExtractor={booking => booking.id}
      renderItem={({ item }) => <BookingCard booking={item} onOpen={onOpen} />}
      ListHeaderComponent={
        <View style={styles.header}>
          <AppText variant="title">Your Appointment History</AppText>
          <AppText variant="small" color="textSecondary">
            Track your bookings, sample collection and reports. Pull down to check for updates from the lab.
          </AppText>
        </View>
      }
      ListEmptyComponent={
        <View style={styles.empty}>
          <CalendarDays color={colors.textMuted} size={36} />
          <AppText variant="heading" align="center">
            No Bookings Recorded Yet
          </AppText>
          <AppText variant="body" color="textSecondary" align="center">
            Any future laboratory bookings you record will compile safely here.
          </AppText>
          <Button title="Browse tests" icon={FlaskConical} onPress={() => navigation.navigate('Tests')} />
        </View>
      }
      contentContainerStyle={styles.list}
      refreshControl={<PullToRefresh refreshing={refreshing} onRefresh={onRefresh} />}
    />
  );
}

// The website's "My Bookings"
export function BookingsScreen({ navigation }) {
  const { isSignedIn } = useAuth();
  return (
    <Screen padded={false} edges={[]}>
      {isSignedIn ? (
        <BookingList navigation={navigation} />
      ) : (
        <SignInPrompt icon={CalendarDays} title="My bookings" description="Sign in to book tests and see your appointments." />
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  list: { padding: spacing.lg, gap: spacing.md },
  header: { gap: spacing.xs, marginBottom: spacing.xs },
  empty: { alignItems: 'center', gap: spacing.md, paddingVertical: spacing.xxxl },
});
