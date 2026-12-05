import { Router } from 'express';
import {
  register, login, getMe, forgotPassword, resetPassword, validateResetToken, logout,
  googleSignIn, googleCompleteSignup, googleLinkAccount,
} from '../controllers/authController';
import { authenticateToken } from '../middlewares/authMiddleware';

const router = Router();

router.post('/register', register);
router.post('/login', login);
router.post('/forgot-password', forgotPassword);
router.get('/validate-token', validateResetToken);
router.post('/reset-password', resetPassword);
router.get('/me', authenticateToken, getMe);
router.post('/logout', authenticateToken, logout);

// Google Sign-In (patients only)
router.post('/google', googleSignIn);
router.post('/google/complete', googleCompleteSignup);
router.post('/google/link', googleLinkAccount);

export default router;
