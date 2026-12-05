import { StyleSheet, View } from 'react-native';
import { config } from '../../config/env';
import { spacing } from '../../theme';
import { AppText } from './AppText';
import { Button } from './Button';
import { openExternal } from '../../utils/openExternal';
import { useTranslation } from '../../i18n';

// App version for support calls. Development builds also show which backend the app talks to.
export function AppInfo() {
  const { t } = useTranslation();
  return (
    <View style={styles.box}>
      <AppText variant="small" color="textMuted" align="center">
        {t('common.version')} {config.appVersion}
      </AppText>
      {config.privacyPolicyUrl && <Button title={t('common.privacyPolicy')} variant="ghost" onPress={() => openExternal(config.privacyPolicyUrl)} />}
      {config.accountDeletionUrl && <Button title={t('common.requestDeletion')} variant="ghost" onPress={() => openExternal(config.accountDeletionUrl)} />}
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
