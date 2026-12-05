import { MapPinOff, Navigation } from 'lucide-react-native';
import { useMemo } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { WebView } from 'react-native-webview';
import { config } from '../../config/env';
import { buildLabMapHtml } from '../../maps/mapPages';
import { hasCoordinates, labMapLink } from '../../maps/mapUrls';
import { colors, radius, spacing } from '../../theme';
import { openExternal } from '../../utils/openExternal';
import { AppText } from '../ui/AppText';
import { Button } from '../ui/Button';
import { useTranslation } from '../../i18n';

// The page's own address. Nothing is loaded from it; Android needs one for a page made in the app, and
// the map tile servers see it as the site showing the map, as they do for the website.
const PAGE_BASE_URL = `${config.apiUrl}/`;

// Map attribution links open in the browser, never inside the app
export function onMapNavigation(request) {
  if (request.url === PAGE_BASE_URL || request.url === 'about:blank' || request.url.startsWith('data:')) return true;
  if (/^https?:\/\//i.test(request.url)) openExternal(request.url);
  return false;
}

// The lab on a map, pinned at the coordinates the admin set: the same point "Get directions" leads to
export function LabMapView({ labInfo, height = 280 }) {
  const { t } = useTranslation();
  const { labName, latitude, longitude } = labInfo;
  const located = hasCoordinates({ latitude, longitude });
  // Rebuilt only when the lab's position or name changes, so the map does not reload on every refresh
  const html = useMemo(
    () => (located ? buildLabMapHtml({ labName, latitude, longitude }) : null),
    [located, labName, latitude, longitude]
  );

  if (!html) {
    return (
      <View style={[styles.frame, styles.empty, { height }]}>
        <MapPinOff color={colors.textMuted} size={32} />
        <AppText variant="small" color="textSecondary" align="center">
          {t('lab.noLocation')}
        </AppText>
        <Button title={t('lab.openGoogleMaps')} icon={Navigation} variant="secondary" compact onPress={() => openExternal(labMapLink(labInfo))} />
      </View>
    );
  }

  return (
    <View style={[styles.frame, { height }]}>
      <WebView
        source={{ html, baseUrl: PAGE_BASE_URL }}
        originWhitelist={['*']}
        onShouldStartLoadWithRequest={onMapNavigation}
        setSupportMultipleWindows={false}
        allowFileAccess={false}
        nestedScrollEnabled
        startInLoadingState
        renderLoading={() => (
          <View style={styles.loading}>
            <ActivityIndicator color={colors.accent} />
          </View>
        )}
        style={styles.webview}
        accessibilityLabel={t('lab.mapShowing', { name: labName })}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  frame: {
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    overflow: 'hidden',
    backgroundColor: colors.inputBackground,
  },
  webview: { flex: 1, backgroundColor: colors.inputBackground },
  loading: { ...StyleSheet.absoluteFillObject, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.inputBackground },
  empty: { alignItems: 'center', justifyContent: 'center', gap: spacing.md, padding: spacing.lg },
});
