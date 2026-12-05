import { DarkTheme } from '@react-navigation/native';
import { colors, gradients } from './colors';
import { palette, withAlpha } from './palette';
import { fontAssets, fontFamily, marathiStyle, textVariants } from './typography';

// 4-point spacing grid; 16 is the standard Android screen margin
export const spacing = { xxs: 2, xs: 4, sm: 8, md: 12, lg: 16, xl: 20, xxl: 24, xxxl: 32 };

// Website corner sizes: rounded-lg, rounded-xl, rounded-2xl, rounded-3xl
export const radius = { sm: 8, md: 12, lg: 16, xl: 24, full: 999 };

// Android's minimum comfortable touch target
export const MIN_TOUCH_SIZE = 48;

export const navigationTheme = {
  ...DarkTheme,
  dark: true,
  colors: {
    ...DarkTheme.colors,
    primary: colors.accent,
    background: colors.background,
    card: colors.background,
    text: colors.text,
    border: colors.borderSubtle,
    notification: colors.danger,
  },
  // fontWeight stays 'normal': the weight is already in the family, and Android would otherwise add fake bold
  fonts: {
    regular: { fontFamily: fontFamily.regular, fontWeight: 'normal' },
    medium: { fontFamily: fontFamily.medium, fontWeight: 'normal' },
    bold: { fontFamily: fontFamily.bold, fontWeight: 'normal' },
    heavy: { fontFamily: fontFamily.extrabold, fontWeight: 'normal' },
  },
};

export { colors, gradients, palette, withAlpha, fontAssets, fontFamily, marathiStyle, textVariants };
