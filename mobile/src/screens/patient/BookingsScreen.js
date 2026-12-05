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
import { useTranslation } from '../../i18n';

function BookingList({ navigation }) {
  const { t } = useTranslation();
  // Checked again while this screen is open, so status changes made by the lab show up
  const isFocused = useIsFocused();
  const bookings = useMyBookings({ subscribed: isFocused });
  const { refreshing, onRefresh } = usePullToRefresh(bookings.refetch);
  const onOpen = useCallback(booking => navigation.navigate('BookingDetails', { bookingId: booking.id }), [navigation]);

  if (bookings.isPending) return <LoadingState message={t('bookings.loading')} />;
  if (bookings.isError && !bookings.data) return <ErrorState title={t('bookings.unavailable')} error={bookings.error} onRetry={bookings.refetch} />;

  return (
    <FlatList
      data={bookings.data}
      keyExtractor={booking => booking.id}
      renderItem={({ item }) => <BookingCard booking={item} onOpen={onOpen} />}
      ListHeaderComponent={
        <View style={styles.header}>
          <AppText variant="title">{t('bookings.title')}</AppText>
          <AppText variant="small" color="textSecondary">
            {t('bookings.subtitle')}
          </AppText>
        </View>
      }
      ListEmptyComponent={
        <View style={styles.empty}>
          <CalendarDays color={colors.textMuted} size={36} />
          <AppText variant="heading" align="center">
            {t('bookings.emptyTitle')}
          </AppText>
          <AppText variant="body" color="textSecondary" align="center">
            {t('bookings.emptyText')}
          </AppText>
          <Button title={t('common.browseTests')} icon={FlaskConical} onPress={() => navigation.navigate(t('common.tests'))} />
        </View>
      }
      contentContainerStyle={styles.list}
      refreshControl={<PullToRefresh refreshing={refreshing} onRefresh={onRefresh} />}
    />
  );
}

// The website's "My Bookings"
export function BookingsScreen({ navigation }) {
  const { t } = useTranslation();
  const { isSignedIn } = useAuth();
  return (
    <Screen padded={false} edges={[]}>
      {isSignedIn ? (
        <BookingList navigation={navigation} />
      ) : (
        <SignInPrompt icon={CalendarDays} title={t('bookings.myBookings')} description={t('bookings.signInText')} />
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  list: { padding: spacing.lg, gap: spacing.md },
  header: { gap: spacing.xs, marginBottom: spacing.xs },
  empty: { alignItems: 'center', gap: spacing.md, paddingVertical: spacing.xxxl },
});
