import { BOOKING_MESSAGES, prepareBooking } from './bookingRules';

const NOW = Date.UTC(2026, 10, 8, 5, 0); // 8 Nov 2026, 10:30 in India
const base = { testIds: ['t1', 't2'], date: '2026-11-09', time: '09:00 AM - 11:00 AM', visitType: 'lab_visit' };
const homeDetails = {
  contactPhone: '+91 98765-43210',
  visitAddress: '  House 12, Test Street, Test Town  ',
  visitArea: ' Test \n Area ',
  visitPincode: '110075',
  visitLandmark: '',
};
const confirmedPin = { latitude: 28.59, longitude: 77.05, accuracy: 30, pinConfirmed: true };

describe('prepareBooking', () => {
  it('sends test IDs, date, time and visit type only, never prices', () => {
    const result = prepareBooking(base, NOW);
    expect(result).toEqual({
      ok: true,
      payload: { tests: ['t1', 't2'], appointmentDate: '2026-11-09', appointmentTime: '09:00 AM - 11:00 AM', visitType: 'lab_visit' },
    });
  });

  it('books a package by its ID alone: no test IDs and no prices', () => {
    const result = prepareBooking({ ...base, testIds: [], packageId: 'pkg_1' }, NOW);
    expect(result).toEqual({
      ok: true,
      payload: { packageId: 'pkg_1', appointmentDate: '2026-11-09', appointmentTime: '09:00 AM - 11:00 AM', visitType: 'lab_visit' },
    });
  });

  it('cleans home visit details the same way as the server', () => {
    const result = prepareBooking({ ...base, visitType: 'home_visit', details: homeDetails, location: confirmedPin }, NOW);
    expect(result.payload).toMatchObject({
      visitType: 'home_visit',
      contactPhone: '9876543210',
      visitAddress: 'House 12, Test Street, Test Town',
      visitArea: 'Test Area',
      visitPincode: '110075',
      visitLandmark: '',
      visitLocation: confirmedPin,
    });
  });

  it.each([
    ['no tests', { testIds: [] }, 'form', BOOKING_MESSAGES.noTests],
    ['a removed test still in the cart', { unavailableCount: 1 }, 'form', BOOKING_MESSAGES.unavailableTests],
    ['no date', { date: null }, 'date', BOOKING_MESSAGES.date],
    ['an impossible date', { date: '2026-02-30' }, 'date', BOOKING_MESSAGES.date],
    ['no time', { time: null }, 'time', BOOKING_MESSAGES.time],
    ['a slot that has ended', { date: '2026-11-08', time: '08:00 AM - 09:00 AM' }, 'time', BOOKING_MESSAGES.pastSlot],
  ])('refuses %s', (_, change, field, message) => {
    const result = prepareBooking({ ...base, ...change }, NOW);
    expect(result.ok).toBe(false);
    expect(result.errors[field]).toBe(message);
  });

  it.each([
    ['mobile number', { contactPhone: '12345' }, 'contactPhone', BOOKING_MESSAGES.phone],
    ['address', { visitAddress: 'Too short' }, 'visitAddress', BOOKING_MESSAGES.address],
    ['area', { visitArea: ' ' }, 'visitArea', BOOKING_MESSAGES.area],
    ['PIN code', { visitPincode: '012345' }, 'visitPincode', BOOKING_MESSAGES.pincode],
  ])('refuses a home visit with a bad %s', (_, change, field, message) => {
    const result = prepareBooking({ ...base, visitType: 'home_visit', details: { ...homeDetails, ...change }, location: confirmedPin }, NOW);
    expect(result.errors[field]).toBe(message);
  });

  it('needs a shared location and a confirmed pin for a home visit', () => {
    const home = { ...base, visitType: 'home_visit', details: homeDetails };
    expect(prepareBooking({ ...home, location: null }, NOW).errors.visitLocation).toBe(BOOKING_MESSAGES.location);
    expect(prepareBooking({ ...home, location: { ...confirmedPin, pinConfirmed: false } }, NOW).errors.visitLocation).toBe(BOOKING_MESSAGES.pin);
  });

  it('does not ask a lab visit for home details', () => {
    expect(prepareBooking({ ...base, details: {}, location: null }, NOW).ok).toBe(true);
  });
});
