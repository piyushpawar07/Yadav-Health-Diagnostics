import { Router } from 'express';
import { register, login, getMe, forgotPassword, resetPassword, validateResetToken } from '../controllers/authController';
import { authenticateToken } from '../middlewares/authMiddleware';
import { loginLimit, registerLimit, forgotPasswordLimit, resetPasswordLimit } from '../middlewares/rateLimit';

const router = Router();

router.post('/register', registerLimit, register);
router.post('/login', loginLimit, login);
router.post('/forgot-password', forgotPasswordLimit, forgotPassword);
router.get('/validate-token', resetPasswordLimit, validateResetToken);
router.post('/reset-password', resetPasswordLimit, resetPassword);
router.get('/me', authenticateToken, getMe);

export default router;
