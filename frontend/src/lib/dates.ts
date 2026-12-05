import { intlLocale } from '../i18n';

const parseLocalDate = (dateStr: string) => {
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
};

// Short weekday, day and month for the booking calendar, in the current language
export function calendarDayParts(dateStr: string, lng?: string) {
  const date = parseLocalDate(dateStr);
  const locale = intlLocale(lng);
  return {
    dayName: new Intl.DateTimeFormat(locale, { weekday: 'short' }).format(date),
    day: String(date.getDate()),
    month: new Intl.DateTimeFormat(locale, { month: 'short' }).format(date),
  };
}

export function formatDate(value: string | Date, lng?: string, options: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'short', year: 'numeric' }) {
  const date = typeof value === 'string' ? new Date(value) : value;
  if (Number.isNaN(date.getTime())) return String(value);
  return new Intl.DateTimeFormat(intlLocale(lng), options).format(date);
}

// Month labels for charts, January..December
export function monthShortNames(lng?: string) {
  const fmt = new Intl.DateTimeFormat(intlLocale(lng), { month: 'short' });
  return Array.from({ length: 12 }, (_, i) => fmt.format(new Date(2026, i, 1)));
}
