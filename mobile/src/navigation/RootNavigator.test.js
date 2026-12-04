import { render, screen } from '@testing-library/react-native';
import { RootNavigator } from './RootNavigator';

// Each test sets who is signed in
let mockAuth;
jest.mock('../auth/AuthProvider', () => ({ useAuth: () => mockAuth }));
// The home screen would otherwise ask the backend for lab details and tests
const mockPending = () => ({ isPending: true, isError: false, data: undefined, refetch: jest.fn() });
jest.mock('../api/admin', () => ({ useAdminData: () => mockPending(), useAdminWrite: () => jest.fn() }));
jest.mock('../api/lab', () => ({ useLabInfo: () => mockPending() }));
jest.mock('../api/catalog', () => ({ useCatalog: () => mockPending() }));
jest.mock('../cart/CartProvider', () => ({ useCart: () => ({ ids: [], count: 0, has: () => false, add: jest.fn() }) }));

const authFor = (role, status = 'signedIn') => ({
  status,
  user: role ? { id: `u_${role}`, name: `Test ${role}`, email: `${role}@example.test`, role, phone: '', address: '' } : null,
  isSignedIn: Boolean(role),
  isAdmin: role === 'admin',
  error: null,
  signOut: jest.fn(),
  retryRestore: jest.fn(),
});

const PATIENT_TABS = ['Home', 'Tests', 'Bookings', 'Reports', 'Account'];
const ADMIN_ONLY_TABS = ['Orders', 'Offers', 'Analytics', 'More'];

describe('RootNavigator', () => {
  it('shows the start-up screen while the saved session is checked', async () => {
    mockAuth = authFor(null, 'restoring');
    await render(<RootNavigator />);
    expect(screen.getByText('Connecting to Yadav Health Diagnostics…')).toBeTruthy();
  });

  it.each([
    ['a visitor', null, 'signedOut'],
    ['a patient', 'patient', 'signedIn'],
  ])('gives %s the patient tabs and no admin screens', async (_, role, status) => {
    mockAuth = authFor(role, status);
    await render(<RootNavigator />);
    for (const tab of PATIENT_TABS) expect(screen.getAllByText(tab).length).toBeGreaterThan(0);
    for (const tab of ADMIN_ONLY_TABS) expect(screen.queryByText(tab)).toBeNull();
  });

  it('gives an admin the admin dashboard tabs and none of the patient tabs', async () => {
    mockAuth = authFor('admin');
    await render(<RootNavigator />);
    for (const tab of ['Orders', 'Tests', 'Offers', 'Analytics', 'More']) expect(screen.getAllByText(tab).length).toBeGreaterThan(0);
    for (const tab of ['Home', 'Bookings', 'Reports', 'Account']) expect(screen.queryByText(tab)).toBeNull();
  });
});
