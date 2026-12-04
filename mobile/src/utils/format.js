// Display formatting. Written by hand instead of with toLocaleString, so the result is the same on every
// phone, whatever its language settings.
import { IST_OFFSET_MINUTES } from '../booking/schedule';

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

// Indian digit grouping, like the website: 1234567 → ₹12,34,567. Paise are shown only when present.
export function formatRupees(amount) {
  const value = Number(amount);
  if (!Number.isFinite(value)) return '₹–';
  const [whole, fraction] = Math.abs(value).toFixed(2).split('.');
  const lastThree = whole.slice(-3);
  const rest = whole.slice(0, -3);
  const grouped = rest ? `${rest.replace(/\B(?=(\d{2})+(?!\d))/g, ',')},${lastThree}` : lastThree;
  return `${value < 0 ? '-' : ''}₹${grouped}${fraction === '00' ? '' : `.${fraction}`}`;
}

// 12.5 → "12.5%", 10 → "10%" (the website's formatPercent)
export const formatPercent = percent => `${Number(Number(percent).toFixed(2))}%`;

// "2026-11-08" → "Sun, 8 Nov 2026". Appointment dates are calendar days, so no time zone applies.
export function formatDate(date) {
  const parsed = new Date(`${date}T00:00:00Z`);
  if (Number.isNaN(parsed.getTime())) return String(date ?? '');
  return `${WEEKDAYS[parsed.getUTCDay()]}, ${parsed.getUTCDate()} ${MONTHS[parsed.getUTCMonth()]} ${parsed.getUTCFullYear()}`;
}

// An ISO time from the server → "8 Nov 2026, 3:05 pm" in Indian time, the lab's time zone
export function formatDateTime(iso) {
  const time = new Date(iso).getTime();
  if (Number.isNaN(time)) return '';
  const ist = new Date(time + IST_OFFSET_MINUTES * 60 * 1000);
  const hours = ist.getUTCHours();
  const minutes = String(ist.getUTCMinutes()).padStart(2, '0');
  const clock = `${hours % 12 || 12}:${minutes} ${hours < 12 ? 'am' : 'pm'}`;
  return `${ist.getUTCDate()} ${MONTHS[ist.getUTCMonth()]} ${ist.getUTCFullYear()}, ${clock}`;
}

// An offer's end time, shown like the website's banner: "8 Nov, 11:59 pm"
export function formatShortDateTime(iso) {
  const full = formatDateTime(iso);
  return full.replace(/ \d{4},/, ',');
}
