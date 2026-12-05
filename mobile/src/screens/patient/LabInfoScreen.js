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
import { useTranslation } from '../../i18n';

// The website's "Our Laboratory Map & Coordinates": the lab's details as set by the admin, the
// embedded Google map, and directions in the Google Maps app.
export function LabInfoScreen() {
  const { t } = useTranslation();
  const labInfo = useLabInfo();
  const { refreshing, onRefresh } = usePullToRefresh(labInfo.refetch);

  if (labInfo.isPending) return <Screen><LoadingState message={t('common.loadingLab')} /></Screen>;
  if (labInfo.isError && !labInfo.data) {
    return (
      <Screen>
        <ErrorState title={t('common.labUnavailable')} error={labInfo.error} onRetry={labInfo.refetch} />
      </Screen>
    );
  }
  const lab = labInfo.data;

  return (
    <Screen scroll refreshControl={<PullToRefresh refreshing={refreshing} onRefresh={onRefresh} />}>
      <Card style={styles.rows}>
        <AppText variant="overline" color="textMuted">
          {t('lab.official')}
        </AppText>
        <AppText variant="title" color="accent">
          {lab.labName}
        </AppText>
        <InfoRow icon={MapPin} label={t('lab.streetAddress')} value={lab.address} />
        <Pressable onPress={() => callPhone(lab.phone)} accessibilityRole="link" accessibilityHint={t('home.labPhoneHint')}>
          <InfoRow icon={Phone} label={t('lab.hotline')} value={lab.phone} />
        </Pressable>
        <Pressable onPress={() => sendEmail(lab.email)} accessibilityRole="link" accessibilityHint={t('home.labEmailHint')}>
          <InfoRow icon={Mail} label={t('common.email')} value={lab.email} />
        </Pressable>
        <InfoRow icon={Clock} label={t('lab.hours')} value={lab.openingHours} />
      </Card>

      <LabMapView labInfo={lab} />

      <Button title={t('lab.getDirections')} icon={Navigation} onPress={() => openExternal(labDirectionsUrl(lab))} />
      <Button title={t('lab.openInMaps')} icon={MapPin} variant="secondary" onPress={() => openExternal(labMapLink(lab))} />
      <Button title={t('common.callLab')} icon={Phone} variant="secondary" onPress={() => callPhone(lab.phone)} />

      <AppText variant="mono" color="textMuted" align="center">
        LAT: {lab.latitude.toFixed(4)} • LNG: {lab.longitude.toFixed(4)}
      </AppText>
    </Screen>
  );
}

const styles = StyleSheet.create({
  rows: { gap: spacing.lg },
});
