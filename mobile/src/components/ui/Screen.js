import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { colors, spacing } from '../../theme';
import { OfflineBanner } from '../feedback/OfflineBanner';

/**
 * The base of every screen: background colour, safe-area padding, optional scrolling and keyboard handling.
 * Android 15+ draws apps behind the status and navigation bars, so the padding has to come from here.
 * Headers already cover the top edge. The bottom is padded by default so screens without a tab bar keep
 * their last button clear of the gesture bar; under a tab bar the padding is zero.
 *
 * @param {{ scroll?: boolean, keyboard?: boolean, padded?: boolean, edges?: Array<'top'|'bottom'|'left'|'right'>,
 *   refreshControl?: import('react').ReactElement, contentStyle?: object }} props
 */
export function Screen({ children, scroll = false, keyboard = false, padded = true, edges = ['bottom'], refreshControl, contentStyle, style }) {
  const inner = scroll ? (
    <ScrollView
      contentContainerStyle={[styles.scrollContent, padded && styles.padded, contentStyle]}
      keyboardShouldPersistTaps="handled"
      refreshControl={refreshControl}
    >
      {children}
    </ScrollView>
  ) : (
    <View style={[styles.fill, padded && styles.padded, contentStyle]}>{children}</View>
  );

  return (
    <SafeAreaView edges={edges} style={[styles.fill, styles.background, style]}>
      <OfflineBanner />
      {keyboard ? (
        // With edge-to-edge drawing, Android no longer shrinks the window for the keyboard, so this does it
        <KeyboardAvoidingView style={styles.fill} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
          {inner}
        </KeyboardAvoidingView>
      ) : (
        inner
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  background: { backgroundColor: colors.background },
  scrollContent: { flexGrow: 1 },
  padded: { padding: spacing.lg, gap: spacing.lg },
});
