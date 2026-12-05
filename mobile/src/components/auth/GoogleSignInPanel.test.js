import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { ApiError } from '../../api/errors';
import { getGoogleIdToken, isGoogleSignInAvailable } from '../../auth/googleAccount';
import { GoogleSignInPanel } from './GoogleSignInPanel';

jest.mock('expo-secure-store', () => ({ getItemAsync: jest.fn(), setItemAsync: jest.fn() }));
jest.mock('../../auth/googleAccount', () => ({ getGoogleIdToken: jest.fn(), isGoogleSignInAvailable: jest.fn() }));
const mockAuth = { signInWithGoogle: jest.fn(), completeGoogleSignup: jest.fn(), linkGoogleAccount: jest.fn() };
jest.mock('../../auth/AuthProvider', () => ({ useAuth: () => mockAuth }));

const renderPanel = (props = {}) =>
  render(<GoogleSignInPanel onForgotPassword={jest.fn()} onStepChange={jest.fn()} {...props} />);

beforeEach(() => {
  jest.clearAllMocks();
  isGoogleSignInAvailable.mockReturnValue(true);
  getGoogleIdToken.mockResolvedValue('google-id-token');
});

describe('GoogleSignInPanel', () => {
  it('is not shown when this build has no Google sign-in', async () => {
    isGoogleSignInAvailable.mockReturnValue(false);
    await renderPanel();
    expect(screen.queryByText('Continue with Google')).toBeNull();
  });

  it('sends only the Google token for a known account', async () => {
    mockAuth.signInWithGoogle.mockResolvedValue({ status: 'signed_in', token: 'x'.repeat(30), user: {} });
    await renderPanel();
    await fireEvent.press(screen.getByText('Continue with Google'));
    await waitFor(() => expect(mockAuth.signInWithGoogle).toHaveBeenCalledWith('google-id-token'));
  });

  it('says so when the account picker is closed, without calling the server', async () => {
    getGoogleIdToken.mockResolvedValue(null);
    await renderPanel();
    await fireEvent.press(screen.getByText('Continue with Google'));
    expect(await screen.findByText('Google sign-in was cancelled.')).toBeTruthy();
    expect(mockAuth.signInWithGoogle).not.toHaveBeenCalled();
  });

  it('asks a new patient for a mobile number, checks it, then creates the account', async () => {
    const onStepChange = jest.fn();
    mockAuth.signInWithGoogle.mockResolvedValue({ status: 'signup_required', signupToken: 'signup-ticket', profile: { name: 'New Patient', email: 'new@example.test' } });
    await renderPanel({ onStepChange });
    await fireEvent.press(screen.getByText('Continue with Google'));

    expect(await screen.findByText('Almost done')).toBeTruthy();
    expect(screen.getByText(/New Patient · new@example.test/)).toBeTruthy();
    expect(onStepChange).toHaveBeenLastCalledWith(true);

    await fireEvent.press(screen.getByText('Create my account'));
    expect(screen.getByText('Enter a valid 10-digit mobile number.')).toBeTruthy();
    expect(mockAuth.completeGoogleSignup).not.toHaveBeenCalled();

    await fireEvent.changeText(screen.getByLabelText('Mobile number'), '+91 98765 43210');
    await fireEvent.press(screen.getByText('Create my account'));
    await waitFor(() => expect(mockAuth.completeGoogleSignup).toHaveBeenCalledWith({ signupToken: 'signup-ticket', phone: '9876543210', address: '' }));
  });

  it('asks an existing account for its password once, and offers a reset with the email filled in', async () => {
    const onForgotPassword = jest.fn();
    mockAuth.signInWithGoogle.mockResolvedValue({ status: 'link_required', linkToken: 'link-ticket', email: 'old@example.test' });
    await renderPanel({ onForgotPassword });
    await fireEvent.press(screen.getByText('Continue with Google'));

    expect(await screen.findByText('Connect Google to your account')).toBeTruthy();
    await fireEvent.press(screen.getByText('Forgot this password? Reset it first'));
    expect(onForgotPassword).toHaveBeenCalledWith('old@example.test');

    await fireEvent.changeText(screen.getByLabelText('Account password'), 'Secret#123');
    await fireEvent.press(screen.getByText('Connect and sign in'));
    await waitFor(() => expect(mockAuth.linkGoogleAccount).toHaveBeenCalledWith({ linkToken: 'link-ticket', password: 'Secret#123' }));
  });

  it('goes back to the Google button when the step has expired', async () => {
    mockAuth.signInWithGoogle.mockResolvedValue({ status: 'link_required', linkToken: 'link-ticket', email: 'old@example.test' });
    mockAuth.linkGoogleAccount.mockRejectedValue(
      new ApiError({ kind: 'http', status: 401, code: 'GOOGLE_TICKET_EXPIRED', message: 'This step has expired. Please continue with Google again.' })
    );
    await renderPanel();
    await fireEvent.press(screen.getByText('Continue with Google'));
    await fireEvent.changeText(await screen.findByLabelText('Account password'), 'Secret#123');
    await fireEvent.press(screen.getByText('Connect and sign in'));

    expect(await screen.findByText('This step has expired. Please continue with Google again.')).toBeTruthy();
    expect(screen.getByText('Continue with Google')).toBeTruthy();
  });
});
