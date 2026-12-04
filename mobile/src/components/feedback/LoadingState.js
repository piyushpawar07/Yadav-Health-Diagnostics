import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { useDelayedFlag } from '../../hooks/useDelayedFlag';
import { colors, spacing } from '../../theme';
import { AppText } from '../ui/AppText';

// A spinner with a message. If loading takes a while, it explains that the server may be waking up.
export function LoadingState({ message = 'Loading…', fill = true }) {
  const slow = useDelayedFlag(true);
  return (
    <View style={[styles.box, fill && styles.fill]} accessibilityRole="progressbar" accessibilityLabel={message}>
      <ActivityIndicator color={colors.accent} size="large" />
      <AppText variant="body" color="textSecondary" align="center">
        {message}
      </AppText>
      {slow ? (
        <AppText variant="small" color="textMuted" align="center">
          The server can take up to a minute to start when it has not been used for a while.
        </AppText>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  box: { alignItems: 'center', justifyContent: 'center', gap: spacing.md, padding: spacing.xxl },
  fill: { flex: 1 },
});
