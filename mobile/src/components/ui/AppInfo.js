import { StyleSheet, View } from 'react-native';
import { config } from '../../config/env';
import { spacing } from '../../theme';
import { AppText } from './AppText';
import { Button } from './Button';
import { openExternal } from '../../utils/openExternal';

// App version for support calls. Development builds also show which backend the app talks to.
export function AppInfo() {
  return (
    <View style={styles.box}>
      <AppText variant="small" color="textMuted" align="center">
        Yadav Health Diagnostics · version {config.appVersion}
      </AppText>
      {config.privacyPolicyUrl && <Button title="Privacy policy" variant="ghost" onPress={() => openExternal(config.privacyPolicyUrl)} />}
      {config.accountDeletionUrl && <Button title="Request account deletion" variant="ghost" onPress={() => openExternal(config.accountDeletionUrl)} />}
      {config.isDev ? (
        <AppText variant="mono" color="textMuted" align="center">
          API: {config.apiUrl}
        </AppText>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  box: { gap: spacing.xs, paddingVertical: spacing.md },
});
