import { StyleSheet, View } from 'react-native';
import { colors, radius, spacing } from '../../theme';
import { AppText } from '../ui/AppText';
import { useTranslation } from '../../i18n';

// Marks a section that is part of the navigation now but will be built in a later phase.
// It never shows sample data, so nothing on screen can be mistaken for real information.
export function FeaturePlaceholder({ icon: Icon, title, description, children }) {
  const { t } = useTranslation();
  return (
    <View style={styles.box}>
      {Icon ? (
        <View style={styles.iconTile}>
          <Icon color={colors.accent} size={28} />
        </View>
      ) : null}
      <AppText variant="title" align="center">
        {title}
      </AppText>
      <AppText variant="body" color="textSecondary" align="center">
        {description}
      </AppText>
      <View style={styles.badge}>
        <AppText variant="overline" color="accent">
          {t('feedback.nextPhase')}
        </AppText>
      </View>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  box: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: spacing.md, padding: spacing.xxl },
  iconTile: {
    width: 64,
    height: 64,
    borderRadius: radius.lg,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.accentSoft,
    borderWidth: 1,
    borderColor: colors.accentBorder,
  },
  badge: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs + 2,
    borderRadius: radius.full,
    backgroundColor: colors.accentSoft,
    borderWidth: 1,
    borderColor: colors.accentBorder,
  },
});
