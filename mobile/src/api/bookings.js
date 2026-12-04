import { useQuery } from '@tanstack/react-query';
import { apiClient } from './client';
import { endpoints } from './endpoints';
import { parseReply } from './parseReply';
import { queryKeys } from './queryKeys';
import { bookingReplySchema, myBookingsReplySchema, slotsReplySchema } from './schemas';

const newestFirst = (a, b) => (b.createdAt ?? '').localeCompare(a.createdAt ?? '');

// The signed-in patient's own bookings. The server only ever returns the caller's bookings.
export async function fetchMyBookings() {
  const { data } = await apiClient.get(endpoints.bookings.mine);
  return parseReply(myBookingsReplySchema, data, 'my bookings').bookings.sort(newestFirst);
}

/**
 * @param {{ subscribed?: boolean }} options subscribed: false while the screen is hidden, so status
 *   changes made by the lab are checked only while the patient is looking (every minute, and at once
 *   when the screen or the app comes back to the front).
 */
export function useMyBookings({ subscribed = true } = {}) {
  return useQuery({
    queryKey: queryKeys.myBookings,
    queryFn: fetchMyBookings,
    staleTime: 15 * 1000,
    refetchInterval: 60 * 1000,
    subscribed,
  });
}

// Free places in each time slot of one day
export async function fetchSlots(date) {
  const { data } = await apiClient.get(endpoints.slots.availability, { params: { date } });
  return parseReply(slotsReplySchema, data, 'slot availability').slots;
}

export function useSlots(date, { subscribed = true } = {}) {
  return useQuery({
    queryKey: queryKeys.slots(date),
    queryFn: () => fetchSlots(date),
    enabled: Boolean(date),
    staleTime: 10 * 1000,
    subscribed,
  });
}

// payload comes from prepareBooking (src/booking/bookingRules.js): test IDs only, never prices
export async function createBookingRequest(payload) {
  const { data } = await apiClient.post(endpoints.bookings.create, payload);
  return parseReply(bookingReplySchema, data, 'booking').booking;
}
