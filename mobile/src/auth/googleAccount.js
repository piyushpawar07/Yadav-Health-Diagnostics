// Asks Android for a Google account and returns Google's ID token. The token goes to our backend, which
// checks it with Google and answers with our own session; nothing about the person is decided here.
// Uses the website's Web client ID (webClientId), so the token is meant for the same audience the backend
// already accepts. Android also checks the app's package and signing certificate (SHA-1) against an
// "Android" OAuth client in Google Cloud; a missing one shows up as DEVELOPER_ERROR in the log.
import { config } from '../config/env';
import { translate } from '../i18n';
import { logger } from '../utils/logger';

let library; // undefined: not loaded yet; null: not in this build

// The native part exists only in builds made with EAS. Expo Go does not have it, and the library
// throws as soon as it is imported there, so it is loaded on first use and the button is hidden instead.
function loadLibrary() {
  if (library !== undefined) return library;
  try {
    library = require('@react-native-google-signin/google-signin');
  } catch (error) {
    logger.info('Google sign-in is not part of this build (Expo Go), so its button is hidden', error?.message);
    library = null;
  }
  return library;
}

export const isGoogleSignInAvailable = () => Boolean(config.googleWebClientId) && Boolean(loadLibrary());

let configured = false;

/** @returns {Promise<string|null>} Google's ID token, or null when the person closed the account picker */
export async function getGoogleIdToken() {
  const google = loadLibrary();
  if (!google || !config.googleWebClientId) throw new Error(translate('errors.GOOGLE_NOT_CONFIGURED'));
  const { GoogleSignin, isErrorWithCode, isSuccessResponse, statusCodes } = google;

  if (!configured) {
    GoogleSignin.configure({ webClientId: config.googleWebClientId });
    configured = true;
  }

  try {
    await GoogleSignin.hasPlayServices({ showPlayServicesUpdateDialog: true });
    const response = await GoogleSignin.signIn();
    if (!isSuccessResponse(response)) return null;
    if (!response.data.idToken) throw new Error('Google returned no ID token');
    return response.data.idToken;
  } catch (error) {
    if (isErrorWithCode(error)) {
      if (error.code === statusCodes.SIGN_IN_CANCELLED || error.code === statusCodes.IN_PROGRESS) return null;
      if (error.code === statusCodes.PLAY_SERVICES_NOT_AVAILABLE) throw new Error(translate('google.playServices'));
    }
    // DEVELOPER_ERROR (code 10) means Google Cloud has no Android client for this package and SHA-1
    logger.warn('Google sign-in failed on the phone', { code: error?.code, message: error?.message });
    throw new Error(translate('errors.GOOGLE_FAILED'));
  } finally {
    // The app keeps its own session, so Google's is not needed. Forgetting it means the next
    // "Continue with Google" lets the person choose an account again, like the website.
    GoogleSignin.signOut().catch(() => {});
  }
}

// For tests: forget the loaded library and setup
export function resetGoogleAccountForTests() {
  library = undefined;
  configured = false;
}
