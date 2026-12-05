// Dates and slot times, worked out in Indian time (IST) exactly like the backend
// (backend/controllers/bookingController.ts), so the app never offers a slot the server will refuse.
// The server checks everything again; these rules only keep the screen honest.

export const IST_OFFSET_MINUTES = 5.5 * 60;
const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

const pad = value => String(value).padStart(2, '0');

// Today's date and the minutes since midnight in India, whatever the phone's own time zone is
export function nowInIndia(now = Date.now()) {
  const ist = new Date(now + IST_OFFSET_MINUTES * 60 * 1000);
  return {
    date: `${ist.getUTCFullYear()}-${pad(ist.getUTCMonth() + 1)}-${pad(ist.getUTCDate())}`,
    minutes: ist.getUTCHours() * 60 + ist.getUTCMinutes(),
  };
}

export function isValidDate(date) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(date))) return false;
  const parsed = new Date(`${date}T00:00:00Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === date;
}

export function addDays(date, days) {
  const parsed = new Date(`${date}T00:00:00Z`);
  parsed.setUTCDate(parsed.getUTCDate() + days);
  return parsed.toISOString().slice(0, 10);
}

// The date's parts for a calendar card: { weekday: 'Sun', day: 8, month: 'Nov', year: 2026 }
export function describeDate(date) {
  const parsed = new Date(`${date}T00:00:00Z`);
  return {
    weekday: WEEKDAYS[parsed.getUTCDay()],
    day: parsed.getUTCDate(),
    month: MONTHS[parsed.getUTCMonth()],
    year: parsed.getUTCFullYear(),
  };
}

// The website's day-by-day calendar: today and the next six days
export function upcomingDays(count = 7, now = Date.now()) {
  const today = nowInIndia(now).date;
  return Array.from({ length: count }, (_, index) => {
    const date = addDays(today, index);
    return { date, ...describeDate(date), isToday: index === 0 };
  });
}

// "09:00 AM - 11:00 AM" → minutes after midnight at which the slot ends (the backend's rule)
export function slotEndMinutes(slot) {
  const match = /-\s*(\d{1,2}):(\d{2})\s*(AM|PM)$/i.exec(String(slot));
  if (!match) return 0;
  let hours = Number(match[1]) % 12;
  if (match[3].toUpperCase() === 'PM') hours += 12;
  return hours * 60 + Number(match[2]);
}

// A slot can be booked until it ends, the same as on the server
export function isSlotPast(date, slot, now = Date.now()) {
  const india = nowInIndia(now);
  return date < india.date || (date === india.date && india.minutes >= slotEndMinutes(slot));
}

export function isDatePast(date, now = Date.now()) {
  return date < nowInIndia(now).date;
}

/**
 * What a slot from /api/slots/availability means for the patient.
 * @returns {{ state: 'past'|'frozen'|'full'|'available', remaining: number, booked: number, capacity: number }}
 */
export function getSlotState(slot, date, now = Date.now()) {
  const base = { remaining: slot.remainingSlots, booked: slot.bookedCount, capacity: slot.maxSlots };
  if (isSlotPast(date, slot.timeSlot, now)) return { ...base, state: 'past' };
  if (slot.isFrozen) return { ...base, state: 'frozen' };
  if (slot.remainingSlots <= 0) return { ...base, state: 'full' };
  return { ...base, state: 'available' };
}

// A calendar date picked on the phone → "2026-11-08", using the day the patient tapped
export function toDateString(localDate) {
  return `${localDate.getFullYear()}-${pad(localDate.getMonth() + 1)}-${pad(localDate.getDate())}`;
}

// "2026-11-08" → a Date at local midnight, for the phone's date picker
export function fromDateString(date) {
  const [year, month, day] = date.split('-').map(Number);
  return new Date(year, month - 1, day);
}
