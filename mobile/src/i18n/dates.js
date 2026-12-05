// Short weekday and month names in the current language. Digits stay 0–9 in both languages, matching
// prices, phone numbers and the website's dates.
import i18n from 'i18next';

const NAMES = {
  en: {
    weekdays: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'],
    months: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'],
    am: 'am',
    pm: 'pm',
  },
  mr: {
    weekdays: ['रवि', 'सोम', 'मंगळ', 'बुध', 'गुरु', 'शुक्र', 'शनि'],
    months: ['जाने.', 'फेब्रु.', 'मार्च', 'एप्रि.', 'मे', 'जून', 'जुलै', 'ऑग.', 'सप्टें.', 'ऑक्टो.', 'नोव्हें.', 'डिसें.'],
    am: 'म.पू.',
    pm: 'म.उ.',
  },
};

const names = () => NAMES[i18n.language] ?? NAMES.en;

export const weekdayName = index => names().weekdays[index];
export const monthName = index => names().months[index];
export const dayPeriod = hours => (hours < 12 ? names().am : names().pm);
