import { Router } from 'express';
import { getPublicPackagePoster } from '../controllers/packageController';

// Public package routes. The package list itself comes with the catalogue (GET /api/tests).
const router = Router();

router.get('/:id/poster', getPublicPackagePoster);

export default router;
