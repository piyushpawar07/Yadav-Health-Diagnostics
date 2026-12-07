import { ApiError } from './errors';
import { parseReply } from './parseReply';
import { catalogReplySchema, labInfoReplySchema, myBookingsReplySchema, sessionSchema } from './schemas';

const user = {
  id: 'u_1',
  name: 'Test Patient',
  email: 'patient@example.test',
  role: 'patient',
  phone: '9000000002',
  address: '',
  createdAt: '2026-01-01T00:00:00.000Z',
};

const serverTest = {
  id: 't1',
  testName: 'Complete Blood Count (CBC)',
  category: 'Haematology',
  description: 'Blood cells',
  preparationInstructions: '',
  sampleType: 'Whole Blood',
  reportTime: '12 Hours',
  sellingPrice: 299,
  isActive: true,
  createdAt: '2026-01-01',
  pricing: { originalPrice: 299, discountPercent: 10, discountAmount: 30, finalPrice: 269 },
};

describe('parseReply', () => {
  it('accepts a sign-in reply and drops fields the app does not use', () => {
    const reply = parseReply(sessionSchema, { token: 'x'.repeat(40), user: { ...user, resetToken: 'abc', resetTokenExpires: 1 } }, 'sign in');
    expect(reply.user).toEqual(user);
    expect(reply.user).not.toHaveProperty('resetToken');
  });

  it('rejects an unknown role instead of guessing', () => {
    expect(() => parseReply(sessionSchema, { token: 'x'.repeat(40), user: { ...user, role: 'superuser' } }, 'sign in')).toThrow(ApiError);
  });

  it('rejects an HTML page, for example when the backend address is wrong', () => {
    expect(() => parseReply(labInfoReplySchema, '<!doctype html><html></html>', 'lab details')).toThrow(ApiError);
  });
});

describe('catalogue reply', () => {
  it('never keeps an internal base price, even if a server sent one', () => {
    const { tests } = catalogReplySchema.parse({ tests: [{ ...serverTest, basePrice: 120 }], activeOffer: null });
    expect(tests[0]).not.toHaveProperty('basePrice');
    expect(tests[0].pricing.finalPrice).toBe(269);
  });

  it('uses the selling price when a server sends no festival pricing, like the website', () => {
    const { pricing, ...withoutPricing } = serverTest;
    const { tests } = catalogReplySchema.parse({ tests: [{ ...withoutPricing, sellingPrice: 500 }] });
    expect(pricing.finalPrice).toBe(269); // the fixture's own pricing, unused here
    expect(tests[0].pricing).toEqual({ originalPrice: 500, discountPercent: 0, discountAmount: 0, finalPrice: 500 });
  });

  it('skips one damaged test instead of hiding the whole catalogue', () => {
    const { tests, activeOffer } = catalogReplySchema.parse({ tests: [serverTest, { id: 't2' }, null] });
    expect(tests.map(t => t.id)).toEqual(['t1']);
    expect(activeOffer).toBeNull();
  });

  it('ignores a damaged offer instead of failing', () => {
    expect(catalogReplySchema.parse({ tests: [], activeOffer: { name: 5 } }).activeOffer).toBeNull();
  });
});

describe('bookings reply', () => {
  it('treats old bookings without a visit type as home visits, like the backend', () => {
    const booking = { id: 'b1', patientId: 'u_1', tests: [], totalAmount: 0, appointmentDate: '2026-11-09', appointmentTime: '09:00 AM - 11:00 AM', status: 'pending', createdAt: '2026-11-08' };
    expect(myBookingsReplySchema.parse({ bookings: [booking] }).bookings[0].visitType).toBe('home_visit');
  });
});

describe('health packages', () => {
  const pkg = {
    id: 'pkg_1', name: 'Full Body', description: 'Yearly', packagePrice: 999, regularTotal: 1269, savings: 270,
    startsAt: '2026-11-01T00:00:00.000Z', endsAt: '2026-12-01T00:00:00.000Z', posterUrl: '/api/packages/pkg_1/poster?v=1',
    tests: [{ id: 't1', testName: 'CBC', regularPrice: 299, sampleType: 'Blood', reportTime: '12 Hours' }],
  };
  const booking = { id: 'b1', patientId: 'u_1', tests: [{ id: 't1', testName: 'CBC', sellingPrice: 299 }], totalAmount: 250, appointmentDate: '2026-11-09', appointmentTime: '09:00 AM - 11:00 AM', status: 'pending', visitType: 'lab_visit', createdAt: '2026-11-08' };
  const snapshot = { id: 'pkg_1', name: 'Full Body', description: '', packagePrice: 250, regularTotal: 299, tests: [{ id: 't1', testName: 'CBC', regularPrice: 299, packageShare: 250 }] };

  it('keeps the running packages the catalogue sends', () => {
    expect(catalogReplySchema.parse({ tests: [], activeOffer: null, packages: [pkg] }).packages).toEqual([pkg]);
  });

  it('works with a server that sends no packages, and skips a damaged one', () => {
    expect(catalogReplySchema.parse({ tests: [] }).packages).toEqual([]);
    expect(catalogReplySchema.parse({ tests: [], packages: 'bad' }).packages).toEqual([]);
    expect(catalogReplySchema.parse({ tests: [], packages: [pkg, { id: 'x' }, { ...pkg, id: 'pkg_2', tests: [] }] }).packages.map(p => p.id)).toEqual(['pkg_1']);
  });

  it('keeps the package snapshot on a booking, and keeps the booking if the snapshot is damaged', () => {
    expect(myBookingsReplySchema.parse({ bookings: [{ ...booking, package: snapshot }] }).bookings[0].package).toEqual(snapshot);
    const [kept] = myBookingsReplySchema.parse({ bookings: [{ ...booking, package: { name: 5 } }] }).bookings;
    expect(kept.id).toBe('b1');
    expect(kept.package).toBeUndefined();
    expect(myBookingsReplySchema.parse({ bookings: [booking] }).bookings[0]).not.toHaveProperty('package');
  });
});
