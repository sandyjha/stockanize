const express = require('express');
const { z } = require('zod');
const asyncHandler = require('../utils/asyncHandler');
const validate = require('../middlewares/validate');
const { authLimiter } = require('../middlewares/rateLimiter');
const { requireAuth } = require('../middlewares/auth');
const authCtrl = require('../controllers/auth.controller');
const {
  loginSchema,
  forgotPasswordSchema,
  changePasswordSchema,
  refreshTokenSchema,
  verifyOtpSchema,
  resendOtpSchema,
} = require('../validators/auth.validator');
const { updateProfileSchema } = require('../validators/profile.validator');

const router = express.Router();

const verifyResetOtpSchema = z.object({
  email: z.string().trim().email('Valid email is required'),
  otp: z.string().trim().regex(/^\d{6}$/, 'OTP must be 6 digits'),
});

const combinedResetPasswordSchema = z
  .object({
    token: z.string().trim().min(1).optional(),
    email: z.string().trim().email('Valid email is required').optional(),
    otp: z.string().trim().regex(/^\d{6}$/, 'OTP must be 6 digits').optional(),
    newPassword: z.string().min(6, 'New password must be at least 6 characters'),
    confirmPassword: z.string().min(6).optional(),
  })
  .refine(
    (data) => Boolean(data.token) || Boolean(data.email && data.otp),
    {
      message: 'Either reset token or email with 6-digit OTP is required',
      path: ['token'],
    }
  )
  .refine(
    (data) => data.confirmPassword === undefined || data.newPassword === data.confirmPassword,
    {
      message: 'New password and confirm password do not match',
      path: ['confirmPassword'],
    }
  );

router.post('/super-admin/login', authLimiter, validate({ body: loginSchema }), asyncHandler(authCtrl.loginSuperAdmin));
router.post('/warehouse/login', authLimiter, validate({ body: loginSchema }), asyncHandler(authCtrl.loginWarehouse));
router.post('/customer/login', authLimiter, validate({ body: loginSchema }), asyncHandler(authCtrl.loginCustomer));

router.post('/verify-otp', authLimiter, validate({ body: verifyOtpSchema }), asyncHandler(authCtrl.verifyOtp));
router.post('/resend-otp', authLimiter, validate({ body: resendOtpSchema }), asyncHandler(authCtrl.resendOtp));
router.post('/refresh', validate({ body: refreshTokenSchema }), asyncHandler(authCtrl.refresh));
router.post('/logout', asyncHandler(authCtrl.logout));

router.post('/forgot-password', authLimiter, validate({ body: forgotPasswordSchema }), asyncHandler(authCtrl.forgotPassword));
router.post('/forgot-password/verify-otp', authLimiter, validate({ body: verifyResetOtpSchema }), asyncHandler(authCtrl.verifyResetOtp));
router.post('/reset-password', authLimiter, validate({ body: combinedResetPasswordSchema }), asyncHandler(authCtrl.resetPassword));

router.post('/change-password', requireAuth, validate({ body: changePasswordSchema }), asyncHandler(authCtrl.changePassword));
router.get('/me', requireAuth, asyncHandler(authCtrl.me));
router.get('/profile', requireAuth, asyncHandler(authCtrl.getProfile));
router.patch('/profile', requireAuth, validate({ body: updateProfileSchema }), asyncHandler(authCtrl.updateProfile));
router.patch('/me', requireAuth, validate({ body: updateProfileSchema }), asyncHandler(authCtrl.updateProfile));
router.post('/fcm-token', requireAuth, asyncHandler(authCtrl.updateFcmToken));

module.exports = router;