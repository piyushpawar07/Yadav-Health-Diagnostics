// The sign-in token is kept only in Expo SecureStore, which encrypts it with a key held by Android's Keystore.
// It is never written to AsyncStorage or logs. The user's profile is not stored on the phone at all.
import * as SecureStore from 'expo-secure-store';

const TOKEN_KEY = 'yhd.session.token';

export const tokenStorage = {
  read: () => SecureStore.getItemAsync(TOKEN_KEY),
  save: token => SecureStore.setItemAsync(TOKEN_KEY, token),
  clear: () => SecureStore.deleteItemAsync(TOKEN_KEY),
};
