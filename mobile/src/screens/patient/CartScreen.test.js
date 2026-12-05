import { fireEvent, screen } from '@testing-library/react-native';
import { queryKeys } from '../../api/queryKeys';
import { makeTest, renderWithData } from '../../test-utils/fixtures';
import { CartScreen } from './CartScreen';

let mockAuth;
let mockCart;
jest.mock('../../auth/AuthProvider', () => ({ useAuth: () => mockAuth }));
jest.mock('../../cart/CartProvider', () => ({ useCart: () => mockCart }));

const navigation = { navigate: jest.fn() };
// During a festival offer: 299 at 10% → 269, 550 at 25% → 413
const OFFER_TESTS = [makeTest('t1', 'Complete Blood Count (CBC)', 'Haematology', 299, 10), makeTest('t2', 'Thyroid Profile', 'Hormone', 550, 25)];
const catalog = [[queryKeys.catalog, { tests: OFFER_TESTS, activeOffer: { name: 'Diwali Offer', generalDiscountPercent: 10, endsAt: '2026-11-20T00:00:00Z', posterUrl: null } }]];

const cartWith = ids => ({ ids, count: ids.length, has: id => ids.includes(id), add: jest.fn(), remove: jest.fn(), clear: jest.fn() });

beforeEach(() => jest.clearAllMocks());

describe('CartScreen', () => {
  it('shows the server prices, the offer savings and the total', async () => {
    mockAuth = { isSignedIn: true };
    mockCart = cartWith(['t1', 't2']);
    await renderWithData(<CartScreen navigation={navigation} />, catalog);
    expect(screen.getByText('₹849')).toBeTruthy(); // before the offer
    expect(screen.getByText('Diwali Offer savings')).toBeTruthy();
    expect(screen.getByText('-₹167')).toBeTruthy();
    expect(screen.getByText('₹682')).toBeTruthy(); // to pay
  });

  it('removes a test', async () => {
    mockAuth = { isSignedIn: true };
    mockCart = cartWith(['t1']);
    await renderWithData(<CartScreen navigation={navigation} />, catalog);
    await fireEvent.press(screen.getByLabelText('Remove Complete Blood Count (CBC) from cart'));
    expect(mockCart.remove).toHaveBeenCalledWith('t1');
  });

  it('asks a visitor to sign in before booking', async () => {
    mockAuth = { isSignedIn: false };
    mockCart = cartWith(['t1']);
    await renderWithData(<CartScreen navigation={navigation} />, catalog);
    await fireEvent.press(screen.getByLabelText('Sign in to book'));
    expect(navigation.navigate).toHaveBeenCalledWith('Login');
  });

  it('lets a patient continue to booking', async () => {
    mockAuth = { isSignedIn: true };
    mockCart = cartWith(['t1']);
    await renderWithData(<CartScreen navigation={navigation} />, catalog);
    await fireEvent.press(screen.getByLabelText('Choose date & time'));
    expect(navigation.navigate).toHaveBeenCalledWith('BookAppointment');
  });

  it('blocks booking while a removed test is still in the cart, and leaves it out of the total', async () => {
    mockAuth = { isSignedIn: true };
    mockCart = cartWith(['t1', 'removed-test']);
    await renderWithData(<CartScreen navigation={navigation} />, catalog);
    expect(screen.getByText('No longer offered')).toBeTruthy();
    // The one available test's price, and the total: the removed test adds nothing
    expect(screen.getAllByText('₹269')).toHaveLength(2);
    await fireEvent.press(screen.getByLabelText('Choose date & time'));
    expect(navigation.navigate).not.toHaveBeenCalled();
  });

  it('shows an empty cart', async () => {
    mockAuth = { isSignedIn: true };
    mockCart = cartWith([]);
    await renderWithData(<CartScreen navigation={navigation} />, catalog);
    expect(screen.getByText('Your cart is empty')).toBeTruthy();
  });
});
