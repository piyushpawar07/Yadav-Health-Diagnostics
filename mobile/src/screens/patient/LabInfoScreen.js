import { Clock, Mail, MapPin, Navigation, Phone } from 'lucide-react-native';
import { Pressable, StyleSheet } from 'react-native';
import { useLabInfo } from '../../api/lab';
import { ErrorState } from '../../components/feedback/ErrorState';
import { LoadingState } from '../../components/feedback/LoadingState';
import { LabMapView } from '../../components/maps/LabMapView';
import { AppText } from '../../components/ui/AppText';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { InfoRow } from '../../components/ui/InfoRow';
import { PullToRefresh } from '../../components/ui/PullToRefresh';
import { Screen } from '../../components/ui/Screen';
import { usePullToRefresh } from '../../hooks/usePullToRefresh';
import { labDirectionsUrl, labMapLink } from '../../maps/mapUrls';
import { spacing } from '../../theme';
import { callPhone, openExternal, sendEmail } from '../../utils/openExternal';

// The website's "Our Laboratory Map & Coordinates": the lab's details as set by the admin, the
// embedded Google map, and directions in the Google Maps app.
export function LabInfoScreen() {
  const labInfo = useLabInfo();
  const { refreshing, onRefresh } = usePullToRefresh(labInfo.refetch);

  if (labInfo.isPending) return <Screen><LoadingState message="Loading lab details…" /></Screen>;
  if (labInfo.isError && !labInfo.data) {
    return (
      <Screen>
        <ErrorState title="Lab details unavailable" error={labInfo.error} onRetry={labInfo.refetch} />
      </Screen>
    );
  }
  const lab = labInfo.data;

  return (
    <Screen scroll refreshControl={<PullToRefresh refreshing={refreshing} onRefresh={onRefresh} />}>
      <Card style={styles.rows}>
        <AppText variant="overline" color="textMuted">
          Official registered site
        </AppText>
        <AppText variant="title" color="accent">
          {lab.labName}
        </AppText>
        <InfoRow icon={MapPin} label="Lab street address" value={lab.address} />
        <Pressable onPress={() => callPhone(lab.phone)} accessibilityRole="link" accessibilityHint="Calls the lab">
          <InfoRow icon={Phone} label="Patient support hotline" value={lab.phone} />
        </Pressable>
        <Pressable onPress={() => sendEmail(lab.email)} accessibilityRole="link" accessibilityHint="Writes an email to the lab">
          <InfoRow icon={Mail} label="Email" value={lab.email} />
        </Pressable>
        <InfoRow icon={Clock} label="Operating hours" value={lab.openingHours} />
      </Card>

      <LabMapView labInfo={lab} />

      <Button title="Get directions in Google Maps" icon={Navigation} onPress={() => openExternal(labDirectionsUrl(lab))} />
      <Button title="Open the lab in Google Maps" icon={MapPin} variant="secondary" onPress={() => openExternal(labMapLink(lab))} />
      <Button title="Call the lab" icon={Phone} variant="secondary" onPress={() => callPhone(lab.phone)} />

      <AppText variant="mono" color="textMuted" align="center">
        LAT: {lab.latitude.toFixed(4)} • LNG: {lab.longitude.toFixed(4)}
      </AppText>
    </Screen>
  );
}

const styles = StyleSheet.create({
  rows: { gap: spacing.lg },
});
