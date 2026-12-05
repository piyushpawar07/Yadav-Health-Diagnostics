import { StyleSheet, Text } from 'react-native';
import { colors, textVariants } from '../../theme';

/**
 * Text in the app's fonts and colours.
 * @param {{ variant?: keyof typeof textVariants, color?: keyof typeof colors | string, align?: 'left'|'center'|'right' }} props
 */
export function AppText({ variant = 'body', color = 'text', align, style, ...rest }) {
  return (
    <Text
      style={[textVariants[variant], { color: colors[color] ?? color }, align && { textAlign: align }, styles.base, style]}
      {...rest}
    />
  );
}

const styles = StyleSheet.create({
  // Android adds extra space above text by default; removing it keeps text centred in buttons and badges
  base: { includeFontPadding: false },
});
