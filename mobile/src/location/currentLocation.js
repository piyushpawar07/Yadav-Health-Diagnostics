// The phone's current position for a home visit, asked for only when the patient taps the button,
// the same moment the website asks. The position is sent once with the booking and never tracked.
import * as Location from 'expo-location';
import { translatedMap } from '../i18n';

export class LocationError extends Error {
  /** @param {'services-off'|'denied'|'blocked'|'timeout'|'unavailable'} kind */
  constructor(kind, message) {
    super(message);
    this.name = 'LocationError';
    this.kind = kind;
  }
}

// Adapted from the website's messages (frontend/src/components/HomeVisit.tsx)
export const LOCATION_MESSAGES = translatedMap({
  'services-off': 'location.servicesOff',
  denied: 'location.denied',
  blocked: 'location.blocked',
  timeout: 'location.timeout',
  unavailable: 'location.unavailable',
});

const TIMEOUT_MS = 20 * 1000;

const withTimeout = (promise, ms) =>
  Promise.race([
    promise,
    new Promise((_, reject) => setTimeout(() => reject(new LocationError('timeout', LOCATION_MESSAGES.timeout)), ms)),
  ]);

/** @returns {Promise<{ latitude: number, longitude: number, accuracy: number }>} accuracy in metres */
export async function getCurrentLocation() {
  if (!(await Location.hasServicesEnabledAsync())) {
    throw new LocationError('services-off', LOCATION_MESSAGES['services-off']);
  }
  const permission = await Location.requestForegroundPermissionsAsync();
  if (permission.status !== 'granted') {
    const kind = permission.canAskAgain === false ? 'blocked' : 'denied';
    throw new LocationError(kind, LOCATION_MESSAGES[kind]);
  }
  try {
    const { coords } = await withTimeout(Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High }), TIMEOUT_MS);
    return { latitude: coords.latitude, longitude: coords.longitude, accuracy: Math.max(0, Math.round(coords.accuracy ?? 0)) };
  } catch (error) {
    if (error instanceof LocationError) throw error;
    throw new LocationError('unavailable', LOCATION_MESSAGES.unavailable);
  }
}
