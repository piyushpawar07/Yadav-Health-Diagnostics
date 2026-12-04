import { Pressable, StyleSheet, View } from 'react-native';
import { colors, MIN_TOUCH_SIZE, radius, spacing } from '../../theme';
import { AppText } from './AppText';

/** A two- or three-way switch, like the website's Email / Phone sign-in toggle. */
export function SegmentedControl({ options, value, onChange, accessibilityLabel }) {
  return (
    <View style={styles.track} accessibilityRole="radiogroup" accessibilityLabel={accessibilityLabel}>
      {options.map(option => {
        const selected = option.value === value;
        return (
          <Pressable
            key={option.value}
            onPress={() => onChange(option.value)}
            accessibilityRole="radio"
            accessibilityState={{ selected }}
            accessibilityLabel={option.label}
            style={[styles.segment, selected && styles.selected]}
          >
            <AppText variant="label" color={selected ? 'accent' : 'textSecondary'}>
              {option.label}
            </AppText>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  track: {
    flexDirection: 'row',
    padding: spacing.xs,
    gap: spacing.xs,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.inputBackground,
  },
  segment: { flex: 1, minHeight: MIN_TOUCH_SIZE - 8, alignItems: 'center', justifyContent: 'center', borderRadius: radius.sm },
  selected: { backgroundColor: colors.accentSoft, borderWidth: 1, borderColor: colors.accentBorder },
});
