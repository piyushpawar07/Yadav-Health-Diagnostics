import { Pressable, StyleSheet, View } from 'react-native';
import { colors, radius, spacing } from '../../theme';
import { AppText } from '../ui/AppText';

// One of the two visit choices (home collection or lab visit)
export function VisitTypeOption({ icon: Icon, title, description, selected, onPress }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="radio"
      accessibilityState={{ selected }}
      accessibilityLabel={`${title}. ${description}`}
      style={[styles.option, selected && styles.selected]}
    >
      <Icon color={selected ? colors.accent : colors.textSecondary} size={22} />
      <View style={styles.texts}>
        <AppText variant="bodyStrong" color={selected ? 'accent' : 'textStrong'}>
          {title}
        </AppText>
        <AppText variant="small" color="textSecondary">
          {description}
        </AppText>
      </View>
      <View style={[styles.radio, selected && styles.radioOn]}>{selected ? <View style={styles.dot} /> : null}</View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.inputBackground,
  },
  selected: { borderColor: colors.primary, backgroundColor: colors.accentSoft },
  texts: { flex: 1, gap: spacing.xxs },
  radio: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 2,
    borderColor: colors.textMuted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioOn: { borderColor: colors.primary },
  dot: { width: 10, height: 10, borderRadius: 5, backgroundColor: colors.primary },
});
