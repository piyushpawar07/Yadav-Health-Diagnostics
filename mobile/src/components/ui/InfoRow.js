import { StyleSheet, View } from 'react-native';
import { colors, spacing } from '../../theme';
import { AppText } from './AppText';

// An icon, a small label and a value, as in the website's lab details panel
export function InfoRow({ icon: Icon, label, value }) {
  return (
    <View style={styles.row} accessible accessibilityLabel={`${label}: ${value}`}>
      {Icon ? <Icon color={colors.accent} size={18} style={styles.icon} /> : null}
      <View style={styles.texts}>
        <AppText variant="overline" color="textMuted">
          {label}
        </AppText>
        <AppText variant="body" color="textStrong">
          {value}
        </AppText>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: spacing.md },
  icon: { marginTop: 2 },
  texts: { flex: 1, gap: spacing.xxs },
});
