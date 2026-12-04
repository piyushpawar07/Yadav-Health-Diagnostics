// Google Maps links for the lab and for home-visit pins. Opening these on Android hands them to the
// Google Maps app when it is installed.

const isHttps = value => /^https:\/\/[^\s]+$/i.test(String(value ?? ''));

// Coordinates the admin really set (0,0 is an empty form's default, in the sea off Africa)
export const hasCoordinates = ({ latitude, longitude }) =>
  Number.isFinite(latitude) &&
  Number.isFinite(longitude) &&
  Math.abs(latitude) <= 90 &&
  Math.abs(longitude) <= 180 &&
  !(latitude === 0 && longitude === 0);

// The lab's position for Google: its coordinates, or its written address when it has none
const labPlace = labInfo => (hasCoordinates(labInfo) ? `${labInfo.latitude},${labInfo.longitude}` : String(labInfo.address ?? ''));

// Turn-by-turn directions to a point
export const directionsUrl = (latitude, longitude) =>
  `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(`${latitude},${longitude}`)}&dir_action=navigate`;

// Directions to the lab: the same point the app's lab map shows
export const labDirectionsUrl = labInfo =>
  `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(labPlace(labInfo))}&dir_action=navigate`;

// The lab's own Google Maps link set by the admin (usually its Google listing), used only when it is a
// real https link
export const labMapLink = labInfo =>
  isHttps(labInfo.googleMapLink) ? labInfo.googleMapLink : `https://maps.google.com/?q=${encodeURIComponent(labPlace(labInfo))}`;
