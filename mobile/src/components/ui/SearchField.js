import { Search, X } from 'lucide-react-native';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';
import { colors, fontFamily, marathiStyle, MIN_TOUCH_SIZE, radius, spacing } from '../../theme';
import { useTranslation } from '../../i18n';

// A search box with a clear button
export function SearchField({ ref, value, onChangeText, placeholder, accessibilityLabel, ...inputProps }) {
  const { t, i18n } = useTranslation();
  accessibilityLabel ??= placeholder;
  return (
    <View style={styles.box}>
      <Search color={colors.textMuted} size={18} />
      <TextInput
        {...inputProps}
        ref={ref}
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={colors.placeholder}
        selectionColor={colors.accent}
        cursorColor={colors.accent}
        accessibilityLabel={accessibilityLabel}
        autoCorrect={false}
        returnKeyType="search"
        style={[styles.input, i18n.language === 'mr' && marathiStyle(styles.input)]}
      />
      {value ? (
        <Pressable onPress={() => onChangeText('')} hitSlop={10} accessibilityRole="button" accessibilityLabel={t('feedback.clearSearch')}>
          <X color={colors.textSecondary} size={18} />
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    minHeight: MIN_TOUCH_SIZE,
    paddingHorizontal: spacing.lg,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.inputBackground,
  },
  input: { flex: 1, color: colors.text, fontFamily: fontFamily.regular, fontSize: 15, paddingVertical: spacing.sm },
});
