import { act, fireEvent, screen } from '@testing-library/react-native';
import { queryKeys } from '../../api/queryKeys';
import i18n from '../../i18n';
import { CartScreen } from '../../screens/patient/CartScreen';
import { makeTest, renderWithData } from '../../test-utils/fixtures';
import { LanguageSwitcher } from './LanguageSwitcher';

jest.mock('expo-secure-store', () => ({ getItemAsync: jest.fn(), setItemAsync: jest.fn() }));
let mockCart;
jest.mock('../../auth/AuthProvider', () => ({ useAuth: () => ({ isSignedIn: false }) }));
jest.mock('../../cart/CartProvider', () => ({ useCart: () => mockCart }));

const catalog = [[queryKeys.catalog, { tests: [makeTest('t1', 'Complete Blood Count (CBC)', 'Haematology', 299)], activeOffer: null }]];

afterEach(() => act(() => i18n.changeLanguage('en')));

describe('LanguageSwitcher', () => {
  it('switches the open screens to Marathi and back, leaving test names as the lab wrote them', async () => {
    mockCart = { ids: ['t1'], count: 1, has: () => true, add: jest.fn(), remove: jest.fn(), clear: jest.fn() };
    await renderWithData(
      <>
        <LanguageSwitcher />
        <CartScreen navigation={{ navigate: jest.fn() }} />
      </>,
      catalog
    );
    expect(screen.getByText('Sign in to book')).toBeTruthy();

    await fireEvent.press(screen.getByLabelText('मराठी'));

    expect(screen.getByText('बुकिंगसाठी लॉग इन करा')).toBeTruthy();
    expect(screen.getByText('Complete Blood Count (CBC)')).toBeTruthy();
    expect(screen.getByLabelText('Complete Blood Count (CBC) कार्टमधून काढा')).toBeTruthy();

    await fireEvent.press(screen.getByLabelText('English'));
    expect(screen.getByText('Sign in to book')).toBeTruthy();
  });
});
