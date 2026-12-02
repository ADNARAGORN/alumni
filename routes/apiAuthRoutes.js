const express = require('express');
const router = express.Router();
const AuthController = require('../controllers/authController');
const requireAuth = require('../middleware/authMiddleware');

// API Auth Rotaları (/api/auth/...)
router.post('/register', AuthController.registerApi);
router.get('/verify-email', AuthController.verifyEmailApi);
router.post('/resend-verification', AuthController.resendVerificationApi);
router.post('/forgot-password', AuthController.forgotPasswordApi);
router.post('/reset-password', AuthController.resetPasswordApi);
router.post('/login', AuthController.loginApi);
router.post('/logout', AuthController.logoutApi);
router.get('/me', requireAuth, AuthController.getCurrentUserApi);
router.get('/navigation', AuthController.getNavigationApi);
router.post('/verify-captcha', AuthController.verifyCaptchaApi);

module.exports = router;
