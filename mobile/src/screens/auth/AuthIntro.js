import { StyleSheet, View } from 'react-native';
import { LogoTile } from '../../components/brand/LogoTile';
import { AppText } from '../../components/ui/AppText';
import { spacing } from '../../theme';

// Logo, title and a short line at the top of each sign-in screen
export function AuthIntro({ title, subtitle, icon }) {
  return (
    <View style={styles.box}>
      {icon ?? <LogoTile size={52} />}
      <AppText variant="title">{title}</AppText>
      {subtitle ? (
        <AppText variant="body" color="textSecondary">
          {subtitle}
        </AppText>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  box: { gap: spacing.sm, marginBottom: spacing.xs },
});
