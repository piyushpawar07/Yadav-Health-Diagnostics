import MaskedView from '@react-native-masked-view/masked-view';
import { LinearGradient } from 'expo-linear-gradient';
import { StyleSheet, Text } from 'react-native';
import { fontFamily, gradients } from '../../theme';

const NAME = 'Yadav Diagnostics';

// The website header title: "Yadav Diagnostics" in extra-bold text filled with a slate → emerald → indigo gradient
export function Wordmark({ size = 18 }) {
  const textStyle = [styles.text, { fontSize: size, lineHeight: size * 1.3 }];
  return (
    <MaskedView maskElement={<Text style={textStyle}>{NAME}</Text>} accessible accessibilityRole="header" accessibilityLabel={NAME}>
      <LinearGradient colors={gradients.wordmark} start={{ x: 0, y: 0.5 }} end={{ x: 1, y: 0.5 }}>
        {/* Invisible copy of the text that gives the gradient the text's exact size */}
        <Text style={[textStyle, styles.sizer]}>{NAME}</Text>
      </LinearGradient>
    </MaskedView>
  );
}

const styles = StyleSheet.create({
  text: { fontFamily: fontFamily.extrabold, letterSpacing: -0.3, includeFontPadding: false },
  sizer: { opacity: 0 },
});
