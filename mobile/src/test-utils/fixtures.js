// Made-up data and helpers for screen tests. Nothing here talks to a server.
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render } from '@testing-library/react-native';

export const pricing = (originalPrice, discountPercent = 0) => {
  const finalPrice = Math.round(originalPrice * (1 - discountPercent / 100));
  return { originalPrice, discountPercent, discountAmount: originalPrice - finalPrice, finalPrice };
};

export const makeTest = (id, testName, category, price, discountPercent = 0) => ({
  id,
  testName,
  category,
  description: `${testName} description`,
  preparationInstructions: '',
  sampleType: 'Serum',
  reportTime: '12 Hours',
  sellingPrice: price,
  pricing: pricing(price, discountPercent),
});

export const TESTS = [
  makeTest('t_cbc', 'Complete Blood Count (CBC)', 'Haematology', 299),
  makeTest('t_lipid', 'Lipid Profile (Cholesterol Panel)', 'Biochemistry', 420),
  makeTest('t_lft', 'Liver Function Test (LFT)', 'Biochemistry', 600),
];

export const LAB_INFO = {
  labName: 'Test Lab',
  address: 'Plot 1, Test Road, Test City',
  phone: '+91 90000 00000',
  email: 'lab@example.test',
  openingHours: 'Mon - Sat: 07:00 AM - 09:00 PM',
  googleMapLink: 'https://maps.google.com/?q=Test+Lab',
  latitude: 28.59,
  longitude: 77.05,
};

export const slotsFor = (remaining = 3) =>
  ['08:00 AM - 09:00 AM', '09:00 AM - 11:00 AM', '11:00 AM - 01:00 PM', '01:00 PM - 03:00 PM', '04:00 PM - 06:00 PM', '06:00 PM - 08:00 PM'].map(
    timeSlot => ({ timeSlot, bookedCount: 3 - remaining, maxSlots: 3, remainingSlots: remaining, isFrozen: false })
  );

// Renders with a data cache already holding the given server replies, so screens never fetch
export async function renderWithData(ui, entries = []) {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity } } });
  for (const [key, value] of entries) queryClient.setQueryData(key, value);
  const view = await render(<QueryClientProvider client={queryClient}>{ui}</QueryClientProvider>);
  return { queryClient, ...view };
}

// A running health package as GET /api/tests sends it (made-up)
export const PACKAGE = {
  id: 'pkg_000000000001',
  name: 'Full Body Checkup',
  description: 'Blood count and cholesterol',
  packagePrice: 599,
  regularTotal: 719,
  savings: 120,
  startsAt: '2026-11-01T00:00:00.000Z',
  endsAt: '2099-12-31T00:00:00.000Z',
  posterUrl: null,
  tests: [
    { id: 't_cbc', testName: 'Complete Blood Count (CBC)', regularPrice: 299, sampleType: 'Whole Blood', reportTime: '12 Hours' },
    { id: 't_lipid', testName: 'Lipid Profile (Cholesterol Panel)', regularPrice: 420, sampleType: 'Serum', reportTime: '12 Hours' },
  ],
};
