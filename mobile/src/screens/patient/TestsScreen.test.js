import { fireEvent, screen, waitFor } from '@testing-library/react-native';
import { queryKeys } from '../../api/queryKeys';
import { CartProvider } from '../../cart/CartProvider';
import { renderWithData, TESTS } from '../../test-utils/fixtures';
import { TestsScreen } from './TestsScreen';

const mockNavigation = { navigate: jest.fn() };
jest.mock('@react-navigation/native', () => ({
  ...jest.requireActual('@react-navigation/native'),
  useNavigation: () => mockNavigation,
  useIsFocused: () => true,
}));
jest.mock('../../auth/AuthProvider', () => ({ useAuth: () => ({ status: 'signedOut', user: null }) }));

const renderTests = (params = {}) =>
  renderWithData(
    <CartProvider>
      <TestsScreen navigation={mockNavigation} route={{ params }} />
    </CartProvider>,
    [[queryKeys.catalog, { tests: TESTS, activeOffer: null }]]
  );

describe('TestsScreen', () => {
  it('lists every test with its server price', async () => {
    await renderTests();
    expect(screen.getByText('3 tests')).toBeTruthy();
    expect(screen.getByText('Complete Blood Count (CBC)')).toBeTruthy();
    expect(screen.getByLabelText('Price ₹600')).toBeTruthy();
  });

  it('searches by name or category, like the website', async () => {
    await renderTests();
    await fireEvent.changeText(screen.getByLabelText('Search tests'), 'biochem');
    expect(screen.getByText('2 tests')).toBeTruthy();
    expect(screen.queryByText('Complete Blood Count (CBC)')).toBeNull();
  });

  it('starts with the search sent from the home screen', async () => {
    await renderTests({ query: 'liver', nonce: 1 });
    expect(screen.getByText('1 test')).toBeTruthy();
  });

  it('shows a helpful message when nothing matches', async () => {
    await renderTests();
    await fireEvent.changeText(screen.getByLabelText('Search tests'), 'xyz');
    expect(screen.getByText('No Tests Match Your Keywords')).toBeTruthy();
  });

  it('sorts by the server price', async () => {
    await renderTests();
    await fireEvent.press(screen.getByLabelText('Price: high to low'));
    const names = screen.getAllByText(/\((CBC|Cholesterol Panel|LFT)\)$/).map(node => node.props.children);
    expect(names).toEqual(['Liver Function Test (LFT)', 'Lipid Profile (Cholesterol Panel)', 'Complete Blood Count (CBC)']);
  });

  it('adds a test to the cart once and shows the cart total', async () => {
    await renderTests();
    const [addCbc] = screen.getAllByLabelText('Add');
    await fireEvent.press(addCbc);
    await waitFor(() => expect(screen.getByLabelText('1 test · ₹299. View cart')).toBeTruthy());
    expect(screen.getByLabelText('Added')).toBeTruthy();
  });

  it('opens the details of a test', async () => {
    await renderTests();
    await fireEvent.press(screen.getByLabelText('Liver Function Test (LFT). Open details'));
    expect(mockNavigation.navigate).toHaveBeenCalledWith('TestDetails', { testId: 't_lft' });
  });
});
