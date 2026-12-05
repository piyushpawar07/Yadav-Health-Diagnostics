import { CircleCheck, LocateFixed, MapPin, Settings } from 'lucide-react-native';
import { Linking, StyleSheet, View } from 'react-native';
import { colors, spacing } from '../../theme';
import { AppText } from '../ui/AppText';
import { Button } from '../ui/Button';
import { InlineAlert } from '../ui/InlineAlert';

const LOW_ACCURACY_METERS = 200;

// The home-visit location, following the website's steps: share the phone's location while at the
// address, then check the pin on the map and confirm it is on the right roof.
export function LocationPanel({ location, capturing, error, errorKind, labPhone, onCapture, onAdjustPin, fieldError }) {
  return (
    <View style={styles.box}>
      <AppText variant="label" color="textSecondary">
        Location of your home *
      </AppText>

      {!location ? (
        <>
          <Button title={capturing ? 'Finding your location…' : 'Share my current location'} icon={LocateFixed} variant="secondary" loading={capturing} onPress={onCapture} />
          <AppText variant="small" color="textMuted">
            Please tap this while you are at the address above, so our technician can find you.
          </AppText>
        </>
      ) : location.pinConfirmed ? (
        <>
          <View style={styles.confirmed}>
            <CircleCheck color={colors.accent} size={18} />
            <AppText variant="small" color="accent" style={styles.flex}>
              Pin confirmed. Our technician will come to this spot.
            </AppText>
          </View>
          <AppText variant="mono" color="textMuted">
            {location.latitude.toFixed(5)}, {location.longitude.toFixed(5)}
          </AppText>
          <View style={styles.row}>
            <Button title="Move pin" icon={MapPin} variant="secondary" compact onPress={onAdjustPin} style={styles.flex} />
            <Button title="Locate again" icon={LocateFixed} variant="secondary" compact loading={capturing} onPress={onCapture} style={styles.flex} />
          </View>
        </>
      ) : (
        <>
          <AppText variant="small" color="warningText">
            Check the map and confirm the pin is on your home.
          </AppText>
          {location.accuracy > LOW_ACCURACY_METERS ? (
            <AppText variant="small" color="textMuted">
              {`Your phone's location is approximate (about ${location.accuracy} m), so please move the pin to your roof.`}
            </AppText>
          ) : null}
          <Button title="Check the pin on the map" icon={MapPin} onPress={onAdjustPin} />
        </>
      )}

      {error ? (
        <View style={styles.errorBox}>
          <InlineAlert tone="error" message={`${error}${labPhone ? ` Need help? Call the lab on ${labPhone}.` : ''}`} />
          {errorKind === 'blocked' ? (
            <Button title="Open Settings" icon={Settings} variant="ghost" compact onPress={() => Linking.openSettings()} />
          ) : null}
        </View>
      ) : null}

      {fieldError && !error ? (
        <AppText variant="small" color="dangerText" accessibilityLiveRegion="polite">
          {fieldError}
        </AppText>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  box: { gap: spacing.sm },
  confirmed: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  row: { flexDirection: 'row', gap: spacing.sm },
  flex: { flex: 1 },
  errorBox: { gap: spacing.xs },
});
