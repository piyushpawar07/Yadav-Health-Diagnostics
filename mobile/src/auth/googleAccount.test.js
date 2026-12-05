// The Google library is replaced by a stand-in: tests never reach Google or a real account
const mockGoogle = {
  GoogleSignin: { configure: jest.fn(), hasPlayServices: jest.fn(), signIn: jest.fn(), signOut: jest.fn() },
  statusCodes: { SIGN_IN_CANCELLED: '12501', IN_PROGRESS: 'IN_PROGRESS', PLAY_SERVICES_NOT_AVAILABLE: 'PLAY_SERVICES_NOT_AVAILABLE' },
  isSuccessResponse: response => response.type === 'success',
  isErrorWithCode: error => error instanceof Error && 'code' in error,
};
let mockLibraryPresent = true;
jest.mock('@react-native-google-signin/google-signin', () => {
  if (!mockLibraryPresent) throw new Error("TurboModuleRegistry.getEnforcing(...): 'RNGoogleSignin' could not be found");
  return mockGoogle;
});
jest.mock('../config/env', () => ({ config: { googleWebClientId: '123-abc.apps.googleusercontent.com' } }));
jest.mock('expo-secure-store', () => ({ getItemAsync: jest.fn(), setItemAsync: jest.fn() }));

const { config } = require('../config/env');
const { getGoogleIdToken, isGoogleSignInAvailable, resetGoogleAccountForTests } = require('./googleAccount');

const codeError = code => Object.assign(new Error(`native ${code}`), { code });

beforeEach(() => {
  jest.clearAllMocks();
  mockLibraryPresent = true;
  config.googleWebClientId = '123-abc.apps.googleusercontent.com';
  resetGoogleAccountForTests();
  mockGoogle.GoogleSignin.hasPlayServices.mockResolvedValue(true);
  mockGoogle.GoogleSignin.signOut.mockResolvedValue(null);
});

describe('Google account on the phone', () => {
  it('returns the ID token for the web client ID and forgets the Google session afterwards', async () => {
    mockGoogle.GoogleSignin.signIn.mockResolvedValue({ type: 'success', data: { idToken: 'google-id-token' } });
    await expect(getGoogleIdToken()).resolves.toBe('google-id-token');
    expect(mockGoogle.GoogleSignin.configure).toHaveBeenCalledWith({ webClientId: '123-abc.apps.googleusercontent.com' });
    expect(mockGoogle.GoogleSignin.signOut).toHaveBeenCalled();
  });

  it('returns null when the account picker is closed', async () => {
    mockGoogle.GoogleSignin.signIn.mockResolvedValue({ type: 'cancelled', data: null });
    await expect(getGoogleIdToken()).resolves.toBeNull();
    mockGoogle.GoogleSignin.signIn.mockRejectedValue(codeError('12501'));
    await expect(getGoogleIdToken()).resolves.toBeNull();
  });

  it('explains missing Play services, and gives a plain message for a setup error such as a wrong SHA-1', async () => {
    mockGoogle.GoogleSignin.hasPlayServices.mockRejectedValue(codeError('PLAY_SERVICES_NOT_AVAILABLE'));
    await expect(getGoogleIdToken()).rejects.toThrow('Google Play services');

    mockGoogle.GoogleSignin.hasPlayServices.mockResolvedValue(true);
    mockGoogle.GoogleSignin.signIn.mockRejectedValue(codeError('10'));
    await expect(getGoogleIdToken()).rejects.toThrow('Google sign-in failed. Please try again.');
    expect(mockGoogle.GoogleSignin.signOut).toHaveBeenCalled();
  });

  it('is hidden without a client ID, and in Expo Go where the native part is missing', () => {
    expect(isGoogleSignInAvailable()).toBe(true);

    config.googleWebClientId = null;
    expect(isGoogleSignInAvailable()).toBe(false);

    config.googleWebClientId = '123-abc.apps.googleusercontent.com';
    resetGoogleAccountForTests();
    mockLibraryPresent = false;
    jest.resetModules(); // forget the copy loaded above, as a fresh Expo Go start would
    expect(isGoogleSignInAvailable()).toBe(false);
  });
});
