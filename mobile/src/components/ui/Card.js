import { StyleSheet, View } from 'react-native';
import { colors, radius, spacing } from '../../theme';

// The website's panel style: bg-slate-900, border-slate-800, rounded-2xl
export function Card({ style, children, ...rest }) {
  return (
    <View style={[styles.card, style]} {...rest}>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: radius.lg,
    padding: spacing.lg,
    gap: spacing.md,
  },
});
