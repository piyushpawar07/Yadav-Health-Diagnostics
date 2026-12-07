// The booking form's checks, copied from the backend (getHomeVisitDetails and processBooking in
// backend/controllers/bookingController.ts) with the same messages, so the app catches mistakes before
// sending. The server checks everything again and its answer is the one that counts.
import { z } from 'zod';
import { translate, translatedMap } from '../i18n';
import { normalizeMobile } from '../validation/auth';
import { isSlotPast, isValidDate } from './schedule';

// Translation keys. The schemas below keep the keys; messages are translated when the form is checked,
// so they follow the language the user picks.
const MESSAGE_KEYS = {
  noTests: 'errors.BOOKING_TESTS_REQUIRED',
  unavailableTests: 'booking.unavailableTests',
  date: 'booking.invalidDate',
  time: 'booking.chooseSlot',
  pastSlot: 'booking.pastSlot',
  phone: 'errors.VISIT_PHONE_INVALID',
  address: 'errors.VISIT_ADDRESS_REQUIRED',
  area: 'errors.VISIT_AREA_REQUIRED',
  pincode: 'errors.VISIT_PINCODE_INVALID',
  location: 'errors.VISIT_LOCATION_REQUIRED',
  pin: 'errors.VISIT_PIN_UNCONFIRMED',
};

export const BOOKING_MESSAGES = translatedMap(MESSAGE_KEYS);

export const FIELD_LIMITS = { address: 300, area: 80, pincode: 6, landmark: 150 };

const locationSchema = z
  .object({
    latitude: z.number(),
    longitude: z.number(),
    accuracy: z.number(),
    pinConfirmed: z.boolean().optional(),
  })
  .nullable()
  .superRefine((location, ctx) => {
    const valid =
      location &&
      Math.abs(location.latitude) <= 90 &&
      Math.abs(location.longitude) <= 180 &&
      location.accuracy >= 0;
    if (!valid) ctx.addIssue({ code: 'custom', message: MESSAGE_KEYS.location });
    else if (location.pinConfirmed !== true) ctx.addIssue({ code: 'custom', message: MESSAGE_KEYS.pin });
  });

// What the backend stores for a home visit, cleaned the same way it cleans it
export const homeVisitSchema = z.object({
  contactPhone: z
    .string()
    .transform(normalizeMobile)
    .refine(value => /^[6-9]\d{9}$/.test(value), MESSAGE_KEYS.phone),
  visitAddress: z.string().trim().min(10, MESSAGE_KEYS.address).max(FIELD_LIMITS.address, MESSAGE_KEYS.address),
  // Collapsed to one line, as the backend does for its Telegram alerts
  visitArea: z
    .string()
    .transform(value => value.replace(/\s+/g, ' ').trim())
    .refine(value => value.length >= 2 && value.length <= FIELD_LIMITS.area, MESSAGE_KEYS.area),
  visitPincode: z.string().trim().regex(/^[1-9]\d{5}$/, MESSAGE_KEYS.pincode),
  visitLandmark: z
    .string()
    .default('')
    .transform(value => value.trim().slice(0, FIELD_LIMITS.landmark)),
  visitLocation: locationSchema,
});

/**
 * Checks a booking before it is sent.
 * @param packageId for a health package booking: then only the package ID is sent (no test IDs), and the
 *   server sets its tests and price. A package is always booked on its own.
 * @returns {{ ok: true, payload: object } | { ok: false, errors: Record<string, string> }}
 *   payload is the exact body for POST /api/bookings. It holds only IDs: prices are never sent.
 */
export function prepareBooking({ testIds, packageId, unavailableCount = 0, date, time, visitType, details, location }, now = Date.now()) {
  const errors = {};
  if (packageId) {
    // Checked by the server: the package must still be running
  } else if (!testIds?.length) errors.form = BOOKING_MESSAGES.noTests;
  else if (unavailableCount > 0) errors.form = BOOKING_MESSAGES.unavailableTests;

  if (!date || !isValidDate(date)) errors.date = BOOKING_MESSAGES.date;
  else if (!time) errors.time = BOOKING_MESSAGES.time;
  else if (isSlotPast(date, time, now)) errors.time = BOOKING_MESSAGES.pastSlot;

  let homeVisit = null;
  if (visitType === 'home_visit') {
    const result = homeVisitSchema.safeParse({ ...details, visitLocation: location });
    if (result.success) homeVisit = result.data;
    else for (const issue of result.error.issues) errors[issue.path[0]] ??= translate(issue.message);
  }

  if (Object.keys(errors).length > 0) return { ok: false, errors };
  return {
    ok: true,
    payload: {
      ...(packageId ? { packageId } : { tests: testIds }),
      appointmentDate: date,
      appointmentTime: time,
      visitType: visitType === 'lab_visit' ? 'lab_visit' : 'home_visit',
      ...homeVisit,
    },
  };
}

// The order the website lists form problems in, used to show the first one at the top of the form
export const ERROR_ORDER = ['form', 'date', 'time', 'contactPhone', 'visitAddress', 'visitArea', 'visitPincode', 'visitLocation'];
