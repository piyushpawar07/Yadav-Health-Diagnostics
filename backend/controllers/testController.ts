import { readDbAsync } from '../models/db';
import { isAdminRequest } from '../middlewares/authMiddleware';
import { getActiveOffer, withPricing, toActiveOfferSummary } from '../services/offerService';
import { getBookablePackages, toPublicPackage } from '../services/packageService';

export const getTests = async (req: any, res: any) => {
  const db = await readDbAsync();
  
  // Admins (with a valid, not-logged-out session) also see base prices
  const isAdmin = await isAdminRequest(req);

  // Filter to active tests only or provide complete list
  const activeTests = db.tests.filter(t => t.isActive);
  
  const offer = getActiveOffer(db);
  const mappedTests = activeTests.map(t => {
    if (isAdmin) return withPricing(t, offer); // Admins get basePrice
    const { basePrice, ...rest } = t; // Patients get rest without basePrice
    return withPricing(rest as typeof t, offer);
  });

  // Running health packages, shown above the individual tests. Added as a new field, so older app
  // versions, which ignore fields they do not know, keep working.
  const packages = getBookablePackages(db).map(pkg => toPublicPackage(pkg, db));

  res.json({ tests: mappedTests, activeOffer: toActiveOfferSummary(offer), packages });
};

export const getTestById = async (req: any, res: any) => {
  const db = await readDbAsync();
  const test = db.tests.find(t => t.id === req.params.id);
  
  if (!test) {
    return res.status(404).json({ error: 'Blood test not found.' });
  }

  const isAdmin = await isAdminRequest(req);

  const offer = getActiveOffer(db);
  if (isAdmin) {
    res.json({ test: withPricing(test, offer) });
  } else {
    const { basePrice, ...restWithoutBase } = test;
    res.json({ test: withPricing(restWithoutBase as typeof test, offer) });
  }
};
