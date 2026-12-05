import { act, render, screen } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';
import { AppText } from '../components/ui/AppText';
import i18n from '../i18n';
import { fontFamily, marathiStyle, textVariants } from './typography';

jest.mock('expo-secure-store', () => ({ getItemAsync: jest.fn(), setItemAsync: jest.fn() }));
afterEach(() => act(() => i18n.changeLanguage('en')));

const styleOf = element => StyleSheet.flatten(element.props.style);

describe('Marathi typography', () => {
  it('uses the Devanagari font at the same weight, with room for vowel signs', () => {
    expect(marathiStyle(textVariants.title)).toEqual({ fontFamily: 'NotoSansDevanagari_700Bold', lineHeight: 30 });
    expect(marathiStyle(textVariants.body)).toEqual({ fontFamily: 'NotoSansDevanagari_400Regular', lineHeight: 23 });
  });

  it('drops letter-spacing and uppercase, and keeps prices in the mono font', () => {
    expect(marathiStyle(textVariants.overline, { includeMono: true })).toEqual({
      fontFamily: 'NotoSansDevanagari_500Medium',
      lineHeight: 17,
      letterSpacing: 0,
      textTransform: 'none',
    });
    expect(marathiStyle({ fontFamily: fontFamily.monoBold, fontSize: 20 })).toEqual({});
  });

  it('changes AppText only while the app is in Marathi', async () => {
    await render(<AppText variant="bodyStrong">Text</AppText>);
    expect(styleOf(screen.getByText('Text')).fontFamily).toBe(fontFamily.semibold);

    await act(() => i18n.changeLanguage('mr'));
    await render(<AppText variant="bodyStrong">मजकूर</AppText>);
    expect(styleOf(screen.getByText('मजकूर'))).toMatchObject({ fontFamily: 'NotoSansDevanagari_600SemiBold', lineHeight: 23 });
  });
});
