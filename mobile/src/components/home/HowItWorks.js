import { CalendarDays, FileText, FlaskConical, Search } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';
import { colors, radius, spacing } from '../../theme';
import { AppText } from '../ui/AppText';
import { Card } from '../ui/Card';

// The website's "How Home Specimen Collection Works", in its own words
const STEPS = [
  {
    icon: Search,
    title: 'Select Health Tests',
    text: 'Search individual blood panels or complete health packages. Add them dynamically to your cart with up-to-date transparent pricing.',
  },
  {
    icon: CalendarDays,
    title: 'Book Comfortable Slot',
    text: 'Pick any preferred date and convenient 2-hour interval. Our online slot visualizer monitors phlebotomy capacity live in your zone.',
  },
  {
    icon: FlaskConical,
    title: 'Sterile Specimen Draw',
    text: 'A registered phlebotomist visits with medical ice boxes, collecting sample tubes securely using zero-contamination materials.',
  },
  {
    icon: FileText,
    title: 'View Bio-Reports Portal',
    text: 'Check verified clinical PDF biomarkers directly under your patient account within 12 hours. Track biological changes dynamically.',
  },
];

export function HowItWorks() {
  return (
    <Card>
      <AppText variant="heading">How Home Specimen Collection Works</AppText>
      <AppText variant="small" color="textSecondary">
        Get professional health tests done in four effortless steps right at your doorstep
      </AppText>
      <View style={styles.steps}>
        {STEPS.map(({ icon: Icon, title, text }, index) => (
          <View key={title} style={styles.step}>
            <View style={styles.iconTile}>
              <Icon color={colors.accent} size={20} />
            </View>
            <View style={styles.texts}>
              <AppText variant="overline" color="textMuted">
                Step {String(index + 1).padStart(2, '0')}
              </AppText>
              <AppText variant="bodyStrong">{title}</AppText>
              <AppText variant="small" color="textSecondary">
                {text}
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
