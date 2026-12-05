import { Eye, EyeOff } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';
import { colors, fontFamily, marathiStyle, MIN_TOUCH_SIZE, radius, spacing } from '../../theme';
import { AppText } from './AppText';
import { useTranslation } from '../../i18n';

/**
 * A labelled text input with an error message. `secure` adds a show/hide button for passwords.
 * React 19 passes `ref` as a normal prop, so other fields can move focus here.
 */
export function TextField({ ref, label, error, hint, secure = false, multiline = false, style, onFocus, onBlur, ...inputProps }) {
  const { t, i18n } = useTranslation();
  const [focused, setFocused] = useState(false);
  const [hidden, setHidden] = useState(true);

  return (
    <View style={[styles.wrapper, style]}>
      <AppText variant="label" color="textSecondary">
        {label}
      </AppText>
      <View
        style={[
          styles.inputRow,
          multiline && styles.multilineRow,
          focused && styles.focused,
          Boolean(error) && styles.invalid,
        ]}
      >
        <TextInput
          {...inputProps}
          ref={ref}
          style={[styles.input, multiline && styles.multilineInput, i18n.language === 'mr' && marathiStyle(styles.input)]}
          placeholderTextColor={colors.placeholder}
          selectionColor={colors.accent}
          cursorColor={colors.accent}
          secureTextEntry={secure && hidden}
          multiline={multiline}
          accessibilityLabel={label}
          accessibilityHint={error || hint}
          onFocus={event => {
            setFocused(true);
            onFocus?.(event);
          }}
          onBlur={event => {
            setFocused(false);
            onBlur?.(event);
          }}
        />
        {secure && (
          <Pressable
            onPress={() => setHidden(value => !value)}
            accessibilityRole="button"
            accessibilityLabel={hidden ? t('feedback.showPassword') : t('feedback.hidePassword')}
            hitSlop={8}
            style={styles.toggle}
          >
            {hidden ? <Eye color={colors.textSecondary} size={20} /> : <EyeOff color={colors.textSecondary} size={20} />}
          </Pressable>
        )}
      </View>
      {error ? (
        <AppText variant="small" color="dangerText" accessibilityLiveRegion="polite">
          {error}
        </AppText>
      ) : hint ? (
        <AppText variant="small" color="textMuted">
          {hint}
        </AppText>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: { gap: spacing.xs + 2 },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: MIN_TOUCH_SIZE + 4,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.inputBackground,
  },
  multilineRow: { alignItems: 'flex-start' },
  focused: { borderColor: colors.primary },
  invalid: { borderColor: colors.danger },
  input: {
    flex: 1,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    color: colors.text,
    fontFamily: fontFamily.regular,
    fontSize: 15,
  },
  multilineInput: { minHeight: 88, textAlignVertical: 'top' },
  toggle: { paddingHorizontal: spacing.md, minHeight: MIN_TOUCH_SIZE, justifyContent: 'center' },
});
