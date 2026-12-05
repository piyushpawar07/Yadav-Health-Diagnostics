import { Router } from 'express';
import {
  register, login, getMe, forgotPassword, resetPassword, validateResetToken, logout,
  googleSignIn, googleCompleteSignup, googleLinkAccount,
} from '../controllers/authController';
import { authenticateToken } from '../middlewares/authMiddleware';
import {
  loginLimit, registerLimit, forgotPasswordLimit, resetPasswordLimit, googleSignInLimit, googleLinkAccountLimit,
} from '../middlewares/rateLimit';

const router = Router();

router.post('/register', registerLimit, register);
router.post('/login', loginLimit, login);
router.post('/forgot-password', forgotPasswordLimit, forgotPassword);
router.get('/validate-token', resetPasswordLimit, validateResetToken);
router.post('/reset-password', resetPasswordLimit, resetPassword);
router.get('/me', authenticateToken, getMe);
router.post('/logout', authenticateToken, logout);

// Google Sign-In (patients only)
router.post('/google', googleSignInLimit, googleSignIn);
router.post('/google/complete', registerLimit, googleCompleteSignup);
router.post('/google/link', loginLimit, googleLinkAccountLimit, googleLinkAccount);

export default router;
