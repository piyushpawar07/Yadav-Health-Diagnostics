import { formatDate, formatDateTime, formatPercent, formatRupees, formatShortDateTime } from './format';

describe('formatRupees', () => {
  it.each([
    [0, '₹0'],
    [299, '₹299'],
    [1234, '₹1,234'],
    [123456, '₹1,23,456'],
    [12345678, '₹1,23,45,678'],
    [299.5, '₹299.50'],
    [-50, '-₹50'],
  ])('formats %p as %s (Indian grouping)', (amount, expected) => {
    expect(formatRupees(amount)).toBe(expected);
  });

  it('never shows NaN', () => {
    expect(formatRupees(undefined)).toBe('₹–');
  });
});

describe('dates', () => {
  it('formats a calendar date without any time zone shift', () => {
    expect(formatDate('2026-11-08')).toBe('Sun, 8 Nov 2026');
  });

  it('shows server times in Indian time', () => {
    // 18:30 UTC is midnight in India
    expect(formatDateTime('2026-11-07T18:30:00.000Z')).toBe('8 Nov 2026, 12:00 am');
    expect(formatDateTime('2026-11-08T09:35:00.000Z')).toBe('8 Nov 2026, 3:05 pm');
    expect(formatShortDateTime('2026-11-08T09:35:00.000Z')).toBe('8 Nov, 3:05 pm');
  });

  it('formats percentages like the website', () => {
    expect(formatPercent(10)).toBe('10%');
    expect(formatPercent(12.5)).toBe('12.5%');
    expect(formatPercent(33.333)).toBe('33.33%');
  });
});
