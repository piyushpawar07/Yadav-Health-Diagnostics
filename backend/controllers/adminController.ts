import { testInput, labInput } from '../utils/adminValidation';
import { getActiveOffer, withPricing } from '../services/offerService';
import { readDbAsync, writeDb, findReportsWithFiles } from '../models/db';
import { BloodTest, BookingStatus, PatientReport, User } from '../../frontend/src/types';
import { toPublicUser } from '../utils/publicUser';
import { catalogOptions, withCatalogFields } from '../../frontend/src/lib/testCatalog';
import { checkReportFile, cleanReportFileName } from '../utils/reportFile';

const BOOKING_STATUSES: BookingStatus[] = ['pending', 'confirmed', 'sample_collected', 'report_uploaded', 'completed', 'cancelled'];

export const createAdminTest = async (req: any, res: any) => {
  let input: any;
  try { input = testInput(req.body); } catch (error: any) { return res.status(400).json({ error: error.message }); }
  const { testName, category, description, preparationInstructions, basePrice, sellingPrice, sampleType, reportTime } = input;
  
  if (!testName || !category || !description || basePrice === undefined || sellingPrice === undefined || !sampleType || !reportTime) {
    return res.status(400).json({ error: 'Missing required blood test specification details.' });
  }

  const db = await readDbAsync();
  const newTest: BloodTest = {
    id: 't_' + Math.random().toString(36).substr(2, 9),
    testName,
    category,
    description,
    preparationInstructions: preparationInstructions || 'No preparation required.',
    basePrice: Number(basePrice),
    sellingPrice: Number(sellingPrice),
    sampleType,
    specimenTypes: input.specimenTypes,
    sampleTypeOther: input.sampleTypeOther,
    specimenException: input.specimenException ?? false,
    reportTime,
    isActive: input.isActive ?? true,
    createdAt: new Date().toISOString()
  };

  db.tests.push(newTest);
  writeDb(db);
  res.status(201).json({ test: withCatalogFields(newTest) });
};

export const updateAdminTest = async (req: any, res: any) => {
  const db = await readDbAsync();
  const index = db.tests.findIndex(t => t.id === req.params.id);
  
  if (index === -1) {
    return res.status(404).json({ error: 'Test not found' });
  }

  const current = db.tests[index];
  // Prices shown to patients are calculated by the offer service and must never be stored
  let changes: any;
  try { changes = testInput(req.body, current); } catch (error: any) { return res.status(400).json({ error: error.message }); }
  const updatedValue: BloodTest = {
    ...current,
    ...changes,
    // Cast explicitly
    basePrice: req.body.basePrice !== undefined ? Number(req.body.basePrice) : current.basePrice,
    sellingPrice: req.body.sellingPrice !== undefined ? Number(req.body.sellingPrice) : current.sellingPrice,
  };

  db.tests[index] = updatedValue;
  writeDb(db);
  res.json({ test: withCatalogFields(updatedValue) });
};

export const deleteAdminTest = async (req: any, res: any) => {
  const db = await readDbAsync();
  const filtered = db.tests.filter(t => t.id !== req.params.id);
  if (filtered.length === db.tests.length) {
    return res.status(404).json({ error: 'Blood test not found' });
  }
  db.tests = filtered;
  writeDb(db);
  res.json({ success: true, message: 'Test successfully removed from Yadav catalog.' });
};

export const getAdminBookings = async (req: any, res: any) => {
  const db = await readDbAsync();
  res.json({ bookings: db.bookings });
};

export const updateAdminBookingStatus = async (req: any, res: any) => {
  const { status } = req.body;
  if (!BOOKING_STATUSES.includes(status)) {
    return res.status(400).json({ error: `Status must be one of: ${BOOKING_STATUSES.join(', ')}.` });
  }

  const db = await readDbAsync();
  const booking = db.bookings.find(b => b.id === req.params.id);
  
  if (!booking) {
    return res.status(404).json({ error: 'Appointment booking not found.' });
  }

  booking.status = status;
  writeDb(db);
  res.json({ booking });
};

export const uploadAdminReport = async (req: any, res: any) => {
  const { bookingId, reportFileName, reportFileUrl } = req.body;
  
  if (!bookingId || !reportFileUrl) {
    return res.status(400).json({ error: 'Booking ID and laboratory report file link are required.' });
  }

  const fileError = checkReportFile(reportFileUrl);
  if (fileError) {
    return res.status(400).json({ error: fileError });
  }

  const db = await readDbAsync();
  const booking = db.bookings.find(b => b.id === bookingId);
  
  if (!booking) {
    return res.status(404).json({ error: 'No booking found associated with that ID.' });
  }

  const reportId = 'rep_' + Math.random().toString(36).substr(2, 9);
  const newReport: PatientReport = {
    id: reportId,
    bookingId,
    patientId: booking.patientId,
    patientName: booking.patientName,
    uploadedBy: req.user.id,
    reportFileUrl, // Stores either data64 url or custom clinical metadata
    reportFileName: cleanReportFileName(reportFileName, `${booking.patientName}_Report_${booking.appointmentDate}.pdf`),
    uploadedAt: new Date().toISOString()
  };

  db.reports.push(newReport);
  
  // Auto elevate booking status
  booking.status = 'report_uploaded';
  
  writeDb(db);
  res.status(201).json({ report: newReport });
};

export const getAdminReports = async (req: any, res: any) => {
  try {
    const reports = await findReportsWithFiles(req.query.bookingId ? { bookingId: String(req.query.bookingId) } : {});
    res.json({ reports });
  } catch (error) {
    console.error('MongoDB: Error fetching reports:', error);
    res.status(503).json({ error: 'Reports are temporarily unavailable. Please try again shortly.' });
  }
};

export const getAdminPatients = async (req: any, res: any) => {
  const db = await readDbAsync();
  const patientsOnly = db.users.filter(u => u.role === 'patient').map(toPublicUser);
  res.json({ patients: patientsOnly });
};

export const updateAdminLabInfo = async (req: any, res: any) => {
  let changes: any;
  try { changes = labInput(req.body); } catch (error: any) { return res.status(400).json({ error: error.message }); }

  const db = await readDbAsync();
  db.labInfo = {
    ...db.labInfo,
    ...changes,
    updatedAt: new Date().toISOString()
  };
  writeDb(db);
  res.json({ labInfo: db.labInfo });
};

export const getAdminTests = async (req: any, res: any) => {
  const db = await readDbAsync();
  // catalogOptions is the category and specimen list for the Android app's test form (this file's only copy
  // is frontend/src/lib/testCatalog.ts). A new field, so older app versions ignore it.
  res.json({ tests: db.tests.map(t => withCatalogFields(withPricing(t, getActiveOffer(db)))), catalogOptions: catalogOptions() });
};

export const getAdminAnalytics = async (req: any, res: any) => {
  const db = await readDbAsync();
  const year = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata', year: 'numeric' });
  const monthly = Array.from({ length: 12 }, (_, i) => ({ period: `${year}-${String(i + 1).padStart(2, '0')}`, revenue: 0, cost: 0, profit: 0, missingCosts: 0 }));
  const yearly: Record<string, any> = {};
  const ledger = db.bookings.filter(b => b.status === 'completed').map(b => {
    const missingCosts = b.tests.filter(t => t.basePrice === undefined).length;
    const cost = b.tests.reduce((sum, t) => sum + (t.basePrice ?? 0), 0);
    // Unknown historical costs are disclosed, never invented. Known costs use the website's profit rule.
    const row = { id: b.id, patientName: b.patientName, date: b.appointmentDate, revenue: b.totalAmount, cost, profit: Math.max(0, b.totalAmount - cost), missingCosts };
    const y = b.appointmentDate.slice(0, 4);
    yearly[y] ??= { period: y, revenue: 0, cost: 0, profit: 0, missingCosts: 0 };
    const month = monthly.find(m => m.period === b.appointmentDate.slice(0, 7));
    for (const target of [yearly[y], month].filter(Boolean)) for (const key of ['revenue', 'cost', 'profit', 'missingCosts']) target[key] += (row as any)[key];
    return row;
  });
  res.json({ bookings: db.bookings.length, patients: db.users.filter(u => u.role === 'patient').length, pending: db.bookings.filter(b => b.status === 'pending').length, completed: ledger.length, year, monthly, yearly: Object.values(yearly).sort((a, b) => a.period.localeCompare(b.period)), ledger });
};

export const deleteAdminReport = async (req: any, res: any) => {
  const db = await readDbAsync();
  const report = db.reports.find(r => r.id === req.params.id);
  if (!report) return res.status(404).json({ error: 'Report not found.' });
  db.reports = db.reports.filter(r => r.id !== report.id);
  const booking = db.bookings.find(b => b.id === report.bookingId);
  if (booking?.status === 'report_uploaded' && !db.reports.some(r => r.bookingId === report.bookingId)) booking.status = 'sample_collected';
  writeDb(db);
  res.json({ success: true });
};
