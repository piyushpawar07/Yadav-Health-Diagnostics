import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { Alert, Pressable, Text } from 'react-native';
import { fetchCurrentUser, signInRequest } from '../api/auth';
import { setAccessToken, setSessionExpiredListener } from '../api/client';
import { ApiError } from '../api/errors';
import { clearReportFiles } from '../reports/reportFiles';
import { AuthProvider, useAuth } from './AuthProvider';
import { tokenStorage } from './tokenStorage';

jest.mock('../api/auth', () => ({
  fetchCurrentUser: jest.fn(),
  signInRequest: jest.fn(),
  registerRequest: jest.fn(),
}));
jest.mock('../api/client', () => ({ setAccessToken: jest.fn(), setSessionExpiredListener: jest.fn(() => () => {}) }));
jest.mock('./tokenStorage', () => ({ tokenStorage: { read: jest.fn(), save: jest.fn(), clear: jest.fn() } }));
jest.mock('../reports/reportFiles', () => ({ clearReportFiles: jest.fn() }));

const patient = { id: 'u_p', name: 'Test Patient', email: 'patient@example.test', role: 'patient', phone: '', address: '' };
const TOKEN = 'saved-token-'.padEnd(40, 'x');

function Probe() {
  const { status, user, signIn } = useAuth();
  return (
    <>
      <Text testID="state">{`${status}:${user?.role ?? 'none'}`}</Text>
      <Pressable testID="sign-in" onPress={() => signIn({ identifier: 'patient@example.test', password: 'x', portal: 'patient' })} />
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
  });

  it('restores a saved session after the server confirms it', async () => {
    tokenStorage.read.mockResolvedValue(TOKEN);
    fetchCurrentUser.mockResolvedValue(patient);
    await renderProvider();
    await waitFor(() => expect(state()).toBe('signedIn:patient'));
    expect(setAccessToken).toHaveBeenCalledWith(TOKEN);
    // A rejected token at start-up is handled here quietly, without the "session ended" alert
    expect(fetchCurrentUser).toHaveBeenCalledWith({ skipSessionCheck: true });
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
});
