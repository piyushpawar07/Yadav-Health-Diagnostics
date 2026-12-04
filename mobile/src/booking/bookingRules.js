// The booking form's checks, copied from the backend (getHomeVisitDetails and processBooking in
// backend/controllers/bookingController.ts) with the same messages, so the app catches mistakes before
// sending. The server checks everything again and its answer is the one that counts.
import { z } from 'zod';
import { normalizeMobile } from '../validation/auth';
import { isSlotPast, isValidDate } from './schedule';

export const BOOKING_MESSAGES = {
  noTests: 'Please select at least one lab test to schedule an appointment.',
  unavailableTests: 'Some tests in your cart are no longer offered. Please remove them first.',
  date: 'Please choose a valid appointment date.',
  time: 'Please choose one of the listed time slots.',
  pastSlot: 'This time slot has already passed. Please select a later time slot.',
  phone: 'Please enter a valid 10-digit mobile number for the home visit.',
  address: 'Please enter your full address for the home visit.',
  area: 'Please enter your village or area name for the home visit.',
  pincode: 'Please enter a valid 6-digit PIN code for the home visit.',
  location: 'Please share your current location for the home visit.',
  pin: 'Please confirm the map pin is on the correct place for the home visit.',
};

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
    if (!valid) ctx.addIssue({ code: 'custom', message: BOOKING_MESSAGES.location });
    else if (location.pinConfirmed !== true) ctx.addIssue({ code: 'custom', message: BOOKING_MESSAGES.pin });
  });

// What the backend stores for a home visit, cleaned the same way it cleans it
export const homeVisitSchema = z.object({
  contactPhone: z
    .string()
    .transform(normalizeMobile)
    .refine(value => /^[6-9]\d{9}$/.test(value), BOOKING_MESSAGES.phone),
  visitAddress: z.string().trim().min(10, BOOKING_MESSAGES.address).max(FIELD_LIMITS.address, BOOKING_MESSAGES.address),
  // Collapsed to one line, as the backend does for its Telegram alerts
  visitArea: z
    .string()
    .transform(value => value.replace(/\s+/g, ' ').trim())
    .refine(value => value.length >= 2 && value.length <= FIELD_LIMITS.area, BOOKING_MESSAGES.area),
  visitPincode: z.string().trim().regex(/^[1-9]\d{5}$/, BOOKING_MESSAGES.pincode),
  visitLandmark: z
    .string()
    .default('')
    .transform(value => value.trim().slice(0, FIELD_LIMITS.landmark)),
  visitLocation: locationSchema,
});

/**
 * Checks a booking before it is sent.
 * @returns {{ ok: true, payload: object } | { ok: false, errors: Record<string, string> }}
 *   payload is the exact body for POST /api/bookings. It holds only test IDs: prices are never sent.
 */
export function prepareBooking({ testIds, unavailableCount = 0, date, time, visitType, details, location }, now = Date.now()) {
  const errors = {};
  if (!testIds?.length) errors.form = BOOKING_MESSAGES.noTests;
  else if (unavailableCount > 0) errors.form = BOOKING_MESSAGES.unavailableTests;

  if (!date || !isValidDate(date)) errors.date = BOOKING_MESSAGES.date;
  else if (!time) errors.time = BOOKING_MESSAGES.time;
  else if (isSlotPast(date, time, now)) errors.time = BOOKING_MESSAGES.pastSlot;

  let homeVisit = null;
  if (visitType === 'home_visit') {
    const result = homeVisitSchema.safeParse({ ...details, visitLocation: location });
    if (result.success) homeVisit = result.data;
    else for (const issue of result.error.issues) errors[issue.path[0]] ??= issue.message;
  }

  if (Object.keys(errors).length > 0) return { ok: false, errors };
  return {
    ok: true,
    payload: {
      tests: testIds,
      appointmentDate: date,
      appointmentTime: time,
      visitType: visitType === 'lab_visit' ? 'lab_visit' : 'home_visit',
      ...homeVisit,
    },
  };
}

// The order the website lists form problems in, used to show the first one at the top of the form
export const ERROR_ORDER = ['form', 'date', 'time', 'contactPhone', 'visitAddress', 'visitArea', 'visitPincode', 'visitLocation'];
