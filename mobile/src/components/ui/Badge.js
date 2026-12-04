import { StyleSheet, View } from 'react-native';
import { colors, radius, spacing } from '../../theme';
import { AppText } from './AppText';

// A small label in a pill, like the website's category and status tags
export function Badge({ label, color = colors.accent, background = colors.accentSoft, border = colors.accentBorder, icon: Icon, style }) {
  return (
    <View style={[styles.badge, { backgroundColor: background, borderColor: border }, style]}>
      {Icon ? <Icon color={color} size={12} /> : null}
      <AppText variant="overline" style={{ color }} numberOfLines={1}>
        {label}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: spacing.xs,
    paddingHorizontal: spacing.sm + 2,
    paddingVertical: spacing.xs,
    borderRadius: radius.full,
    borderWidth: 1,
    maxWidth: '100%',
  },
});
