// Fonts from the website (frontend/src/index.css): Outfit for text, JetBrains Mono for labels and numbers.
// On Android a custom font's weight must be picked by its family name; fontWeight alone does not work.
import { Outfit_400Regular } from '@expo-google-fonts/outfit/400Regular';
import { Outfit_500Medium } from '@expo-google-fonts/outfit/500Medium';
import { Outfit_600SemiBold } from '@expo-google-fonts/outfit/600SemiBold';
import { Outfit_700Bold } from '@expo-google-fonts/outfit/700Bold';
import { Outfit_800ExtraBold } from '@expo-google-fonts/outfit/800ExtraBold';
import { JetBrainsMono_500Medium } from '@expo-google-fonts/jetbrains-mono/500Medium';
import { JetBrainsMono_700Bold } from '@expo-google-fonts/jetbrains-mono/700Bold';
import { NotoSansDevanagari_400Regular } from '@expo-google-fonts/noto-sans-devanagari/400Regular';
import { NotoSansDevanagari_500Medium } from '@expo-google-fonts/noto-sans-devanagari/500Medium';
import { NotoSansDevanagari_600SemiBold } from '@expo-google-fonts/noto-sans-devanagari/600SemiBold';
import { NotoSansDevanagari_700Bold } from '@expo-google-fonts/noto-sans-devanagari/700Bold';
import { StyleSheet } from 'react-native';

// Only the weights the app uses, imported one by one so the others are not bundled
export const fontAssets = {
  Outfit_400Regular,
  Outfit_500Medium,
  Outfit_600SemiBold,
  Outfit_700Bold,
  Outfit_800ExtraBold,
  JetBrainsMono_500Medium,
  JetBrainsMono_700Bold,
  NotoSansDevanagari_400Regular,
  NotoSansDevanagari_500Medium,
  NotoSansDevanagari_600SemiBold,
  NotoSansDevanagari_700Bold,
};

export const fontFamily = {
  regular: 'Outfit_400Regular',
  medium: 'Outfit_500Medium',
  semibold: 'Outfit_600SemiBold',
  bold: 'Outfit_700Bold',
  extrabold: 'Outfit_800ExtraBold',
  mono: 'JetBrainsMono_500Medium',
  monoBold: 'JetBrainsMono_700Bold',
};

// Sizes are in sp, so they follow the phone's text size setting. They are larger than the
// website's 9-12 px text, which is hard to read on a phone.
export const textVariants = {
  display: { fontFamily: fontFamily.extrabold, fontSize: 30, lineHeight: 36 },
  title: { fontFamily: fontFamily.bold, fontSize: 22, lineHeight: 28 },
  heading: { fontFamily: fontFamily.bold, fontSize: 18, lineHeight: 24 },
  subheading: { fontFamily: fontFamily.semibold, fontSize: 16, lineHeight: 22 },
  body: { fontFamily: fontFamily.regular, fontSize: 15, lineHeight: 22 },
  bodyStrong: { fontFamily: fontFamily.semibold, fontSize: 15, lineHeight: 22 },
  small: { fontFamily: fontFamily.regular, fontSize: 13, lineHeight: 18 },
  label: { fontFamily: fontFamily.semibold, fontSize: 13, lineHeight: 18 },
  button: { fontFamily: fontFamily.bold, fontSize: 15, lineHeight: 20 },
  // The website's small uppercase mono labels (font-mono uppercase tracking-wider)
  overline: { fontFamily: fontFamily.mono, fontSize: 11, lineHeight: 14, letterSpacing: 1.2, textTransform: 'uppercase' },
  mono: { fontFamily: fontFamily.mono, fontSize: 13, lineHeight: 18 },
};

// ---- Marathi (Devanagari), as on the website (frontend/src/index.css) ----
// Outfit has no Devanagari letters. Android would draw them in a system font that ignores the bold
// weights, so Marathi uses Noto Sans Devanagari at the matching weight (it also has Latin letters,
// so English words inside Marathi text match it).
const MARATHI_FAMILY = {
  [fontFamily.regular]: 'NotoSansDevanagari_400Regular',
  [fontFamily.medium]: 'NotoSansDevanagari_500Medium',
  [fontFamily.semibold]: 'NotoSansDevanagari_600SemiBold',
  [fontFamily.bold]: 'NotoSansDevanagari_700Bold',
  [fontFamily.extrabold]: 'NotoSansDevanagari_700Bold',
};
const MARATHI_MONO = {
  [fontFamily.mono]: 'NotoSansDevanagari_500Medium',
  [fontFamily.monoBold]: 'NotoSansDevanagari_700Bold',
};

/**
 * The changes Marathi text needs on top of a style: the Devanagari font, line heights tall enough for
 * vowel signs above and below the letters, no letter-spacing (it breaks joined letters) and no uppercase.
 * Mono fonts (prices, IDs) stay unless includeMono is set, for labels that hold words.
 */
export function marathiStyle(style, { includeMono = false } = {}) {
  const flat = StyleSheet.flatten(style) ?? {};
  const family = MARATHI_FAMILY[flat.fontFamily] ?? (includeMono ? MARATHI_MONO[flat.fontFamily] : undefined);
  const fontSize = flat.fontSize ?? 14;
  const minLineHeight = Math.round(fontSize * (fontSize >= 20 ? 1.35 : 1.5));
  return {
    ...(family && { fontFamily: family }),
    ...(flat.lineHeight !== undefined && flat.lineHeight < minLineHeight && { lineHeight: minLineHeight }),
    ...(flat.letterSpacing && { letterSpacing: 0 }),
    ...(flat.textTransform === 'uppercase' && { textTransform: 'none' }),
  };
}
