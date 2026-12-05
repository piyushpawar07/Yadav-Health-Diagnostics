import type { FestivalOffer, TestPricing } from '../types';

export const MIN_DISCOUNT_PERCENT = 0;
export const MAX_DISCOUNT_PERCENT = 100;
export const OFFER_NAME_MAX_LENGTH = 60;

export type OfferInput = Pick<FestivalOffer, 'name' | 'generalDiscountPercent' | 'testDiscounts' | 'startsAt' | 'endsAt'>;

export const isOfferActive = (offer: FestivalOffer | null | undefined, now = new Date()): offer is FestivalOffer =>
  !!offer && new Date(offer.startsAt) <= now && now < new Date(offer.endsAt);

// A test's own discount overrides the general discount. Prices round to whole rupees.
export const getTestPricing = (testId: string, originalPrice: number, offer: FestivalOffer | null | undefined): TestPricing => {
  const discountPercent = offer ? (offer.testDiscounts[testId] ?? offer.generalDiscountPercent) : 0;
  const finalPrice = Math.round(originalPrice * (1 - discountPercent / 100));
  return {
    originalPrice,
    discountPercent,
    discountAmount: originalPrice - finalPrice,
    finalPrice,
  };
};

const isValidPercent = (value: unknown): value is number =>
  typeof value === 'number' && Number.isFinite(value) && value >= MIN_DISCOUNT_PERCENT && value <= MAX_DISCOUNT_PERCENT;

export type OfferErrorCode = 'NAME_LENGTH' | 'GENERAL_RANGE' | 'TEST_DISCOUNTS_FORMAT' | 'TEST_UNKNOWN' | 'TEST_RANGE' | 'NO_DISCOUNT' | 'DATES_INVALID' | 'END_BEFORE_START' | 'END_IN_PAST';

// Shared by the admin form and the API, so both give the same messages. The code lets the website translate them.
export const validateOfferInput = (
  input: any,
  knownTestIds: string[],
  now = new Date()
): { offer: OfferInput; error?: undefined; code?: undefined; params?: undefined }
  | { offer?: undefined; error: string; code: OfferErrorCode; params?: Record<string, number> } => {
  const name = String(input?.name ?? '').replace(/\s+/g, ' ').trim();
  if (name.length < 2 || name.length > OFFER_NAME_MAX_LENGTH) {
    return { error: `Offer name must be 2 to ${OFFER_NAME_MAX_LENGTH} characters.`, code: 'NAME_LENGTH', params: { max: OFFER_NAME_MAX_LENGTH } };
  }

  const percentRange = `${MIN_DISCOUNT_PERCENT}% to ${MAX_DISCOUNT_PERCENT}%`;
  const rangeParams = { min: MIN_DISCOUNT_PERCENT, max: MAX_DISCOUNT_PERCENT };
  if (!isValidPercent(input.generalDiscountPercent)) {
    return { error: `General discount must be a number from ${percentRange}.`, code: 'GENERAL_RANGE', params: rangeParams };
  }

  const rawTestDiscounts = input.testDiscounts ?? {};
  if (typeof rawTestDiscounts !== 'object' || Array.isArray(rawTestDiscounts)) {
    return { error: 'Test discounts are in an invalid format.', code: 'TEST_DISCOUNTS_FORMAT' };
  }
  const testDiscounts: Record<string, number> = {};
  for (const [testId, percent] of Object.entries(rawTestDiscounts)) {
    if (!knownTestIds.includes(testId)) {
      return { error: 'A test discount refers to a test that does not exist.', code: 'TEST_UNKNOWN' };
    }
    if (!isValidPercent(percent)) {
      return { error: `Each test discount must be a number from ${percentRange}.`, code: 'TEST_RANGE', params: rangeParams };
    }
    testDiscounts[testId] = percent;
  }

  if (input.generalDiscountPercent === 0 && !Object.values(testDiscounts).some(p => p > 0)) {
    return { error: 'Set a general discount or at least one test discount above 0%.', code: 'NO_DISCOUNT' };
  }

  const startsAt = new Date(input.startsAt);
  const endsAt = new Date(input.endsAt);
  if (Number.isNaN(startsAt.getTime()) || Number.isNaN(endsAt.getTime())) {
    return { error: 'Please choose a valid start and end date and time.', code: 'DATES_INVALID' };
  }
  if (endsAt <= startsAt) {
    return { error: 'The offer must end after it starts.', code: 'END_BEFORE_START' };
  }
  if (endsAt <= now) {
    return { error: 'The end date and time must be in the future.', code: 'END_IN_PAST' };
  }

  return {
    offer: {
      name,
      generalDiscountPercent: input.generalDiscountPercent,
      testDiscounts,
      startsAt: startsAt.toISOString(),
      endsAt: endsAt.toISOString(),
    },
  };
};
