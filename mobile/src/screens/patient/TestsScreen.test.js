import { fireEvent, screen, waitFor } from '@testing-library/react-native';
import { queryKeys } from '../../api/queryKeys';
import { CartProvider } from '../../cart/CartProvider';
import { PACKAGE, renderWithData, TESTS } from '../../test-utils/fixtures';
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

describe('TestsScreen health packages', () => {
  const renderWithPackages = (params = {}, activeOffer = null) =>
    renderWithData(
      <CartProvider>
        <TestsScreen navigation={mockNavigation} route={{ params }} />
      </CartProvider>,
      [[queryKeys.catalog, { tests: TESTS, activeOffer, packages: [PACKAGE] }]]
    );

  beforeEach(() => jest.clearAllMocks());

  it('lists running packages above the tests with server prices and savings against regular prices', async () => {
    await renderWithPackages();
    expect(screen.getByText('Full Body Checkup')).toBeTruthy();
    expect(screen.getByText('Includes 2 tests')).toBeTruthy();
    expect(screen.getByText('₹599')).toBeTruthy();
    expect(screen.getByText('Save ₹120 on the regular price')).toBeTruthy();
    expect(screen.getByText('Individual tests')).toBeTruthy();
  });

  it('says festival discounts do not apply to packages while an offer runs', async () => {
    await renderWithPackages({}, { name: 'Diwali', generalDiscountPercent: 20, endsAt: '2099-01-01T00:00:00.000Z', posterUrl: null });
    expect(screen.getByText(/Festival discounts do not apply to packages/)).toBeTruthy();
  });

  it('finds a package by an included test, and hides it when nothing matches', async () => {
    await renderWithPackages();
    await fireEvent.changeText(screen.getByLabelText('Search tests'), 'cholesterol');
    expect(screen.getByText('Full Body Checkup')).toBeTruthy();
    await fireEvent.changeText(screen.getByLabelText('Search tests'), 'liver');
    expect(screen.queryByText('Full Body Checkup')).toBeNull();
  });

  it('highlights the package opened from a home page poster', async () => {
    await renderWithPackages({ query: '', highlightPackageId: PACKAGE.id, nonce: 2 });
    const card = screen.getByTestId(`package-${PACKAGE.id}`);
    expect(card.props.style).toEqual(expect.arrayContaining([expect.objectContaining({ borderWidth: 2 })]));
  });

  it('asks a visitor to sign in before booking a package, and never adds it to the cart', async () => {
    await renderWithPackages();
    await fireEvent.press(screen.getByLabelText('Book this package'));
    expect(mockNavigation.navigate).toHaveBeenCalledWith('Login');
    expect(screen.queryByLabelText(/View cart/)).toBeNull();
  });
});
