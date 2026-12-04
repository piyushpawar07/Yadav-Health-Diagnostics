import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';
import { colors, MIN_TOUCH_SIZE, radius, spacing } from '../../theme';
import { AppText } from './AppText';

// Website button styles: emerald primary, slate secondary, rose danger, and plain text links
const VARIANTS = {
  primary: { background: colors.primary, border: colors.primary, text: colors.onPrimary },
  secondary: { background: colors.surfaceRaised, border: colors.border, text: colors.textStrong },
  danger: { background: colors.dangerSoft, border: colors.dangerBorder, text: colors.dangerText },
  ghost: { background: 'transparent', border: 'transparent', text: colors.accent },
};

/**
 * @param {{ title: string, onPress: () => void, variant?: keyof typeof VARIANTS, loading?: boolean,
 *   disabled?: boolean, icon?: import('react').ComponentType<any>, compact?: boolean }} props
 */
export function Button({ title, onPress, variant = 'primary', loading = false, disabled = false, icon: Icon, compact = false, style, accessibilityHint }) {
  const look = VARIANTS[variant];
  const inactive = disabled || loading;

  return (
    <Pressable
      onPress={onPress}
      disabled={inactive}
      accessibilityRole="button"
      accessibilityLabel={title}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ disabled: inactive, busy: loading }}
      android_ripple={variant === 'ghost' ? undefined : { color: colors.ripple }}
      style={({ pressed }) => [
        styles.base,
        compact ? styles.compact : styles.regular,
        variant === 'ghost' && styles.ghost,
        { backgroundColor: look.background, borderColor: look.border },
        inactive && styles.inactive,
        pressed && variant === 'ghost' && styles.pressedGhost,
        style,
      ]}
    >
      <View style={styles.content}>
        {loading ? (
          <ActivityIndicator color={look.text} size="small" />
        ) : (
          Icon && <Icon color={look.text} size={18} strokeWidth={2.25} />
        )}
        <AppText variant="button" style={{ color: look.text }}>
          {title}
        </AppText>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    borderRadius: radius.md,
    borderWidth: 1,
    justifyContent: 'center',
    overflow: 'hidden',
  },
  regular: { minHeight: MIN_TOUCH_SIZE + 4, paddingHorizontal: spacing.xl },
  compact: { minHeight: MIN_TOUCH_SIZE, paddingHorizontal: spacing.lg },
  ghost: { paddingHorizontal: spacing.sm },
  content: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.sm },
  inactive: { opacity: 0.55 },
  pressedGhost: { opacity: 0.6 },
});
