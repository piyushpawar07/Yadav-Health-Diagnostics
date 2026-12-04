// Holds the signed-in user for the whole app: restores a saved session at start-up, signs in, registers
// and signs out. Which screens a user sees depends on user.role from the server, but the backend still
// checks permissions on every request; hiding screens is not the security.
import { useQueryClient } from '@tanstack/react-query';
import { createContext, useCallback, useContext, useEffect, useMemo, useReducer, useRef } from 'react';
import { Alert } from 'react-native';
import { fetchCurrentUser, registerRequest, signInRequest } from '../api/auth';
import { setAccessToken, setSessionExpiredListener } from '../api/client';
import { clearReportFiles } from '../reports/reportFiles';
import { logger } from '../utils/logger';
import { tokenStorage } from './tokenStorage';

const AuthContext = createContext(null);

/** @typedef {'restoring'|'signedOut'|'signedIn'|'restoreFailed'} AuthStatus */

const initialState = { status: 'restoring', user: null, error: null };

function reducer(state, action) {
  switch (action.type) {
    case 'restoring':
      return { status: 'restoring', user: null, error: null };
    case 'signedIn':
      return { status: 'signedIn', user: action.user, error: null };
    case 'signedOut':
      return { status: 'signedOut', user: null, error: null };
    case 'restoreFailed':
      return { status: 'restoreFailed', user: null, error: action.error };
    default:
      return state;
  }
}

export function AuthProvider({ children }) {
  const [state, dispatch] = useReducer(reducer, initialState);
  const queryClient = useQueryClient();
  // Several requests can be rejected at once when a session expires; only the first one signs out
  const sessionEnding = useRef(false);

  const endSession = useCallback(async () => {
    setAccessToken(null);
    // Removes cached patient or admin data from memory, and opened report files from storage,
    // so the next user of this phone cannot see them
    queryClient.clear();
    clearReportFiles();
    try {
      await tokenStorage.clear();
    } catch (error) {
      logger.warn('The saved session could not be removed', error);
    }
    dispatch({ type: 'signedOut' });
  }, [queryClient]);

  const startSession = useCallback(async ({ token, user }) => {
    await tokenStorage.save(token);
    setAccessToken(token);
    sessionEnding.current = false;
    dispatch({ type: 'signedIn', user });
    return user;
  }, []);

  const restoreSession = useCallback(async () => {
    dispatch({ type: 'restoring' });

    let token = null;
    try {
      token = await tokenStorage.read();
    } catch (error) {
      // Can happen after the phone's security settings change; the user simply signs in again
      logger.warn('The saved session could not be read', error);
    }
    if (!token) {
      await endSession();
      return;
    }

    setAccessToken(token);
    try {
      const user = await fetchCurrentUser({ skipSessionCheck: true });
      sessionEnding.current = false;
      dispatch({ type: 'signedIn', user });
    } catch (error) {
      if (error.isAuthError) {
        // The saved session expired while the app was closed
        await endSession();
      } else {
        // Offline or the server is down: keep the saved session and let the user try again
        dispatch({ type: 'restoreFailed', error });
      }
    }
  }, [endSession]);

  useEffect(() => {
    restoreSession();
  }, [restoreSession]);

  // The server rejected the token while the app was in use (expired, or the password was changed)
  useEffect(
    () =>
      setSessionExpiredListener(() => {
        if (sessionEnding.current) return;
        sessionEnding.current = true;
        endSession();
        Alert.alert('Signed out', 'Your session has ended. Please sign in again.');
      }),
    [endSession]
  );

  const signIn = useCallback(
    async ({ identifier, password, portal }) => startSession(await signInRequest({ identifier, password, portal })),
    [startSession]
  );

  const register = useCallback(async details => startSession(await registerRequest(details)), [startSession]);

  const signOut = useCallback(() => {
    sessionEnding.current = true;
    return endSession();
  }, [endSession]);

  const value = useMemo(
    () => ({
      ...state,
      isSignedIn: state.status === 'signedIn',
      isAdmin: state.status === 'signedIn' && state.user?.role === 'admin',
      signIn,
      register,
      signOut,
      retryRestore: restoreSession,
    }),
    [state, signIn, register, signOut, restoreSession]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const value = useContext(AuthContext);
  if (!value) throw new Error('useAuth must be used inside <AuthProvider>.');
  return value;
}
