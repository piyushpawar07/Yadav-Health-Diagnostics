import { Languages } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';
import { LANGUAGE_NAMES, setAppLanguage, SUPPORTED_LANGUAGES, useTranslation } from '../../i18n';
import { colors, spacing } from '../../theme';
import { AppText } from './AppText';
import { Card } from './Card';
import { SegmentedControl } from './SegmentedControl';

const OPTIONS = SUPPORTED_LANGUAGES.map(value => ({ value, label: LANGUAGE_NAMES[value] }));

// English / मराठी, like the website's switch. The choice is saved on this phone and used at the next start.
export function LanguageSwitcher() {
  const { t, i18n } = useTranslation();
  return (
    <Card>
      <View style={styles.heading}>
        <Languages color={colors.accent} size={20} />
        <AppText variant="bodyStrong">{t('language.label')}</AppText>
      </View>
      <SegmentedControl options={OPTIONS} value={i18n.language} onChange={setAppLanguage} accessibilityLabel={t('language.label')} />
      <AppText variant="small" color="textMuted">
        {t('language.hint')}
      </AppText>
    </Card>
  );
}

const styles = StyleSheet.create({
  heading: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
});
