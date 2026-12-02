const express = require('express');
const router = express.Router();
const AuthController = require('../controllers/authController');

// Web Auth Rotaları (/register, /verify-email, /resend-verification, /login, /logout, /forgot-password, /reset-password)
router.get('/register', AuthController.renderRegisterPage);
router.post('/register', AuthController.registerWeb);

router.get('/verify-email', AuthController.verifyEmailWeb);
router.post('/resend-verification', AuthController.resendVerificationWeb);

router.get('/forgot-password', AuthController.renderForgotPasswordPage);
router.post('/forgot-password', AuthController.forgotPasswordWeb);

router.get('/reset-password', AuthController.renderResetPasswordPage);
router.post('/reset-password', AuthController.resetPasswordWeb);

router.get('/login', AuthController.renderLoginPage);
router.post('/login', AuthController.loginWeb);

router.get('/logout', AuthController.logoutWeb);
router.post('/logout', AuthController.logoutWeb);

module.exports = router;
