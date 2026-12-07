import { readDbAsync, writeDb } from '../models/db';
import { Booking } from '../../frontend/src/types';
import { SLOT_TIMES, getSlotCapacity } from '../../frontend/src/lib/slots';
import { sendHomeVisitAlert } from '../utils/telegram';
import { getActiveOffer } from '../services/offerService';
import { getTestPricing } from '../../frontend/src/lib/offers';
import { allocatePackageShares, getPackageStatus } from '../../frontend/src/lib/packages';

const getHomeVisitDetails = (body: any) => {
  const contactPhone = String(body.contactPhone || '').replace(/\D/g, '').replace(/^(91|0)(?=\d{10}$)/, '');
  if (!/^[6-9]\d{9}$/.test(contactPhone)) {
    return { error: 'Please enter a valid 10-digit mobile number for the home visit.', code: 'VISIT_PHONE_INVALID' };
  }

  const visitAddress = String(body.visitAddress || '').trim();
  if (visitAddress.length < 10 || visitAddress.length > 300) {
    return { error: 'Please enter your full address for the home visit.', code: 'VISIT_ADDRESS_REQUIRED' };
  }

  // Collapse spaces and line breaks, so the name cannot add fake lines to Telegram alerts
  const visitArea = String(body.visitArea || '').replace(/\s+/g, ' ').trim();
  if (visitArea.length < 2 || visitArea.length > 80) {
    return { error: 'Please enter your village or area name for the home visit.', code: 'VISIT_AREA_REQUIRED' };
  }

  const visitPincode = String(body.visitPincode || '').trim();
  if (!/^[1-9]\d{5}$/.test(visitPincode)) {
    return { error: 'Please enter a valid 6-digit PIN code for the home visit.', code: 'VISIT_PINCODE_INVALID' };
  }

  const { latitude, longitude, accuracy, pinConfirmed } = body.visitLocation || {};
  const hasValidLocation =
    typeof latitude === 'number' && Math.abs(latitude) <= 90 &&
    typeof longitude === 'number' && Math.abs(longitude) <= 180 &&
    typeof accuracy === 'number' && accuracy >= 0;
  if (!hasValidLocation) {
    return { error: 'Please share your current location for the home visit.', code: 'VISIT_LOCATION_REQUIRED' };
  }
  if (pinConfirmed !== true) {
    return { error: 'Please confirm the map pin is on the correct place for the home visit.', code: 'VISIT_PIN_UNCONFIRMED' };
  }

  return {
    details: {
      contactPhone,
      visitAddress,
      visitArea,
      visitPincode,
      visitLandmark: String(body.visitLandmark || '').trim().slice(0, 150),
      visitLocation: { latitude, longitude, accuracy, pinConfirmed },
    },
  };
};

// The lab works in Indian time, but the server clock (Render) runs in UTC
const IST_OFFSET_MINUTES = 5.5 * 60;

const nowInIndia = () => {
  const ist = new Date(Date.now() + IST_OFFSET_MINUTES * 60 * 1000);
  const date = `${ist.getUTCFullYear()}-${String(ist.getUTCMonth() + 1).padStart(2, '0')}-${String(ist.getUTCDate()).padStart(2, '0')}`;
  return { date, minutes: ist.getUTCHours() * 60 + ist.getUTCMinutes() };
};

// "09:00 AM - 11:00 AM" -> minutes after midnight at which the slot ends
const slotEndMinutes = (slot: string) => {
  const match = /-\s*(\d{1,2}):(\d{2})\s*(AM|PM)$/i.exec(slot);
  if (!match) return 0;
  let hours = Number(match[1]) % 12;
  if (match[3].toUpperCase() === 'PM') hours += 12;
  return hours * 60 + Number(match[2]);
};

// Returns an error message, or null when the date and time can be booked
const getSlotError = (appointmentDate: unknown, appointmentTime: unknown): string | null => {
  const date = String(appointmentDate);
  const parsed = new Date(`${date}T00:00:00Z`);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== date) {
    return 'Please choose a valid appointment date.';
  }
  if (!SLOT_TIMES.includes(String(appointmentTime))) {
    return 'Please choose one of the listed time slots.';
  }
  const now = nowInIndia();
  if (date < now.date || (date === now.date && now.minutes >= slotEndMinutes(String(appointmentTime)))) {
    return 'This time slot has already passed. Please select a later time slot.';
  }
  return null;
};

// Handle bookings one at a time, so simultaneous requests cannot take the same slot
// or create the same booking twice.
let bookingQueue: Promise<unknown> = Promise.resolve();

export const createBooking = (req: any, res: any) => {
  const result = bookingQueue.then(() => processBooking(req, res));
  bookingQueue = result.catch(() => {});
  return result;
};

const processBooking = async (req: any, res: any) => {
  const { appointmentDate, appointmentTime, visitType, packageId } = req.body;
  let testIds = req.body.tests;

  // A package is booked on its own: never together with individual tests (those use the cart)
  const isPackageBooking = packageId !== undefined;
  if (isPackageBooking) {
    if (testIds !== undefined) {
      return res.status(400).json({ error: 'A package is booked on its own, without other tests.', code: 'BOOKING_PACKAGE_WITH_TESTS' });
    }
    if (typeof packageId !== 'string' || packageId === '') {
      return res.status(400).json({ error: 'This package is not available. Please choose again.', code: 'PACKAGE_UNAVAILABLE' });
    }
  } else if (!testIds || !Array.isArray(testIds) || testIds.length === 0) {
    return res.status(400).json({ error: 'Please select at least one lab test to schedule an appointment.', code: 'BOOKING_TESTS_REQUIRED' });
  }
  
  if (!appointmentDate || !appointmentTime) {
    return res.status(400).json({ error: 'Preferred slot Date and Time are required.', code: 'BOOKING_SLOT_REQUIRED' });
  }

  const slotError = getSlotError(appointmentDate, appointmentTime);
  if (slotError) {
    return res.status(400).json({ error: slotError });
  }

  if (visitType !== undefined && visitType !== 'home_visit' && visitType !== 'lab_visit') {
    return res.status(400).json({ error: 'Please choose home collection or lab visit.' });
  }

  const homeVisit = visitType === 'lab_visit' ? null : getHomeVisitDetails(req.body);
  if (homeVisit?.error) {
    return res.status(400).json({ error: homeVisit.error, code: homeVisit.code });
  }

  const db = await readDbAsync();

  // Only a running package can be booked: not off, scheduled, expired, or with an inactive or deleted test,
  // or a price no longer below its tests' regular total. Its tests come from the server, never the request.
  const pkg = isPackageBooking ? db.packages.find(p => p.id === packageId) : undefined;
  if (isPackageBooking) {
    if (!pkg || getPackageStatus(pkg, db.tests) !== 'running') {
      return res.status(400).json({ error: 'This package is no longer available. Please refresh and choose again.', code: 'PACKAGE_UNAVAILABLE' });
    }
    testIds = pkg.testIds;
  }

  // For a package, every included test is checked, so no test is booked twice on one date
  const duplicate = db.bookings.find(b =>
    b.patientId === req.user.id &&
    b.appointmentDate === appointmentDate &&
    b.status !== 'cancelled' &&
    b.tests.some(t => testIds.includes(t.id))
  );
  if (duplicate) {
    const bookedTest = duplicate.tests.find(t => testIds.includes(t.id));
    return res.status(409).json({
      error: `You have already booked ${bookedTest?.testName} on ${appointmentDate} (${duplicate.appointmentTime}). You can see it under My Bookings.`,
      code: 'BOOKING_DUPLICATE',
      params: { testName: bookedTest?.testName, date: appointmentDate, time: duplicate.appointmentTime },
    });
  }

  // Validate slots limit set by the admin
  const maxSlots = getSlotCapacity(db.labInfo, appointmentDate, appointmentTime);
  const isFrozen = !!(db.labInfo.frozenSlots && (db.labInfo.frozenSlots.includes(`${appointmentDate}_${appointmentTime}`) || db.labInfo.frozenSlots.includes(appointmentTime)));
  if (isFrozen) {
    return res.status(400).json({
      error: `The selection slot '${appointmentTime}' is currently frozen/not available at Yadav Diagnostics. Please select another slot interval.`,
      code: 'SLOT_FROZEN',
      params: { time: appointmentTime },
    });
  }

  const existingBookingsCount = db.bookings.filter(b => 
    b.appointmentDate === appointmentDate && 
    b.appointmentTime === appointmentTime && 
    b.status !== 'cancelled'
  ).length;

  if (existingBookingsCount >= maxSlots) {
    return res.status(400).json({
      error: `The physical slot '${appointmentTime}' on ${appointmentDate} is fully booked (${existingBookingsCount}/${maxSlots} slots taken). Please reserve another time interval.`,
      code: 'SLOT_FULL',
      params: { time: appointmentTime, date: appointmentDate },
    });
  }
  
  // Resolve tests and calculate total. Prices always come from the server, never the request.
  const resolvedTests: Booking['tests'] = [];
  let totalAmount = 0;
  let packageSnapshot: Booking['package'];
  // Package prices are final: the festival offer never applies to a package booking
  const offer = isPackageBooking ? null : getActiveOffer(db);

  if (pkg) {
    // Running packages only contain existing, active tests (checked above)
    const included = pkg.testIds.map(id => db.tests.find(t => t.id === id)!);
    const shares = allocatePackageShares(pkg.packagePrice, included.map(t => t.sellingPrice));
    for (const test of included) {
      // sellingPrice is the test's regular price, so older app versions show true prices.
      // The package share is kept only in the snapshot below.
      resolvedTests.push({ id: test.id, testName: test.testName, sellingPrice: test.sellingPrice, basePrice: test.basePrice });
    }
    totalAmount = pkg.packagePrice;
    packageSnapshot = {
      id: pkg.id,
      name: pkg.name,
      description: pkg.description,
      packagePrice: pkg.packagePrice,
      regularTotal: included.reduce((sum, t) => sum + t.sellingPrice, 0),
      tests: included.map((test, i) => ({ id: test.id, testName: test.testName, regularPrice: test.sellingPrice, packageShare: shares[i] })),
    };
  }

  for (const tid of pkg ? [] : testIds) {
    const realTest = db.tests.find(t => t.id === tid && t.isActive);
    if (!realTest) {
      return res.status(400).json({ error: `Selected test with ID ${tid} is unavailable.`, code: 'TEST_UNAVAILABLE' });
    }
    const pricing = getTestPricing(realTest.id, realTest.sellingPrice, offer);
    resolvedTests.push({
      id: realTest.id,
      testName: realTest.testName,
      sellingPrice: pricing.finalPrice,
      basePrice: realTest.basePrice, // Admin can query this inside bookings, but user won't get it in patient router response
      ...(pricing.discountPercent > 0 && { originalPrice: pricing.originalPrice, discountPercent: pricing.discountPercent })
    });
    totalAmount += pricing.finalPrice;
  }

  const bookingId = 'b_' + Math.random().toString(36).substr(2, 9);
  
  const creator = db.users.find(u => u.id === req.user.id);
  if (!creator) {
    return res.status(404).json({ error: 'Profile not found. Re-authenticate please.' });
  }

  const newBooking: Booking = {
    id: bookingId,
    patientId: req.user.id,
    patientName: creator.name,
    patientEmail: creator.email,
    tests: resolvedTests,
    totalAmount,
    appointmentDate,
    appointmentTime,
    status: 'pending',
    visitType: visitType || 'home_visit',
    ...homeVisit?.details,
    ...(offer && resolvedTests.some(t => t.discountPercent) && { offerName: offer.name }),
    ...(packageSnapshot && { package: packageSnapshot }),
    createdAt: new Date().toISOString()
  };

  db.bookings.push(newBooking);
  writeDb(db);

  // Patients never see the lab's cost price: send the booking without tests[].basePrice
  res.status(201).json({ booking: withoutBasePrices(newBooking) });

  if (homeVisit) {
    sendHomeVisitAlert(newBooking, db.bookings);
  }
};

// A booking as a patient may see it: the same, minus the lab's cost price on each test
function withoutBasePrices(booking: any) {
  return {
    ...booking,
    tests: booking.tests.map((t: any) => {
      const { basePrice, ...rest } = t;
      return rest;
    })
  };
}

export const getMyBookings = async (req: any, res: any) => {
  const db = await readDbAsync();
  // Fetch bookings belonging strictly to this patient
  const patientBookings = db.bookings.filter(b => b.patientId === req.user.id);
  
  // Security review: strip out basePrices if patient is requesting
  res.json({ bookings: patientBookings.map(withoutBasePrices) });
};

export const getSlotsAvailability = async (req: any, res: any) => {
  const { date } = req.query;
  if (!date) {
    return res.status(400).json({ error: 'Date query parameter is required.' });
  }

  const db = await readDbAsync();
  const targetDate = String(date);
  
  const targetBookings = db.bookings.filter(b => b.appointmentDate === targetDate && b.status !== 'cancelled');
  
  const slotsAvailability = SLOT_TIMES.map(time => {
    const bookedCount = targetBookings.filter(b => b.appointmentTime === time).length;
    const maxSlots = getSlotCapacity(db.labInfo, targetDate, time);
    const isFrozen = !!(db.labInfo.frozenSlots && (db.labInfo.frozenSlots.includes(`${targetDate}_${time}`) || db.labInfo.frozenSlots.includes(time)));
    const remaining = isFrozen ? 0 : Math.max(0, maxSlots - bookedCount);
    return {
      timeSlot: time,
      bookedCount,
      maxSlots,
      remainingSlots: remaining,
      isFrozen
    };
  });

  res.json({ slots: slotsAvailability });
};
