import { Router } from 'express';
import { getMyReports } from '../controllers/reportController';
import { authenticateToken } from '../middlewares/authMiddleware';

const router = Router();
router.use((_req, res, next) => { res.set('Cache-Control', 'private, no-store'); next(); });

router.get('/my-reports', authenticateToken, getMyReports);

export default router;
