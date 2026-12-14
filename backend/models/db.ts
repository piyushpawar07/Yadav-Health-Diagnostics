import path from 'path';
import fs from 'fs';
import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import { User, BloodTest, Booking, PatientReport, LabInfo, FestivalOffer, HealthPackage } from '../../frontend/src/types';

export interface LocalDatabase {
  users: User[];
  passwords: Record<string, string>; // userId -> hashed password
  tests: BloodTest[];
  bookings: Booking[];
  reports: PatientReport[];
  labInfo: LabInfo;
  offer: FestivalOffer | null; // At most one festival offer at a time
  packages: HealthPackage[];   // Health packages, separate from the festival offer
}

const DB_FILE = path.join(process.cwd(), 'db.json');
// Used only when MongoDB is not configured
const OFFER_POSTER_FILE = path.join(process.cwd(), 'offer-poster.json');
// Without MongoDB, each package's poster is one file in this folder
const PACKAGE_POSTER_DIR = path.join(process.cwd(), 'package-posters');

export const DEFAULT_LAB_INFO: LabInfo = {
  labName: 'Yadav Health Diagnostics',
  address: 'Yadav Labs Building, Plot No. 420, Sector 12, Dwarka, New Delhi, Pin - 110075',
  phone: '+91 98123 45678',
  email: 'contact@yadavhealth.com',
  openingHours: 'Mon - Sat: 07:00 AM - 09:00 PM, Sun: 07:00 AM - 02:00 PM',
  googleMapLink: 'https://maps.google.com/?q=Yadav+Health+Diagnostics,+Sector+12,+Dwarka,+New+Delhi',
  latitude: 28.5912,
  longitude: 77.0583,
  updatedAt: new Date().toISOString(),
  frozenSlots: []
};

// Ensure strictQuery setup
mongoose.set('strictQuery', false);

// 1. SCHEMAS
const UserSchema = new mongoose.Schema({
  id: { type: String, required: true, unique: true },
  name: { type: String, required: true },
  email: { type: String, required: true },
  role: { type: String, required: true },
  phone: { type: String, required: true },
  address: { type: String, default: '' },
  createdAt: { type: String, required: true },
  resetToken: { type: String, default: null },
  resetTokenExpires: { type: Number, default: null },
  // Google account 'sub'. Must be in the schema, or Mongoose drops it when syncing
  googleId: { type: String, default: null, index: true },
});

const PasswordSchema = new mongoose.Schema({
  userId: { type: String, required: true, unique: true },
  hash: { type: String, required: true },
});

const BloodTestSchema = new mongoose.Schema({
  id: { type: String, required: true, unique: true },
  testName: { type: String, required: true },
  category: { type: String, required: true },
  description: { type: String, required: true },
  preparationInstructions: { type: String, required: true },
  basePrice: { type: Number, required: true },
  sellingPrice: { type: Number, required: true },
  sampleType: { type: String, required: true },
  // Specimen identifiers from frontend/src/lib/testCatalog.ts. Optional: tests saved before them have
  // only sampleType, and the API reads the types from it. No default, so older documents stay unchanged.
  specimenTypes: { type: [String], default: undefined },
  sampleTypeOther: { type: String },
  specimenException: { type: Boolean },
  reportTime: { type: String, required: true },
  isActive: { type: Boolean, required: true },
  createdAt: { type: String, required: true },
});

const BookingSchema = new mongoose.Schema({
  id: { type: String, required: true, unique: true },
  patientId: { type: String, required: true },
  patientName: { type: String, required: true },
  patientEmail: { type: String, required: true },
  tests: [{
    id: { type: String, required: true },
    testName: { type: String, required: true },
    sellingPrice: { type: Number, required: true },
    basePrice: { type: Number },
    originalPrice: { type: Number },
    discountPercent: { type: Number },
  }],
  offerName: { type: String },
  totalAmount: { type: Number, required: true },
  appointmentDate: { type: String, required: true },
  appointmentTime: { type: String, required: true },
  status: { type: String, required: true },
  visitType: { type: String, default: 'home_visit' },
  contactPhone: { type: String },
  visitAddress: { type: String },
  visitArea: { type: String },
  visitPincode: { type: String },
  visitLandmark: { type: String },
  visitLocation: {
    latitude: { type: Number },
    longitude: { type: Number },
    accuracy: { type: Number },
    pinConfirmed: { type: Boolean },
  },
  // Package bookings only: the snapshot taken at booking time. Without this entry MongoDB would drop it.
  package: {
    type: new mongoose.Schema({
      id: { type: String, required: true },
      name: { type: String, required: true },
      description: { type: String, default: '' },
      packagePrice: { type: Number, required: true },
      regularTotal: { type: Number, required: true },
      tests: [new mongoose.Schema({
        id: { type: String, required: true },
        testName: { type: String, required: true },
        regularPrice: { type: Number, required: true },
        packageShare: { type: Number, required: true },
      }, { _id: false })],
    }, { _id: false }),
    default: undefined, // Normal bookings get no package field at all
  },
  createdAt: { type: String, required: true },
});

const PatientReportSchema = new mongoose.Schema({
  id: { type: String, required: true, unique: true },
  bookingId: { type: String, required: true },
  patientId: { type: String, required: true },
  patientName: { type: String, required: true },
  uploadedBy: { type: String, required: true },
  reportFileUrl: { type: String, required: true },
  reportFileName: { type: String, required: true },
  uploadedAt: { type: String, required: true },
});

const LabInfoSchema = new mongoose.Schema({
  labName: { type: String, required: true },
  address: { type: String, required: true },
  phone: { type: String, required: true },
  email: { type: String, required: true },
  openingHours: { type: String, required: true },
  googleMapLink: { type: String, required: true },
  latitude: { type: Number, required: true },
  longitude: { type: Number, required: true },
  updatedAt: { type: String, required: true },
  frozenSlots: { type: [String], default: [] },
  slotCapacities: { type: mongoose.Schema.Types.Mixed, default: {} },
});

const FestivalOfferSchema = new mongoose.Schema({
  name: { type: String, required: true },
  generalDiscountPercent: { type: Number, required: true },
  testDiscounts: { type: mongoose.Schema.Types.Mixed, default: {} },
  startsAt: { type: String, required: true },
  endsAt: { type: String, required: true },
  posterUpdatedAt: { type: String, default: null },
  updatedAt: { type: String, required: true },
}, { minimize: false });

const HealthPackageSchema = new mongoose.Schema({
  id: { type: String, required: true, unique: true },
  name: { type: String, required: true },
  description: { type: String, default: '' },
  testIds: { type: [String], required: true },
  packagePrice: { type: Number, required: true },
  startsAt: { type: String, required: true },
  endsAt: { type: String, required: true },
  isActive: { type: Boolean, required: true },
  posterUpdatedAt: { type: String, default: null },
  createdAt: { type: String, required: true },
  updatedAt: { type: String, required: true },
});

// Kept out of the main sync and load, so a large image never slows other requests
const OfferPosterSchema = new mongoose.Schema({
  key: { type: String, required: true, unique: true },
  contentType: { type: String, required: true },
  data: { type: Buffer, required: true },
});

// One document per package. A separate collection from the festival offer's poster, so removing
// the offer (which empties its poster collection) can never remove a package's poster.
const PackagePosterSchema = new mongoose.Schema({
  packageId: { type: String, required: true, unique: true },
  contentType: { type: String, required: true },
  data: { type: Buffer, required: true },
});

// 2. MODELS (compiled or reused)
export const MongoUser = mongoose.models.User || mongoose.model('User', UserSchema);
export const MongoPassword = mongoose.models.Password || mongoose.model('Password', PasswordSchema);
export const MongoBloodTest = mongoose.models.BloodTest || mongoose.model('BloodTest', BloodTestSchema);
export const MongoBooking = mongoose.models.Booking || mongoose.model('Booking', BookingSchema);
export const MongoPatientReport = mongoose.models.PatientReport || mongoose.model('PatientReport', PatientReportSchema);
export const MongoLabInfo = mongoose.models.LabInfo || mongoose.model('LabInfo', LabInfoSchema);
export const MongoFestivalOffer = mongoose.models.FestivalOffer || mongoose.model('FestivalOffer', FestivalOfferSchema);
export const MongoOfferPoster = mongoose.models.OfferPoster || mongoose.model('OfferPoster', OfferPosterSchema);
export const MongoHealthPackage = mongoose.models.HealthPackage || mongoose.model('HealthPackage', HealthPackageSchema);
export const MongoPackagePoster = mongoose.models.PackagePoster || mongoose.model('PackagePoster', PackagePosterSchema);

let isConnected = false;
let _localDbCache: LocalDatabase | null = null;
// True once the data in memory is known to match MongoDB. Until then nothing is synced up,
// because the sync deletes every remote record that is missing locally.
let _cacheMatchesMongo = false;

export async function connectMongoDB(): Promise<boolean> {
  const uri = process.env.MONGODB_URI;
  if (!uri) {
    console.log('MongoDB: MONGODB_URI is not configured in environment variables. Falling back to Local JSON database.');
    return false;
  }

  if (isConnected) {
    return true;
  }

  try {
    console.log('MongoDB: Connecting to database...');
    await mongoose.connect(uri, {
      connectTimeoutMS: 8000,
      socketTimeoutMS: 45000,
    });
    isConnected = true;
    console.log('MongoDB: Connected successfully!');
    return true;
  } catch (error) {
    console.error('MongoDB: Connection failed:', error);
    return false;
  }
}

export function isMongoConnected(): boolean {
  return isConnected;
}

let pendingMongoSync: Promise<unknown> = Promise.resolve();

export async function readDbAsync(): Promise<LocalDatabase> {
  // Wait for earlier background saves, so a read never misses data that was just written
  await pendingMongoSync;
  if (isConnected) {
    const remoteDb = await fetchMongoDatabase();
    if (remoteDb) {
      // Kept in memory only. Writing db.json here blocked every request, and Render wipes the file
      // on each restart anyway; writeDb still saves it after changes.
      _localDbCache = remoteDb;
      _cacheMatchesMongo = true;
      return _localDbCache;
    }
  }
  return readDb();
}

const cleanDoc = ({ _id, __v, ...rest }: any) => rest;

// One account, for the sign-in check on every request, without loading the whole database
export async function findUserById(id: string): Promise<User | undefined> {
  await pendingMongoSync;
  if (isConnected) {
    try {
      const doc = await (MongoUser as any).findOne({ id }).lean();
      return doc ? (cleanDoc(doc) as User) : undefined;
    } catch (error) {
      console.error('MongoDB: Error fetching a user:', error);
    }
  }
  return readDb().users.find(u => u.id === id);
}

// Reports WITH their files. The general load leaves the files out, so a report file is read from
// MongoDB only when someone asks for reports.
export async function findReportsWithFiles(filter: { patientId?: string; bookingId?: string }): Promise<PatientReport[]> {
  await pendingMongoSync;
  if (isConnected) {
    const docs = await (MongoPatientReport as any).find(filter).lean();
    return (docs as any[]).map(cleanDoc) as PatientReport[];
  }
  return readDb().reports.filter(r =>
    (filter.patientId === undefined || r.patientId === filter.patientId) &&
    (filter.bookingId === undefined || r.bookingId === filter.bookingId));
}

// Fetch all collections from MongoDB and construct a LocalDatabase state.
// Report files are left out (reportFileUrl): they can be megabytes each and most requests never need
// them. Syncing back is safe without them, because the sync only $sets the fields it has.
export async function fetchMongoDatabase(): Promise<LocalDatabase | null> {
  if (!isConnected) return null;

  try {
    // In parallel: each query is a round trip to Atlas, so running them one by one added up
    const [users, passwordsDoc, tests, bookings, reports, labInfoDoc, offerDoc, packages] = await Promise.all([
      (MongoUser as any).find({}).lean(),
      (MongoPassword as any).find({}).lean(),
      (MongoBloodTest as any).find({}).lean(),
      (MongoBooking as any).find({}).lean(),
      (MongoPatientReport as any).find({}).select('-reportFileUrl').lean(),
      (MongoLabInfo as any).findOne({}).lean(),
      (MongoFestivalOffer as any).findOne({}).lean(),
      (MongoHealthPackage as any).find({}).lean(),
    ]);

    // Reconstruct passwords record object
    const passwords: Record<string, string> = {};
    for (const p of passwordsDoc as any[]) {
      passwords[p.userId] = p.hash;
    }

    // Cast docs to correct type removing mongo internal __v and _id for simplicity
    const cleanDocs = (docs: any[]) => docs.map(({ _id, __v, ...rest }) => rest);

    const normalizedLabInfo = labInfoDoc
      ? (({ _id, __v, ...rest }) => rest)(labInfoDoc) as LabInfo
      : DEFAULT_LAB_INFO;

    return {
      users: cleanDocs(users) as User[],
      passwords,
      tests: cleanDocs(tests) as BloodTest[],
      bookings: cleanDocs(bookings) as Booking[],
      reports: cleanDocs(reports) as PatientReport[],
      labInfo: normalizedLabInfo,
      offer: offerDoc ? (({ _id, __v, ...rest }) => rest)(offerDoc) as FestivalOffer : null,
      packages: cleanDocs(packages) as HealthPackage[],
    };
  } catch (error) {
    console.error('MongoDB: Error fetching items:', error);
    return null;
  }
}

// Sync local changes to MongoDB with high performance bulk operations / upserts
export async function syncMongoDatabase(data: LocalDatabase): Promise<void> {
  if (!isConnected) return;

  try {
    // 1. Sync Users
    if (data.users.length > 0) {
      const userOperations = data.users.map(user => ({
        updateOne: {
          filter: { id: user.id },
          update: { $set: user },
          upsert: true,
        }
      }));
      await (MongoUser as any).bulkWrite(userOperations);
      // Remove any users that are no longer in the list
      const uIds = data.users.map(u => u.id);
      await MongoUser.deleteMany({ id: { $nin: uIds } });
    } else {
      await MongoUser.deleteMany({});
    }

    // 2. Sync Passwords
    const passwordItems = Object.entries(data.passwords);
    if (passwordItems.length > 0) {
      const pwdOperations = passwordItems.map(([userId, hash]) => ({
        updateOne: {
          filter: { userId },
          update: { $set: { hash } },
          upsert: true,
        }
      }));
      await (MongoPassword as any).bulkWrite(pwdOperations);
      await MongoPassword.deleteMany({ userId: { $nin: Object.keys(data.passwords) } });
    } else {
      await MongoPassword.deleteMany({});
    }

    // 3. Sync Blood Tests
    if (data.tests.length > 0) {
      const testOperations = data.tests.map(test => ({
        updateOne: {
          filter: { id: test.id },
          update: { $set: test },
          upsert: true,
        }
      }));
      await (MongoBloodTest as any).bulkWrite(testOperations);
      await MongoBloodTest.deleteMany({ id: { $nin: data.tests.map(t => t.id) } });
    } else {
      await MongoBloodTest.deleteMany({});
    }

    // 4. Sync Bookings
    if (data.bookings.length > 0) {
      const bookingOperations = data.bookings.map(booking => ({
        updateOne: {
          filter: { id: booking.id },
          update: { $set: booking },
          upsert: true,
        }
      }));
      await (MongoBooking as any).bulkWrite(bookingOperations);
      await MongoBooking.deleteMany({ id: { $nin: data.bookings.map(b => b.id) } });
    } else {
      await MongoBooking.deleteMany({});
    }

    // 5. Sync Reports
    if (data.reports.length > 0) {
      const reportOperations = data.reports.map(report => ({
        updateOne: {
          filter: { id: report.id },
          update: { $set: report },
          upsert: true,
        }
      }));
      await (MongoPatientReport as any).bulkWrite(reportOperations);
      await MongoPatientReport.deleteMany({ id: { $nin: data.reports.map(r => r.id) } });
    } else {
      await MongoPatientReport.deleteMany({});
    }

    // 6. Sync Lab Info
    if (data.labInfo) {
      await MongoLabInfo.updateOne(
        {},
        { $set: data.labInfo },
        { upsert: true }
      );
    }

    // 7. Sync Festival Offer
    if (data.offer) {
      await (MongoFestivalOffer as any).replaceOne({}, data.offer, { upsert: true });
    } else {
      await MongoFestivalOffer.deleteMany({});
    }

    // 8. Sync Health Packages
    if (data.packages.length > 0) {
      await (MongoHealthPackage as any).bulkWrite(data.packages.map(pkg => ({
        replaceOne: { filter: { id: pkg.id }, replacement: pkg, upsert: true },
      })));
      await MongoHealthPackage.deleteMany({ id: { $nin: data.packages.map(p => p.id) } });
    } else {
      await MongoHealthPackage.deleteMany({});
    }
  } catch (error) {
    console.error('MongoDB: Error syncing to MongoDB:', error);
  }
}

export function readDb(): LocalDatabase {
  if (!fs.existsSync(DB_FILE)) {
    // Seed initial data
    const seedDb: LocalDatabase = {
      users: [],
      passwords: {},
      tests: [],
      bookings: [],
      reports: [],
      labInfo: DEFAULT_LAB_INFO,
      offer: null,
      packages: [],
    };
    
    // No accounts are created with built-in passwords. Create the admin with:
    //   npx tsx backend/scripts/set-password.ts <email> --create-admin

    // Seed Tests
    seedDb.tests = [
      {
        id: 't1',
        testName: 'Complete Blood Count (CBC)',
        category: 'Haematology',
        description: 'Analyzes red blood cells, white blood cells, haemoglobin, and platelets to detect anemia, infections, or leukemia.',
        preparationInstructions: 'No fasting required. Avoid heavy fatty meals before the blood draw.',
        basePrice: 180,
        sellingPrice: 299,
        sampleType: 'Whole Blood (EDTA)',
        reportTime: '12 Hours',
        isActive: true,
        createdAt: new Date().toISOString()
      },
      {
        id: 't2',
        testName: 'Lipid Profile (Cholesterol Panel)',
        category: 'Biochemistry',
        description: 'Measures total cholesterol, LDL, HDL, and triglycerides to estimate cardiovascular risk.',
        preparationInstructions: 'Fasting of 10-12 hours is mandatory. Only water is allowed during the fasting period.',
        basePrice: 250,
        sellingPrice: 420,
        sampleType: 'Serum / Plasma',
        reportTime: '12 Hours',
        isActive: true,
        createdAt: new Date().toISOString()
      },
      {
        id: 't3',
        testName: 'Thyroid Profile (T3, T4, TSH)',
        category: 'Hormone & Endocrine',
        description: 'Evaluates the activity of your thyroid gland to screen for hyperthyroidism or hypothyroidism.',
        preparationInstructions: 'Fasting preferred but not mandatory. Morning sample recommended.',
        basePrice: 300,
        sellingPrice: 550,
        sampleType: 'Serum',
        reportTime: '24 Hours',
        isActive: true,
        createdAt: new Date().toISOString()
      },
      {
        id: 't4',
        testName: 'HbA1c (Glycated Haemoglobin)',
        category: 'Diabetes Care',
        description: 'Measures your average blood sugar levels over the past 2 to 3 months to monitor or diagnose Glycemia.',
        preparationInstructions: 'No fasting required. Can be done at any time of the day.',
        basePrice: 150,
        sellingPrice: 280,
        sampleType: 'EDTA Whole Blood',
        reportTime: '8 Hours',
        isActive: true,
        createdAt: new Date().toISOString()
      },
      {
        id: 't5',
        testName: 'Liver Function Test (LFT)',
        category: 'Biochemistry',
        description: 'Measures enzymes, proteins, and bilirubin levels to check how well your liver is functioning.',
        preparationInstructions: 'Fasting of 8-10 hours is recommended before the test.',
        basePrice: 350,
        sellingPrice: 600,
        sampleType: 'Serum',
        reportTime: '24 Hours',
        isActive: true,
        createdAt: new Date().toISOString()
      },
      {
        id: 't6',
        testName: 'Vitamin D3 (25-Hydroxy)',
        category: 'Vitamins',
        description: 'Measures concentration of Vitamin D in blood. Essential for healthy bones, immune function, and overall cellular vitality.',
        preparationInstructions: 'No fasting required. Morning collection is preferred.',
        basePrice: 600,
        sellingPrice: 999,
        sampleType: 'Serum',
        reportTime: '24 Hours',
        isActive: true,
        createdAt: new Date().toISOString()
      }
    ];

    fs.writeFileSync(DB_FILE, JSON.stringify(seedDb, null, 2));
    _localDbCache = seedDb;
    return seedDb;
  }
  if (_localDbCache) return _localDbCache;
  const fileData = JSON.parse(fs.readFileSync(DB_FILE, 'utf-8')) as Partial<LocalDatabase>;
  const normalizedData: LocalDatabase = {
    users: Array.isArray(fileData.users) ? fileData.users : [],
    passwords: fileData.passwords && typeof fileData.passwords === 'object' ? fileData.passwords : {},
    tests: Array.isArray(fileData.tests) ? fileData.tests : [],
    bookings: Array.isArray(fileData.bookings) ? fileData.bookings : [],
    reports: Array.isArray(fileData.reports) ? fileData.reports : [],
    labInfo: fileData.labInfo && typeof fileData.labInfo === 'object'
      ? { ...DEFAULT_LAB_INFO, ...(fileData.labInfo as Partial<LabInfo>), frozenSlots: Array.isArray((fileData.labInfo as any).frozenSlots) ? (fileData.labInfo as any).frozenSlots : [] }
      : DEFAULT_LAB_INFO,
    offer: fileData.offer && typeof fileData.offer === 'object' ? fileData.offer : null,
    packages: Array.isArray(fileData.packages) ? fileData.packages : [],
  };
  _localDbCache = normalizedData;
  return _localDbCache!;
}

export function writeDb(data: LocalDatabase) {
  _localDbCache = data;
  fs.writeFileSync(DB_FILE, JSON.stringify(data, null, 2));
  
  if (isMongoConnected() && !_cacheMatchesMongo) {
    console.error('MongoDB: Change kept only on this server, because MongoDB data could not be loaded first. Syncing now could delete remote records.');
    return;
  }

  if (isMongoConnected()) {
    // Perform async background sync to prevent blocking client responses
    pendingMongoSync = pendingMongoSync.then(() => syncMongoDatabase(data)).catch(err => {
      console.error('MongoDB: Background sync failed:', err);
    });
  }
}

export interface OfferPoster {
  contentType: string;
  data: Buffer;
}

export async function getOfferPoster(): Promise<OfferPoster | null> {
  if (isConnected) {
    const doc = await (MongoOfferPoster as any).findOne({ key: 'current' }).lean();
    return doc ? { contentType: doc.contentType, data: Buffer.from(doc.data.buffer ?? doc.data) } : null;
  }
  if (!fs.existsSync(OFFER_POSTER_FILE)) return null;
  const saved = JSON.parse(fs.readFileSync(OFFER_POSTER_FILE, 'utf-8'));
  return { contentType: saved.contentType, data: Buffer.from(saved.base64, 'base64') };
}

export async function saveOfferPoster(poster: OfferPoster): Promise<void> {
  if (isConnected) {
    await MongoOfferPoster.updateOne({ key: 'current' }, { $set: { ...poster, key: 'current' } }, { upsert: true });
    return;
  }
  fs.writeFileSync(OFFER_POSTER_FILE, JSON.stringify({ contentType: poster.contentType, base64: poster.data.toString('base64') }));
}

export async function deleteOfferPoster(): Promise<void> {
  if (isConnected) {
    await MongoOfferPoster.deleteMany({});
    return;
  }
  if (fs.existsSync(OFFER_POSTER_FILE)) fs.unlinkSync(OFFER_POSTER_FILE);
}

// Package IDs are made by the server ('pkg_' + hex). Anything else never becomes a file name.
function packagePosterFile(packageId: string): string {
  if (!/^pkg_[a-f0-9]{12}$/.test(packageId)) throw new Error('Invalid package id for a poster file.');
  return path.join(PACKAGE_POSTER_DIR, `${packageId}.json`);
}

export async function getPackagePoster(packageId: string): Promise<OfferPoster | null> {
  if (isConnected) {
    const doc = await (MongoPackagePoster as any).findOne({ packageId }).lean();
    return doc ? { contentType: doc.contentType, data: Buffer.from(doc.data.buffer ?? doc.data) } : null;
  }
  const file = packagePosterFile(packageId);
  if (!fs.existsSync(file)) return null;
  const saved = JSON.parse(fs.readFileSync(file, 'utf-8'));
  return { contentType: saved.contentType, data: Buffer.from(saved.base64, 'base64') };
}

export async function savePackagePoster(packageId: string, poster: OfferPoster): Promise<void> {
  if (isConnected) {
    await MongoPackagePoster.updateOne({ packageId }, { $set: { ...poster, packageId } }, { upsert: true });
    return;
  }
  const file = packagePosterFile(packageId);
  fs.mkdirSync(PACKAGE_POSTER_DIR, { recursive: true });
  fs.writeFileSync(file, JSON.stringify({ contentType: poster.contentType, base64: poster.data.toString('base64') }));
}

// Removes one package's poster only
export async function deletePackagePoster(packageId: string): Promise<void> {
  if (isConnected) {
    await MongoPackagePoster.deleteOne({ packageId });
    return;
  }
  const file = packagePosterFile(packageId);
  if (fs.existsSync(file)) fs.unlinkSync(file);
}

// Ensure database file is initialized at startup
readDb();

// Asynchronous MongoDB connection and initial sync
export async function initMongoDB() {
  const connected = await connectMongoDB();
  if (connected) {
    console.log('MongoDB: Initializing database synchronization...');
    try {
      const remoteDb = await fetchMongoDatabase();
      if (!remoteDb) {
        // A failed read is not an empty database. Seeding now would overwrite real data.
        console.error('MongoDB: Could not read remote data at startup. Nothing was synced; data loads on the next request.');
      } else if (remoteDb.users.length > 0 || remoteDb.bookings.length > 0 || remoteDb.tests.length > 0) {
        console.log('MongoDB: Found existing remote data, syncing down...');
        _localDbCache = remoteDb;
        _cacheMatchesMongo = true;
        fs.writeFileSync(DB_FILE, JSON.stringify(_localDbCache, null, 2));
      } else {
        console.log('MongoDB: Remote database is empty, seeding from local data...');
        const currentLocal = readDb();
        await syncMongoDatabase(currentLocal);
        _cacheMatchesMongo = true;
      }
    } catch (err) {
      console.error('MongoDB: Error during initial database sync:', err);
    }
  }
}
