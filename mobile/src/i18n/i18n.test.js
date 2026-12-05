import * as SecureStore from 'expo-secure-store';
import { toApiError } from '../api/errors';
import { BOOKING_MESSAGES, prepareBooking } from '../booking/bookingRules';
import { STATUS_DETAILS } from '../booking/bookingStatus';
import { formatDate, formatDateTime } from '../utils/format';
import { signInSchema, validate } from '../validation/auth';
import i18n, { loadSavedLanguage, setAppLanguage } from './index';
import en from './locales/en';
import mr from './locales/mr';

jest.mock('expo-secure-store', () => ({ getItemAsync: jest.fn(), setItemAsync: jest.fn() }));

const flatten = (object, prefix = '') =>
  Object.entries(object).flatMap(([key, value]) =>
    typeof value === 'string' ? [[`${prefix}${key}`, value]] : flatten(value, `${prefix}${key}.`)
  );
const placeholders = text => [...text.matchAll(/{{\s*(\w+)\s*}}/g)].map(match => match[1]).sort();

afterEach(() => i18n.changeLanguage('en'));

describe('translations', () => {
  it('has the same keys and placeholders in English and Marathi', () => {
    const english = Object.fromEntries(flatten(en));
    const marathi = Object.fromEntries(flatten(mr));
    expect(Object.keys(marathi).sort()).toEqual(Object.keys(english).sort());
    for (const [key, text] of Object.entries(english)) {
      expect([key, placeholders(marathi[key])]).toEqual([key, placeholders(text)]);
      expect([key, marathi[key].trim().length > 0]).toEqual([key, true]);
    }
  });

  it('switches text that is defined once at the top of a file', async () => {
    expect(STATUS_DETAILS.pending.label).toBe('Pending');
    await i18n.changeLanguage('mr');
    expect(STATUS_DETAILS.pending.label).toBe('प्रलंबित');
    expect(BOOKING_MESSAGES.phone).toBe('घरभेटीसाठी कृपया योग्य 10 अंकी मोबाइल नंबर टाका.');
  });

  it('translates form checks when they run', async () => {
    await i18n.changeLanguage('mr');
    const result = validate(signInSchema, { method: 'phone', identifier: '123', password: '' });
    expect(result.errors).toEqual({ identifier: 'योग्य 10 अंकी मोबाइल नंबर टाका.', password: 'आपला पासवर्ड टाका.' });

    const booking = prepareBooking({ testIds: ['t1'], date: '', time: '', visitType: 'lab_visit' });
    expect(booking.errors.date).toBe('कृपया योग्य तारीख निवडा.');
  });

  it('shows dates with Marathi month names and the same digits', async () => {
    expect(formatDate('2026-11-08')).toBe('Sun, 8 Nov 2026');
    await i18n.changeLanguage('mr');
    expect(formatDate('2026-11-08')).toBe('रवि, 8 नोव्हें. 2026');
    expect(formatDateTime('2026-11-08T09:35:00Z')).toBe('8 नोव्हें. 2026, 3:05 म.उ.');
  });
});

describe('server errors', () => {
  const rejected = (status, data) => ({ response: { status, data, headers: {} } });

  it('keeps the server\'s own English text in English', () => {
    const error = toApiError(rejected(401, { error: 'Invalid email/phone address or password combination.', code: 'INVALID_CREDENTIALS' }));
    expect(error.message).toBe('Invalid email/phone address or password combination.');
    expect(error.code).toBe('INVALID_CREDENTIALS');
  });

  it('translates known error codes, with their values, in Marathi', async () => {
    await i18n.changeLanguage('mr');
    expect(toApiError(rejected(401, { error: 'x', code: 'INVALID_CREDENTIALS' })).message).toBe('ईमेल/मोबाइल किंवा पासवर्ड चुकीचा आहे.');
    expect(toApiError(rejected(429, { error: 'x', code: 'RATE_LIMITED', params: { minutes: 15 } })).message).toBe(
      'खूप जास्त प्रयत्न झाले. कृपया 15 मिनिटे थांबा आणि पुन्हा प्रयत्न करा.'
    );
  });

  it('falls back to the server text for a code the app does not know', async () => {
    await i18n.changeLanguage('mr');
    expect(toApiError(rejected(400, { error: 'Something new.', code: 'NOT_A_KNOWN_CODE' })).message).toBe('Something new.');
  });
});

describe('saving the choice', () => {
  it('saves the chosen language and restores it at the next start', async () => {
    await setAppLanguage('mr');
    expect(SecureStore.setItemAsync).toHaveBeenCalledWith('yhd.language', 'mr');

    await i18n.changeLanguage('en');
    SecureStore.getItemAsync.mockResolvedValue('mr');
    await loadSavedLanguage();
    expect(i18n.language).toBe('mr');
  });

  it('ignores an unknown saved value', async () => {
    SecureStore.getItemAsync.mockResolvedValue('fr');
    await loadSavedLanguage();
    expect(i18n.language).toBe('en');
  });
});
