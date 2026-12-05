import { CircleAlert, RefreshCw } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';
import { colors, spacing } from '../../theme';
import { AppText } from '../ui/AppText';
import { Button } from '../ui/Button';
import { useTranslation } from '../../i18n';

// A failed load, with a way to try again. `error` is usually an ApiError, whose message is safe to show.
export function ErrorState({ title, error, message, onRetry, retryLabel, secondaryAction, fill = true }) {
  const { t } = useTranslation();
  title ??= t('common.somethingWrong');
  retryLabel ??= t('common.tryAgain');
  return (
    <View style={[styles.box, fill && styles.fill]}>
      <CircleAlert color={colors.dangerText} size={36} />
      <AppText variant="heading" align="center">
        {title}
      </AppText>
      <AppText variant="body" color="textSecondary" align="center">
        {message ?? error?.message ?? t('common.pleaseTryAgain')}
      </AppText>
      <View style={styles.actions}>
        {onRetry ? <Button title={retryLabel} icon={RefreshCw} variant="secondary" onPress={onRetry} /> : null}
        {secondaryAction ? <Button variant="ghost" {...secondaryAction} /> : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  box: { alignItems: 'center', justifyContent: 'center', gap: spacing.md, padding: spacing.xxl },
  fill: { flex: 1 },
  actions: { alignSelf: 'stretch', gap: spacing.sm, marginTop: spacing.sm },
});
