import { CalendarDays, FileText, FlaskConical, Search } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';
import { colors, radius, spacing } from '../../theme';
import { AppText } from '../ui/AppText';
import { Card } from '../ui/Card';
import { useTranslation } from '../../i18n';

// The website's "How Home Specimen Collection Works", in its own words
const STEPS = [
  { icon: Search, title: 'home.step1Title', text: 'home.step1Text' },
  { icon: CalendarDays, title: 'home.step2Title', text: 'home.step2Text' },
  { icon: FlaskConical, title: 'home.step3Title', text: 'home.step3Text' },
  { icon: FileText, title: 'home.step4Title', text: 'home.step4Text' },
];

export function HowItWorks() {
  const { t } = useTranslation();
  return (
    <Card>
      <AppText variant="heading">{t('home.stepsTitle')}</AppText>
      <AppText variant="small" color="textSecondary">
        {t('home.stepsSubtitle')}
      </AppText>
      <View style={styles.steps}>
        {STEPS.map(({ icon: Icon, title, text }, index) => (
          <View key={title} style={styles.step}>
            <View style={styles.iconTile}>
              <Icon color={colors.accent} size={20} />
            </View>
            <View style={styles.texts}>
              <AppText variant="overline" color="textMuted">
                {t('home.step')} {String(index + 1).padStart(2, '0')}
              </AppText>
              <AppText variant="bodyStrong">{t(title)}</AppText>
              <AppText variant="small" color="textSecondary">
                {t(text)}
              </AppText>
            </View>
          </View>
        ))}
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  steps: { gap: spacing.lg, marginTop: spacing.xs },
  step: { flexDirection: 'row', gap: spacing.md },
  iconTile: {
    width: 40,
    height: 40,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.accentSoft,
    borderWidth: 1,
    borderColor: colors.accentBorder,
  },
  texts: { flex: 1, gap: spacing.xxs },
});
