import { addDays, getSlotState, isSlotPast, isValidDate, nowInIndia, slotEndMinutes, upcomingDays } from './schedule';

// 8 Nov 2026, 10:30 in India (05:00 UTC)
const MORNING = Date.UTC(2026, 10, 8, 5, 0);
// 7 Nov 2026, 23:00 UTC is already 8 Nov in India (04:30)
const LATE_UTC = Date.UTC(2026, 10, 7, 23, 0);

describe('nowInIndia', () => {
  it('uses Indian time whatever the phone time zone is', () => {
    expect(nowInIndia(MORNING)).toEqual({ date: '2026-11-08', minutes: 10 * 60 + 30 });
    expect(nowInIndia(LATE_UTC).date).toBe('2026-11-08');
  });
});

describe('dates', () => {
  it('rejects impossible dates', () => {
    expect(isValidDate('2026-02-28')).toBe(true);
    expect(isValidDate('2026-02-30')).toBe(false);
    expect(isValidDate('8-11-2026')).toBe(false);
  });

  it('adds days across months and years', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
  });

  it('lists today and the next six days, like the website calendar', () => {
    const days = upcomingDays(7, MORNING);
    expect(days).toHaveLength(7);
    expect(days[0]).toMatchObject({ date: '2026-11-08', weekday: 'Sun', day: 8, month: 'Nov', isToday: true });
    expect(days[6].date).toBe('2026-11-14');
  });
});

describe('slots', () => {
  it('reads when a slot ends', () => {
    expect(slotEndMinutes('09:00 AM - 11:00 AM')).toBe(11 * 60);
    expect(slotEndMinutes('11:00 AM - 01:00 PM')).toBe(13 * 60);
    expect(slotEndMinutes('06:00 PM - 08:00 PM')).toBe(20 * 60);
  });

  it('treats a slot as passed once it has ended, like the server', () => {
    expect(isSlotPast('2026-11-08', '08:00 AM - 09:00 AM', MORNING)).toBe(true);
    // 09:00-11:00 can still be booked at 10:30
    expect(isSlotPast('2026-11-08', '09:00 AM - 11:00 AM', MORNING)).toBe(false);
    expect(isSlotPast('2026-11-07', '06:00 PM - 08:00 PM', MORNING)).toBe(true);
    expect(isSlotPast('2026-11-09', '08:00 AM - 09:00 AM', MORNING)).toBe(false);
  });

  it('describes each slot from the server reply', () => {
    const slot = { timeSlot: '04:00 PM - 06:00 PM', bookedCount: 1, maxSlots: 3, remainingSlots: 2, isFrozen: false };
    expect(getSlotState(slot, '2026-11-08', MORNING)).toEqual({ state: 'available', remaining: 2, booked: 1, capacity: 3 });
    expect(getSlotState({ ...slot, remainingSlots: 0, bookedCount: 3 }, '2026-11-08', MORNING).state).toBe('full');
    expect(getSlotState({ ...slot, isFrozen: true, remainingSlots: 0 }, '2026-11-08', MORNING).state).toBe('frozen');
    expect(getSlotState({ ...slot, timeSlot: '08:00 AM - 09:00 AM' }, '2026-11-08', MORNING).state).toBe('past');
  });
});
