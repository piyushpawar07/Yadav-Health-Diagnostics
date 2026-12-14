import { Check, ChevronDown } from 'lucide-react-native';
import { useState } from 'react';
import { FlatList, Modal, Pressable, StyleSheet, View } from 'react-native';
import { colors, MIN_TOUCH_SIZE, radius, spacing } from '../../theme';
import { useTranslation } from '../../i18n';
import { AppText } from './AppText';
import { Button } from './Button';
import { SearchField } from './SearchField';

/**
 * A labelled field that opens a scrollable, searchable list in a sheet: one choice, or several with
 * `multiple`. options: [{ value, label }]. `selected` is a value, or an array of values when `multiple`.
 */
export function SelectSheet({ label, title, options, selected, multiple = false, onChange, placeholder, error, hint, searchable = options.length > 8 }) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const chosen = multiple ? selected : selected == null ? [] : [selected];
  const summary = options.filter(o => chosen.includes(o.value)).map(o => o.label).join(', ');
  const needle = query.trim().toLowerCase();
  const visible = needle ? options.filter(o => o.label.toLowerCase().includes(needle) || String(o.value).toLowerCase().includes(needle)) : options;

  const close = () => {
    setOpen(false);
    setQuery('');
  };
  const pick = value => {
    if (!multiple) {
      onChange(value);
      close();
      return;
    }
    onChange(chosen.includes(value) ? chosen.filter(v => v !== value) : [...chosen, value]);
  };

  return (
    <View style={styles.wrapper}>
      <AppText variant="label" color="textSecondary">
        {label}
      </AppText>
      <Pressable
        onPress={() => setOpen(true)}
        accessibilityRole="button"
        accessibilityLabel={label}
        accessibilityValue={{ text: summary || placeholder }}
        accessibilityHint={error || hint}
        style={({ pressed }) => [styles.field, Boolean(error) && styles.invalid, pressed && styles.pressed]}
      >
        <AppText color={summary ? 'text' : 'textMuted'} style={styles.value}>
          {summary || placeholder}
        </AppText>
        <ChevronDown color={colors.textSecondary} size={18} />
      </Pressable>
      {error ? (
        <AppText variant="small" color="dangerText" accessibilityLiveRegion="polite">
          {error}
        </AppText>
      ) : hint ? (
        <AppText variant="small" color="textMuted">
          {hint}
        </AppText>
      ) : null}

      {/* onRequestClose handles Android's back button */}
      <Modal visible={open} transparent animationType="slide" onRequestClose={close} statusBarTranslucent navigationBarTranslucent>
        <View style={styles.backdrop}>
          <Pressable style={StyleSheet.absoluteFill} onPress={close} accessibilityLabel={t('common.close')} />
          <View style={styles.sheet}>
            <AppText variant="heading">{title ?? label}</AppText>
            {multiple ? (
              <AppText variant="small" color="textMuted">
                {t('admin.tests.selectedCount', { count: chosen.length })}
              </AppText>
            ) : null}
            {searchable ? (
              <SearchField value={query} onChangeText={setQuery} placeholder={t('admin.tests.searchOptions')} accessibilityLabel={`${t('admin.tests.searchOptions')}: ${label}`} />
            ) : null}
            <FlatList
              data={visible}
              keyExtractor={item => String(item.value)}
              keyboardShouldPersistTaps="handled"
              style={styles.list}
              ListEmptyComponent={<AppText color="textMuted">{t('admin.tests.noOptions')}</AppText>}
              renderItem={({ item }) => {
                const isChosen = chosen.includes(item.value);
                return (
                  <Pressable
                    onPress={() => pick(item.value)}
                    accessibilityRole={multiple ? 'checkbox' : 'radio'}
                    accessibilityState={{ checked: isChosen }}
                    accessibilityLabel={item.label}
                    style={({ pressed }) => [styles.option, isChosen && styles.optionChosen, pressed && styles.pressed]}
                  >
                    <AppText color={isChosen ? 'accent' : 'text'} style={styles.value}>
                      {item.label}
                    </AppText>
                    {isChosen ? <Check color={colors.accent} size={18} /> : null}
                  </Pressable>
                );
              }}
            />
            <Button title={t('admin.tests.done')} onPress={close} />
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: { gap: spacing.xs + 2 },
  field: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    minHeight: MIN_TOUCH_SIZE + 4,
    paddingHorizontal: spacing.lg,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.inputBackground,
  },
  invalid: { borderColor: colors.danger },
  pressed: { opacity: 0.7 },
  value: { flex: 1 },
  backdrop: { flex: 1, justifyContent: 'flex-end', backgroundColor: colors.overlay },
  sheet: {
    maxHeight: '85%',
    gap: spacing.md,
    padding: spacing.xl,
    paddingBottom: spacing.xxxl,
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  list: { flexGrow: 0 },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    minHeight: MIN_TOUCH_SIZE,
    paddingHorizontal: spacing.md,
    borderRadius: radius.sm,
  },
  optionChosen: { backgroundColor: colors.accentSoft },
});
