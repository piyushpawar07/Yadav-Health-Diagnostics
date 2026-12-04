// Keeps each patient's cart on the phone between visits, like the website keeps it in the browser.
// Only test IDs are saved; prices always come from the latest catalogue. The list is stored encrypted
// (SecureStore), because the tests someone plans to book can reveal health conditions.
import * as SecureStore from 'expo-secure-store';
import { logger } from '../utils/logger';

// SecureStore keys may only contain letters, digits, ".", "-" and "_"
const keyFor = patientId => `yhd.cart.${String(patientId).replace(/[^\w.-]/g, '_')}`;

const MAX_ITEMS = 100;

export const cartStorage = {
  async load(patientId) {
    try {
      const ids = JSON.parse((await SecureStore.getItemAsync(keyFor(patientId))) || '[]');
      return Array.isArray(ids) ? ids.filter(id => typeof id === 'string').slice(0, MAX_ITEMS) : [];
    } catch (error) {
      logger.warn('The saved cart could not be read, so it starts empty', error);
      return [];
    }
  },

  async save(patientId, ids) {
    try {
      if (ids.length > 0) await SecureStore.setItemAsync(keyFor(patientId), JSON.stringify(ids.slice(0, MAX_ITEMS)));
      else await SecureStore.deleteItemAsync(keyFor(patientId));
    } catch (error) {
      // The cart still works for this visit; it just is not remembered
      logger.warn('The cart could not be saved', error);
    }
  },
};
