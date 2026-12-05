import { StyleSheet, Text } from 'react-native';
import { useTranslation } from '../../i18n';
import { colors, marathiStyle, textVariants } from '../../theme';

/**
 * Text in the app's fonts and colours.
 * @param {{ variant?: keyof typeof textVariants, color?: keyof typeof colors | string, align?: 'left'|'center'|'right' }} props
 */
export function AppText({ variant = 'body', color = 'text', align, style, ...rest }) {
  const { i18n } = useTranslation();
  const base = [textVariants[variant], { color: colors[color] ?? color }, align && { textAlign: align }, styles.base, style];
  // The small mono labels hold words, so in Marathi they switch font too; prices and IDs stay mono
  const marathi = i18n.language === 'mr' && marathiStyle(base, { includeMono: variant === 'overline' });
  return <Text style={marathi ? [...base, marathi] : base} {...rest} />;
}

const styles = StyleSheet.create({
  // Android adds extra space above text by default; removing it keeps text centred in buttons and badges
  base: { includeFontPadding: false },
});
