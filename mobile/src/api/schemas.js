// The shape of each backend reply the app uses, matching frontend/src/types.ts. Checking replies means a
// changed or broken response shows a clear error instead of crashing a screen. Fields the app does not
// list are dropped, so unexpected data (an internal base price, reset-token fields) is never kept.
// This file only uses Zod, so scripts/check-patient-api.mjs can check the real backend with it.
import { z } from 'zod';

// A list where one damaged record is skipped instead of hiding the whole list
const listOf = itemSchema =>
  z.array(z.unknown()).transform(items =>
    items.flatMap(item => {
      const result = itemSchema.safeParse(item);
      return result.success ? [result.data] : [];
    })
  );

const money = z.number().finite().nonnegative();

export const userSchema = z.object({
  id: z.string().min(1),
  name: z.string(),
  email: z.string(),
  role: z.enum(['patient', 'admin']),
  phone: z.string().default(''),
  address: z.string().default(''),
  createdAt: z.string().optional(),
});

// Reply from /auth/login and /auth/register
export const sessionSchema = z.object({
  token: z.string().min(20),
  user: userSchema,
});

// Reply from /auth/google: signed in, a new patient who must add a mobile number, or an existing
// account that must confirm its password once (sent with status 409)
export const googleReplySchema = z.discriminatedUnion('status', [
  z.object({ status: z.literal('signed_in'), token: z.string().min(20), user: userSchema }),
  z.object({
    status: z.literal('signup_required'),
    signupToken: z.string().min(1),
    profile: z.object({ name: z.string(), email: z.string() }),
  }),
  z.object({ status: z.literal('link_required'), linkToken: z.string().min(1), email: z.string() }),
]);

// Reply from /auth/me
export const currentUserSchema = z.object({ user: userSchema });

// Reply from /auth/forgot-password
export const messageSchema = z.object({ message: z.string() });

export const labInfoSchema = z.object({
  labName: z.string(),
  address: z.string(),
  phone: z.string(),
  email: z.string(),
  openingHours: z.string(),
  googleMapLink: z.string(),
  latitude: z.number(),
  longitude: z.number(),
});

export const labInfoReplySchema = z.object({ labInfo: labInfoSchema });

// Calculated by the server from the festival offer. The app shows these numbers and never works them out.
export const pricingSchema = z.object({
  originalPrice: money,
  discountPercent: z.number().finite().min(0).max(100),
  discountAmount: money,
  finalPrice: money,
});

// basePrice is not listed, so it is dropped even if a server ever sent it
export const testSchema = z
  .object({
    id: z.string().min(1),
    testName: z.string().min(1),
    category: z.string().default(''),
    description: z.string().default(''),
    preparationInstructions: z.string().default(''),
    sampleType: z.string().default(''),
    // Added by the server for filters and translations. Older servers send none.
    categoryId: z.string().nullable().catch(null).default(null),
    specimenTypes: z.array(z.string()).catch([]).default([]),
    sampleTypeOther: z.string().catch('').default(''),
    reportTime: z.string().default(''),
    sellingPrice: money,
    pricing: pricingSchema.optional(),
  })
  // A server without festival pricing sends only sellingPrice; that is then the price to pay,
  // the same rule as the website (PriceTag.tsx)
  .transform(({ pricing, ...test }) => ({
    ...test,
    pricing: pricing ?? { originalPrice: test.sellingPrice, discountPercent: 0, discountAmount: 0, finalPrice: test.sellingPrice },
  }));

export const activeOfferSchema = z.object({
  name: z.string(),
  generalDiscountPercent: z.number(),
  endsAt: z.string(),
  posterUrl: z.string().nullable().default(null),
});

// A running health package: a set of tests at one fixed price, booked on its own (never through the cart).
// Every number is the server's. regularTotal is the tests' regular price before any festival discount, and
// savings are measured against it, so the app never claims a package beats buying the tests during an offer.
export const packageSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  description: z.string().default(''),
  packagePrice: money,
  regularTotal: money,
  savings: money,
  startsAt: z.string(),
  endsAt: z.string(),
  posterUrl: z.string().nullable().default(null),
  tests: z
    .array(z.object({ id: z.string(), testName: z.string(), regularPrice: money, sampleType: z.string().default(''), reportTime: z.string().default('') }))
    .min(1),
});

// Reply from /tests. A server without packages sends none; a damaged package is skipped.
export const catalogReplySchema = z.object({
  tests: listOf(testSchema),
  activeOffer: activeOfferSchema.nullable().catch(null).default(null),
  packages: listOf(packageSchema).catch([]),
});

// Reply from /slots/availability
export const slotSchema = z.object({
  timeSlot: z.string().min(1),
  bookedCount: z.number().int().nonnegative(),
  maxSlots: z.number().int().nonnegative(),
  remainingSlots: z.number().int().nonnegative(),
  isFrozen: z.boolean().default(false),
});

export const slotsReplySchema = z.object({ slots: z.array(slotSchema) });

export const BOOKING_STATUSES = ['pending', 'confirmed', 'sample_collected', 'report_uploaded', 'completed', 'cancelled'];

const bookingTestSchema = z.object({
  id: z.string(),
  testName: z.string(),
  sellingPrice: money, // the price charged, after any discount
  originalPrice: money.optional(),
  discountPercent: z.number().optional(),
});

// What a package booking saved when it was made. Later package changes never alter it.
// packageShare is each test's part of the package price (they add up to totalAmount).
export const bookingPackageSchema = z.object({
  id: z.string(),
  name: z.string(),
  description: z.string().default(''),
  packagePrice: money,
  regularTotal: money,
  tests: z.array(z.object({ id: z.string(), testName: z.string(), regularPrice: money, packageShare: money })),
});

export const visitLocationSchema = z.object({
  latitude: z.number(),
  longitude: z.number(),
  accuracy: z.number(),
  pinConfirmed: z.boolean().optional(),
});

export const bookingSchema = z.object({
  id: z.string().min(1),
  patientId: z.string(),
  tests: z.array(bookingTestSchema),
  totalAmount: money,
  offerName: z.string().optional(),
  // Only on package bookings. A damaged snapshot is dropped rather than hiding the booking.
  package: bookingPackageSchema.optional().catch(undefined),
  appointmentDate: z.string(),
  appointmentTime: z.string(),
  status: z.enum(BOOKING_STATUSES),
  // Bookings made before visit types existed were all home visits (the backend's default)
  visitType: z.enum(['home_visit', 'lab_visit']).default('home_visit'),
  contactPhone: z.string().optional(),
  visitAddress: z.string().optional(),
  visitArea: z.string().optional(),
  visitPincode: z.string().optional(),
  visitLandmark: z.string().optional(),
  visitLocation: visitLocationSchema.optional(),
  createdAt: z.string(),
});

// Reply from POST /bookings
export const bookingReplySchema = z.object({ booking: bookingSchema });

// Reply from /bookings/my-bookings
export const myBookingsReplySchema = z.object({ bookings: listOf(bookingSchema) });

export const reportSchema = z.object({
  id: z.string().min(1),
  bookingId: z.string(),
  patientId: z.string(),
  reportFileUrl: z.string(),
  reportFileName: z.string().default(''),
  uploadedAt: z.string(),
});

// Reply from /reports/my-reports
export const myReportsReplySchema = z.object({ reports: listOf(reportSchema) });

// Admin replies are deliberately separate: patient parsers continue to strip internal prices.
export const adminTestSchema = z.object({
  id: z.string(), testName: z.string(), category: z.string(), description: z.string(),
  preparationInstructions: z.string(), sampleType: z.string(), reportTime: z.string(),
  basePrice: money, sellingPrice: money, isActive: z.boolean(), pricing: pricingSchema.optional(),
  categoryId: z.string().nullable().catch(null).default(null),
  specimenTypes: z.array(z.string()).catch([]).default([]),
  sampleTypeOther: z.string().catch('').default(''),
  specimenException: z.boolean().catch(false).default(false),
});
// The category and specimen lists for the test form, sent with GET /api/admin/tests. The only copy is the
// server's (frontend/src/lib/testCatalog.ts); the app keeps none, so both clients always offer the same choices.
const catalogOptionSchema = z.object({ id: z.string().min(1), label: z.string().min(1) });
export const catalogOptionsSchema = z.object({
  categories: z.array(catalogOptionSchema).min(1),
  specimens: z.array(catalogOptionSchema).min(1),
  categorySpecimens: z.record(z.string(), z.array(z.string())),
  otherSpecimenId: z.string(),
  maxOtherLength: z.number().int().positive(),
});
export const adminBookingSchema = bookingSchema.extend({
  patientName: z.string(), patientEmail: z.string(),
  tests: z.array(bookingTestSchema.extend({ basePrice: money.optional() })),
});
export const adminLabSchema = labInfoSchema.extend({
  frozenSlots: z.array(z.string()).default([]),
  slotCapacities: z.record(z.string(), z.number()).default({}),
});
export const adminOfferSchema = z.object({
  name: z.string(), generalDiscountPercent: z.number(), testDiscounts: z.record(z.string(), z.number()),
  startsAt: z.string(), endsAt: z.string(), posterUpdatedAt: z.string().nullable(),
});
// A package as GET /api/admin/packages returns it: the stored package plus its live status, totals,
// problems that hide it from patients, and the festival comparison (admin only)
export const adminPackageSchema = z.object({
  id: z.string(), name: z.string(), description: z.string().default(''), testIds: z.array(z.string()),
  packagePrice: money, startsAt: z.string(), endsAt: z.string(), isActive: z.boolean(),
  posterUpdatedAt: z.string().nullable().default(null), createdAt: z.string().optional(), updatedAt: z.string().optional(),
  status: z.enum(['off', 'scheduled', 'running', 'expired', 'needs_attention']),
  regularTotal: money, savings: money,
  tests: z.array(z.union([
    z.object({ id: z.string(), missing: z.literal(true) }),
    z.object({ id: z.string(), testName: z.string(), sellingPrice: money, basePrice: money, isActive: z.boolean() }),
  ])),
  issues: z.array(z.object({ code: z.enum(['TEST_MISSING', 'TEST_INACTIVE', 'PRICE_NOT_LOWER']), testId: z.string().optional(), testName: z.string().optional(), packagePrice: money.optional(), regularTotal: money.optional() })),
  festivalWarning: z.object({ offerName: z.string(), festivalTotal: money }).nullable(),
});
const analyticsPeriod = z.object({ period: z.string(), revenue: money, cost: money, profit: money, missingCosts: z.number() });
export const adminAnalyticsSchema = z.object({
  bookings: z.number(), patients: z.number(), pending: z.number(), completed: z.number(), year: z.string(),
  monthly: z.array(analyticsPeriod), yearly: z.array(analyticsPeriod),
  ledger: z.array(analyticsPeriod.omit({ period: true }).extend({ id: z.string(), patientName: z.string(), date: z.string() })),
});
