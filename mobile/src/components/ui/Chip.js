import { Pressable, StyleSheet } from 'react-native';
import { colors, MIN_TOUCH_SIZE, radius, spacing } from '../../theme';
import { AppText } from './AppText';

// A small selectable pill, used for categories, sorting and health goals
export function Chip({ label, selected = false, onPress, icon: Icon, accessibilityRole = 'button', style }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole={accessibilityRole}
      accessibilityState={{ selected }}
      accessibilityLabel={label}
      hitSlop={{ top: 6, bottom: 6 }}
      style={({ pressed }) => [styles.chip, selected && styles.selected, pressed && styles.pressed, style]}
    >
      {Icon ? <Icon color={selected ? colors.accent : colors.textSecondary} size={16} /> : null}
      <AppText variant="label" color={selected ? 'accent' : 'textSecondary'} numberOfLines={1}>
        {label}
      </AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs + 2,
    minHeight: MIN_TOUCH_SIZE - 12,
    paddingHorizontal: spacing.md + 2,
    borderRadius: radius.full,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  selected: { backgroundColor: colors.accentSoft, borderColor: colors.accentBorder },
  pressed: { opacity: 0.7 },
});
