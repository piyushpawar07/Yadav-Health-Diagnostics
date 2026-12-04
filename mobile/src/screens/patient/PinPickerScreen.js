import { CircleCheck, LocateFixed, MapPin } from 'lucide-react-native';
import { useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { WebView } from 'react-native-webview';
import { useBookingDraft } from '../../booking/BookingDraftProvider';
import { ErrorState } from '../../components/feedback/ErrorState';
import { AppText } from '../../components/ui/AppText';
import { Button } from '../../components/ui/Button';
import { InlineAlert } from '../../components/ui/InlineAlert';
import { Screen } from '../../components/ui/Screen';
import { config } from '../../config/env';
import { getCurrentLocation } from '../../location/currentLocation';
import { buildPinPickerHtml } from '../../maps/mapPages';
import { colors, spacing } from '../../theme';
import { openExternal } from '../../utils/openExternal';

const LOW_ACCURACY_METERS = 200;
// The map page's address. Map tile servers see it as the referring site, as they do for the website.
const MAP_BASE_URL = `${config.apiUrl}/`;

const isCoordinate = (value, limit) => typeof value === 'number' && Number.isFinite(value) && Math.abs(value) <= limit;

// The website's pin step for home visits: the patient moves the pin onto their roof (drag it or tap the
// map), switching between satellite and street maps, and confirms it. Phone GPS can be far off indoors.
export function PinPickerScreen({ navigation }) {
  const draft = useBookingDraft();
  const webViewRef = useRef(null);
  const start = draft.location;
  // Built once: later pin moves happen inside the map, so the page is never reloaded
  const [html] = useState(() => (start ? buildPinPickerHtml(start) : null));
  const [pin, setPin] = useState(start ? { latitude: start.latitude, longitude: start.longitude } : null);
  const [accuracy, setAccuracy] = useState(start?.accuracy ?? null);
  const [locating, setLocating] = useState(false);
  const [error, setError] = useState(null);

  if (!start || !html) {
    return (
      <Screen>
        <ErrorState title="Share your location first" message="Go back and tap Share my current location while you are at home." onRetry={() => navigation.goBack()} retryLabel="Go back" />
      </Screen>
    );
  }

  const onMessage = event => {
    try {
      const message = JSON.parse(event.nativeEvent.data);
      if (message.type === 'moved' && isCoordinate(message.latitude, 90) && isCoordinate(message.longitude, 180)) {
        setPin({ latitude: message.latitude, longitude: message.longitude });
      }
    } catch {
      // Not a message from the map page
    }
  };

  const locateAgain = async () => {
    setLocating(true);
    setError(null);
    try {
      const position = await getCurrentLocation();
      setPin({ latitude: position.latitude, longitude: position.longitude });
      setAccuracy(position.accuracy);
      webViewRef.current?.injectJavaScript(`window.recenterPin(${Number(position.latitude)}, ${Number(position.longitude)}); true;`);
    } catch (locationError) {
      setError(locationError.message);
    } finally {
      setLocating(false);
    }
  };

  const confirm = () => {
    draft.setLocation({ latitude: pin.latitude, longitude: pin.longitude, accuracy: accuracy ?? start.accuracy, pinConfirmed: true });
    navigation.goBack();
  };

  return (
    <Screen padded={false}>
      <View style={styles.instructions}>
        <MapPin color={colors.accent} size={18} />
        <AppText variant="small" color="textStrong" style={styles.flex}>
          Find your roof on the map. If the pin is not on it, drag the pin or tap the map to move it.
        </AppText>
      </View>
      <WebView
        ref={webViewRef}
        source={{ html, baseUrl: MAP_BASE_URL }}
        originWhitelist={['*']}
        onMessage={onMessage}
        // Map attribution links open in the browser, never inside the app
        onShouldStartLoadWithRequest={request => {
          if (request.url === MAP_BASE_URL || request.url === 'about:blank' || request.url.startsWith('data:')) return true;
          if (/^https?:\/\//i.test(request.url)) openExternal(request.url);
          return false;
        }}
        setSupportMultipleWindows={false}
        allowFileAccess={false}
        style={styles.map}
        accessibilityLabel="Map with a pin for your home"
      />
      <View style={styles.panel}>
        {accuracy !== null && accuracy > LOW_ACCURACY_METERS ? (
          <AppText variant="small" color="warningText">
            {`Your phone's location is approximate (about ${accuracy} m). Please move the pin to your roof.`}
          </AppText>
        ) : null}
        {pin ? (
          <AppText variant="mono" color="textMuted">
            {pin.latitude.toFixed(5)}, {pin.longitude.toFixed(5)}
          </AppText>
        ) : null}
        {error ? <InlineAlert tone="error" message={error} /> : null}
        <Button title="Yes, the pin is on the correct place" icon={CircleCheck} onPress={confirm} />
        <Button title="Locate me again" icon={LocateFixed} variant="secondary" compact loading={locating} onPress={locateAgain} />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  instructions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    backgroundColor: colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  flex: { flex: 1 },
  map: { flex: 1, backgroundColor: colors.background },
  panel: {
    gap: spacing.sm,
    padding: spacing.lg,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    backgroundColor: colors.background,
  },
});
