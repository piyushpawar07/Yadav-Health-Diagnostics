import { CircleAlert, CircleCheck, Info, TriangleAlert } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';
import { colors, radius, spacing } from '../../theme';
import { AppText } from './AppText';

const TONES = {
  error: { icon: CircleAlert, text: colors.dangerText, background: colors.dangerSoft, border: colors.dangerBorder },
  success: { icon: CircleCheck, text: colors.accent, background: colors.accentSoft, border: colors.accentBorder },
  warning: { icon: TriangleAlert, text: colors.warningText, background: colors.warningSoft, border: colors.warningBorder },
  info: { icon: Info, text: colors.infoText, background: colors.infoSoft, border: colors.infoBorder },
};

// A message box inside a screen, like the website's coloured alert boxes. Screen readers announce it.
export function InlineAlert({ tone = 'error', title, message, style }) {
  const look = TONES[tone];
  const Icon = look.icon;
  return (
    <View
      accessibilityRole="alert"
      accessibilityLiveRegion="polite"
      style={[styles.box, { backgroundColor: look.background, borderColor: look.border }, style]}
    >
      <Icon color={look.text} size={18} style={styles.icon} />
      <View style={styles.texts}>
        {title ? (
          <AppText variant="label" style={{ color: look.text }}>
            {title}
          </AppText>
        ) : null}
        <AppText variant="small" color="textStrong">
          {message}
        </AppText>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  box: { flexDirection: 'row', gap: spacing.sm, padding: spacing.md, borderRadius: radius.md, borderWidth: 1 },
  icon: { marginTop: 1 },
  texts: { flex: 1, gap: spacing.xxs },
});
