import { Router } from 'express';
import {
  createAdminTest,
  getAdminTests,
  getAdminAnalytics,
  deleteAdminReport,
  updateAdminTest,
  deleteAdminTest,
  getAdminBookings,
  updateAdminBookingStatus,
  uploadAdminReport,
  getAdminReports,
  getAdminPatients,
  updateAdminLabInfo
} from '../controllers/adminController';
import {
  getAdminOffer,
  saveAdminOffer,
  deleteAdminOffer,
  uploadAdminOfferPoster,
  deleteAdminOfferPoster,
  getAdminOfferPoster
} from '../controllers/offerController';
import {
  getAdminPackages, createAdminPackage, updateAdminPackage, deleteAdminPackage,
  uploadAdminPackagePoster, deleteAdminPackagePoster, getAdminPackagePoster
} from '../controllers/packageController';
import { authenticateToken, requireAdmin } from '../middlewares/authMiddleware';

const router = Router();

// Apply admin privilege check to all subrouters
router.use(authenticateToken);
router.use(requireAdmin);
router.use((_req, res, next) => { res.set('Cache-Control', 'private, no-store'); next(); });

// Blood Tests Management
router.get('/tests', getAdminTests);
router.post('/tests', createAdminTest);
router.put('/tests/:id', updateAdminTest);
router.delete('/tests/:id', deleteAdminTest);

// Bookings Tracking
router.get('/bookings', getAdminBookings);
router.put('/bookings/:id/status', updateAdminBookingStatus);

// Medical Reports Delivery
router.post('/reports/upload', uploadAdminReport);
router.get('/reports', getAdminReports);
router.delete('/reports/:id', deleteAdminReport);
router.get('/analytics', getAdminAnalytics);

// Patient Profiles Overview
router.get('/patients', getAdminPatients);

// Branch Information
router.put('/lab-info', updateAdminLabInfo);

// Festival Offer and Poster
router.get('/offer', getAdminOffer);
router.put('/offer', saveAdminOffer);
router.delete('/offer', deleteAdminOffer);
router.get('/offer/poster', getAdminOfferPoster);
router.put('/offer/poster', uploadAdminOfferPoster);
router.delete('/offer/poster', deleteAdminOfferPoster);

// Health Packages (separate from the festival offer)
router.get('/packages', getAdminPackages);
router.post('/packages', createAdminPackage);
router.put('/packages/:id', updateAdminPackage);
router.delete('/packages/:id', deleteAdminPackage);
router.get('/packages/:id/poster', getAdminPackagePoster);
router.put('/packages/:id/poster', uploadAdminPackagePoster);
router.delete('/packages/:id/poster', deleteAdminPackagePoster);

export default router;
