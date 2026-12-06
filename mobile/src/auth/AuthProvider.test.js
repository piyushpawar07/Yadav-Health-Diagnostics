import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { Alert, Pressable, Text } from 'react-native';
import { fetchCurrentUser, googleSignInRequest, logoutRequest, signInRequest } from '../api/auth';
import { prefetchCatalog } from '../api/catalog';
import { setAccessToken, setSessionExpiredListener } from '../api/client';
import { prefetchLabInfo } from '../api/lab';
import { ApiError } from '../api/errors';
import { clearReportFiles } from '../reports/reportFiles';
import { AuthProvider, useAuth } from './AuthProvider';
import { tokenStorage } from './tokenStorage';

jest.mock('../api/auth', () => ({
  fetchCurrentUser: jest.fn(),
  signInRequest: jest.fn(),
  registerRequest: jest.fn(),
  logoutRequest: jest.fn(),
  googleSignInRequest: jest.fn(),
  googleCompleteRequest: jest.fn(),
  googleLinkRequest: jest.fn(),
}));
jest.mock('../api/catalog', () => ({ prefetchCatalog: jest.fn() }));
jest.mock('../api/lab', () => ({ prefetchLabInfo: jest.fn() }));
jest.mock('../api/client', () => ({ setAccessToken: jest.fn(), setSessionExpiredListener: jest.fn(() => () => {}) }));
jest.mock('./tokenStorage', () => ({ tokenStorage: { read: jest.fn(), save: jest.fn(), clear: jest.fn() } }));
jest.mock('../reports/reportFiles', () => ({ clearReportFiles: jest.fn() }));

const patient = { id: 'u_p', name: 'Test Patient', email: 'patient@example.test', role: 'patient', phone: '', address: '' };
const TOKEN = 'saved-token-'.padEnd(40, 'x');

function Probe() {
  const { status, user, signIn, signInWithGoogle, signOut } = useAuth();
  return (
    <>
      <Text testID="state">{`${status}:${user?.role ?? 'none'}`}</Text>
      <Pressable testID="sign-in" onPress={() => signIn({ identifier: 'patient@example.test', password: 'x', portal: 'patient' })} />
      <Pressable testID="sign-out" onPress={() => signOut()} />
      <Pressable testID="google" onPress={() => signInWithGoogle('google-id-token').catch(() => {})} />
    </>
  );
}

const renderProvider = () =>
  render(
    <QueryClientProvider client={new QueryClient()}>
      <AuthProvider>
        <Probe />
      </AuthProvider>
    </QueryClientProvider>
  );

const state = () => screen.getByTestId('state').props.children;

beforeEach(() => {
  jest.clearAllMocks();
  jest.spyOn(Alert, 'alert').mockImplementation(() => {});
});

describe('AuthProvider', () => {
  it('starts signed out when no session is saved', async () => {
    tokenStorage.read.mockResolvedValue(null);
    await renderProvider();
    await waitFor(() => expect(state()).toBe('signedOut:none'));
    expect(fetchCurrentUser).not.toHaveBeenCalled();
    expect(prefetchCatalog).not.toHaveBeenCalled();
  });

  it('restores a saved session after the server confirms it', async () => {
    tokenStorage.read.mockResolvedValue(TOKEN);
    fetchCurrentUser.mockResolvedValue(patient);
    await renderProvider();
    await waitFor(() => expect(state()).toBe('signedIn:patient'));
    expect(setAccessToken).toHaveBeenCalledWith(TOKEN);
    // A rejected token at start-up is handled here quietly, without the "session ended" alert
    expect(fetchCurrentUser).toHaveBeenCalledWith({ skipSessionCheck: true });
    // The home screen's data is requested alongside the session check, not after it
    expect(prefetchCatalog).toHaveBeenCalledTimes(1);
    expect(prefetchLabInfo).toHaveBeenCalledTimes(1);
  });

  it('removes a saved session the server rejects', async () => {
    tokenStorage.read.mockResolvedValue(TOKEN);
    fetchCurrentUser.mockRejectedValue(new ApiError({ kind: 'http', status: 403, message: 'Invalid or expired token' }));
    await renderProvider();
    await waitFor(() => expect(state()).toBe('signedOut:none'));
    expect(tokenStorage.clear).toHaveBeenCalled();
    expect(Alert.alert).not.toHaveBeenCalled();
  });

  it('keeps the saved session when the server cannot be reached', async () => {
    tokenStorage.read.mockResolvedValue(TOKEN);
    fetchCurrentUser.mockRejectedValue(new ApiError({ kind: 'network', message: 'offline' }));
    await renderProvider();
    await waitFor(() => expect(state()).toBe('restoreFailed:none'));
    expect(tokenStorage.clear).not.toHaveBeenCalled();
  });

  it('saves the token only in secure storage when signing in', async () => {
    tokenStorage.read.mockResolvedValue(null);
    signInRequest.mockResolvedValue({ token: TOKEN, user: patient });
    await renderProvider();
    await waitFor(() => expect(state()).toBe('signedOut:none'));

    await fireEvent.press(screen.getByTestId('sign-in'));

    await waitFor(() => expect(state()).toBe('signedIn:patient'));
    expect(tokenStorage.save).toHaveBeenCalledWith(TOKEN);
    expect(setAccessToken).toHaveBeenLastCalledWith(TOKEN);
  });

  it('signs out once, with one message, when the server ends the session', async () => {
    tokenStorage.read.mockResolvedValue(TOKEN);
    fetchCurrentUser.mockResolvedValue(patient);
    await renderProvider();
    await waitFor(() => expect(state()).toBe('signedIn:patient'));

    const sessionExpired = setSessionExpiredListener.mock.calls.at(-1)[0];
    await act(async () => {
      sessionExpired();
      sessionExpired(); // several requests failing at once
    });

    await waitFor(() => expect(state()).toBe('signedOut:none'));
    expect(Alert.alert).toHaveBeenCalledTimes(1);
    expect(tokenStorage.clear).toHaveBeenCalledTimes(1);
    // Opened report files are removed with the session
    expect(clearReportFiles).toHaveBeenCalledTimes(1);
  });

  it('revokes the session on the server before clearing the phone', async () => {
    tokenStorage.read.mockResolvedValue(TOKEN);
    fetchCurrentUser.mockResolvedValue(patient);
    const order = [];
    logoutRequest.mockImplementation(async () => order.push('server'));
    tokenStorage.clear.mockImplementation(async () => order.push('phone'));
    await renderProvider();
    await waitFor(() => expect(state()).toBe('signedIn:patient'));

    await fireEvent.press(screen.getByTestId('sign-out'));

    await waitFor(() => expect(state()).toBe('signedOut:none'));
    expect(order).toEqual(['server', 'phone']);
    expect(setAccessToken).toHaveBeenLastCalledWith(null);
    expect(Alert.alert).not.toHaveBeenCalled();
  });

  it('still signs out on the phone when the server cannot be reached', async () => {
    tokenStorage.read.mockResolvedValue(TOKEN);
    fetchCurrentUser.mockResolvedValue(patient);
    logoutRequest.mockRejectedValue(new ApiError({ kind: 'network', message: 'offline' }));
    await renderProvider();
    await waitFor(() => expect(state()).toBe('signedIn:patient'));

    await fireEvent.press(screen.getByTestId('sign-out'));

    await waitFor(() => expect(state()).toBe('signedOut:none'));
    expect(tokenStorage.clear).toHaveBeenCalled();
    expect(clearReportFiles).toHaveBeenCalled();
  });

  it('does not call the server when signing out of a session that could not be restored', async () => {
    tokenStorage.read.mockResolvedValue(TOKEN);
    fetchCurrentUser.mockRejectedValue(new ApiError({ kind: 'network', message: 'offline' }));
    await renderProvider();
    await waitFor(() => expect(state()).toBe('restoreFailed:none'));

    await fireEvent.press(screen.getByTestId('sign-out'));

    await waitFor(() => expect(state()).toBe('signedOut:none'));
    expect(logoutRequest).not.toHaveBeenCalled();
  });

  it('starts a session when Google signs in a known account, and not while a further step is needed', async () => {
    tokenStorage.read.mockResolvedValue(null);
    await renderProvider();
    await waitFor(() => expect(state()).toBe('signedOut:none'));

    googleSignInRequest.mockResolvedValueOnce({ status: 'link_required', linkToken: 'link-ticket', email: 'patient@example.test' });
    await fireEvent.press(screen.getByTestId('google'));
    await waitFor(() => expect(googleSignInRequest).toHaveBeenCalledWith('google-id-token'));
    expect(tokenStorage.save).not.toHaveBeenCalled();
    expect(state()).toBe('signedOut:none');

    googleSignInRequest.mockResolvedValueOnce({ status: 'signed_in', token: TOKEN, user: patient });
    await fireEvent.press(screen.getByTestId('google'));
    await waitFor(() => expect(state()).toBe('signedIn:patient'));
    expect(tokenStorage.save).toHaveBeenCalledWith(TOKEN);
    expect(setAccessToken).toHaveBeenLastCalledWith(TOKEN);
  });
});
