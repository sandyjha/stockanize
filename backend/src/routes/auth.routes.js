const express = require('express');
const asyncHandler = require('../utils/asyncHandler');
const validate = require('../middlewares/validate');
const { authLimiter } = require('../middlewares/rateLimiter');
const { requireAuth } = require('../middlewares/auth');
const authCtrl = require('../controllers/auth.controller');
const {
  loginSchema,
  forgotPasswordSchema,
  resetPasswordSchema,
  changePasswordSchema,
  refreshTokenSchema,
  verifyOtpSchema,
  resendOtpSchema,
} = require('../validators/auth.validator');
const { updateProfileSchema } = require('../validators/profile.validator');

const router = express.Router();

/**
 * @openapi
 * tags:
 *   - name: Auth
 *     description: Authentication endpoints (2-step OTP logins, JWT refresh, password management)
 */

/**
 * @openapi
 * /api/auth/super-admin/login:
 *   post:
 *     tags: [Auth]
 *     summary: Step 1 - Super Admin login (generates OTP)
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/LoginRequest'
 *     responses:
 *       200:
 *         description: Credentials verified, OTP challenge initiated
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success: { type: boolean, example: true }
 *                 data:
 *                   type: object
 *                   properties:
 *                     challengeId: { type: string, example: "9a7593c6-9da4-4fbb-8d59-2169994c502b" }
 *                     email: { type: string, example: "admin@stockanize.com" }
 *                     expiresAt: { type: string, format: date-time, example: "2026-08-24T10:05:00.000Z" }
 *                     maxAttempts: { type: integer, example: 5 }
 *                     devOtp: { type: string, nullable: true, example: "233776" }
 *       401:
 *         description: Invalid email or password
 */
router.post('/super-admin/login', authLimiter, validate({ body: loginSchema }), asyncHandler(authCtrl.loginSuperAdmin));

/**
 * @openapi
 * /api/auth/warehouse/login:
 *   post:
 *     tags: [Auth]
 *     summary: Step 1 - Warehouse Admin login (generates OTP)
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/LoginRequest'
 *     responses:
 *       200:
 *         description: Credentials verified, OTP challenge initiated
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success: { type: boolean, example: true }
 *                 data:
 *                   type: object
 *                   properties:
 *                     challengeId: { type: string, example: "9a7593c6-9da4-4fbb-8d59-2169994c502b" }
 *                     email: { type: string, example: "sandeepkumarjha94@yahoo.com" }
 *                     expiresAt: { type: string, format: date-time, example: "2026-08-24T10:05:00.000Z" }
 *                     maxAttempts: { type: integer, example: 5 }
 *                     devOtp: { type: string, nullable: true, example: "233776" }
 *       401:
 *         description: Invalid email or password
 */
router.post('/warehouse/login', authLimiter, validate({ body: loginSchema }), asyncHandler(authCtrl.loginWarehouse));

/**
 * @openapi
 * /api/auth/customer/login:
 *   post:
 *     tags: [Auth]
 *     summary: Step 1 - Customer login (generates OTP)
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/LoginRequest'
 *     responses:
 *       200:
 *         description: Credentials verified, OTP challenge initiated
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success: { type: boolean, example: true }
 *                 data:
 *                   type: object
 *                   properties:
 *                     challengeId: { type: string, example: "9a7593c6-9da4-4fbb-8d59-2169994c502b" }
 *                     email: { type: string, example: "customer@company.com" }
 *                     expiresAt: { type: string, format: date-time }
 *                     maxAttempts: { type: integer, example: 5 }
 *       401:
 *         description: Invalid credentials
 */
router.post('/customer/login', authLimiter, validate({ body: loginSchema }), asyncHandler(authCtrl.loginCustomer));

/**
 * @openapi
 * /api/auth/verify-otp:
 *   post:
 *     tags: [Auth]
 *     summary: Step 2 - Verify OTP & receive JWT access + refresh tokens
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [challengeId, otp]
 *             properties:
 *               challengeId:
 *                 type: string
 *                 example: "9a7593c6-9da4-4fbb-8d59-2169994c502b"
 *               otp:
 *                 type: string
 *                 example: "233776"
 *     responses:
 *       200:
 *         description: OTP verified; tokens issued
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success: { type: boolean, example: true }
 *                 data:
 *                   type: object
 *                   properties:
 *                     accessToken: { type: string, example: "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..." }
 *                     refreshToken: { type: string, example: "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..." }
 *                     user:
 *                       $ref: '#/components/schemas/User'
 *       400:
 *         description: OTP expired / already consumed
 *       401:
 *         description: Invalid OTP
 *       429:
 *         description: Too many incorrect attempts
 */
router.post('/verify-otp', authLimiter, validate({ body: verifyOtpSchema }), asyncHandler(authCtrl.verifyOtp));

/**
 * @openapi
 * /api/auth/resend-otp:
 *   post:
 *     tags: [Auth]
 *     summary: Resend a new OTP (60s cooldown; invalidates previous challenge)
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [challengeId]
 *             properties:
 *               challengeId:
 *                 type: string
 *                 example: "9a7593c6-9da4-4fbb-8d59-2169994c502b"
 *     responses:
 *       200:
 *         description: New OTP generated and dispatched
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success: { type: boolean, example: true }
 *                 data:
 *                   type: object
 *                   properties:
 *                     challengeId: { type: string, example: "e2b027d1-9f20-4a88-8120-880c598ebcb2" }
 *                     expiresAt: { type: string, format: date-time }
 *       429:
 *         description: Cooldown active — must wait before requesting a new OTP
 */
router.post('/resend-otp', authLimiter, validate({ body: resendOtpSchema }), asyncHandler(authCtrl.resendOtp));

/**
 * @openapi
 * /api/auth/refresh:
 *   post:
 *     tags: [Auth]
 *     summary: Rotate refresh token & issue new access token
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [refreshToken]
 *             properties:
 *               refreshToken:
 *                 type: string
 *                 example: "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
 *     responses:
 *       200:
 *         description: New access and refresh token pair
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success: { type: boolean, example: true }
 *                 data:
 *                   type: object
 *                   properties:
 *                     accessToken: { type: string }
 *                     refreshToken: { type: string }
 *       401:
 *         description: Invalid, expired, or revoked refresh token
 */
router.post('/refresh', validate({ body: refreshTokenSchema }), asyncHandler(authCtrl.refresh));

/**
 * @openapi
 * /api/auth/logout:
 *   post:
 *     tags: [Auth]
 *     summary: Revoke refresh token and log out
 *     requestBody:
 *       required: false
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               refreshToken:
 *                 type: string
 *     responses:
 *       200:
 *         description: Successfully logged out
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success: { type: boolean, example: true }
 *                 message: { type: string, example: "Logged out successfully" }
 */
router.post('/logout', asyncHandler(authCtrl.logout));

/**
 * @openapi
 * /api/auth/forgot-password:
 *   post:
 *     tags: [Auth]
 *     summary: Request password reset email
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [email]
 *             properties:
 *               email:
 *                 type: string
 *                 format: email
 *                 example: admin@stockanize.com
 *     responses:
 *       200:
 *         description: Password reset email dispatched (if email exists)
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success: { type: boolean, example: true }
 *                 message: { type: string, example: "Password reset link sent to email" }
 */
router.post('/forgot-password', authLimiter, validate({ body: forgotPasswordSchema }), asyncHandler(authCtrl.forgotPassword));

/**
 * @openapi
 * /api/auth/reset-password:
 *   post:
 *     tags: [Auth]
 *     summary: Set new password using reset token
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [token, newPassword]
 *             properties:
 *               token:
 *                 type: string
 *               newPassword:
 *                 type: string
 *                 format: password
 *                 example: "NewSecurePassword123!"
 *     responses:
 *       200:
 *         description: Password updated successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success: { type: boolean, example: true }
 *                 message: { type: string, example: "Password has been reset" }
 *       400:
 *         description: Invalid or expired reset token
 */
router.post('/reset-password', authLimiter, validate({ body: resetPasswordSchema }), asyncHandler(authCtrl.resetPassword));

/**
 * @openapi
 * /api/auth/change-password:
 *   post:
 *     tags: [Auth]
 *     summary: Change password (authenticated)
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [currentPassword, newPassword]
 *             properties:
 *               currentPassword:
 *                 type: string
 *                 format: password
 *               newPassword:
 *                 type: string
 *                 format: password
 *     responses:
 *       200:
 *         description: Password changed successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success: { type: boolean, example: true }
 *                 message: { type: string, example: "Password updated successfully" }
 *       401:
 *         description: Current password incorrect or unauthorized
 */
router.post('/change-password', requireAuth, validate({ body: changePasswordSchema }), asyncHandler(authCtrl.changePassword));

/**
 * @openapi
 * /api/auth/me:
 *   get:
 *     tags: [Auth]
 *     summary: Get current authenticated user profile
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Current user profile
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success: { type: boolean, example: true }
 *                 data:
 *                   $ref: '#/components/schemas/User'
 *       401:
 *         description: Unauthorized
 */
router.get('/me', requireAuth, asyncHandler(authCtrl.me));

/**
 * @openapi
 * /api/auth/me:
 *   patch:
 *     tags: [Auth]
 *     summary: Update profile details (full name / mobile)
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               fullName:
 *                 type: string
 *                 example: "Sandeep Kumar Jha"
 *               phone:
 *                 type: string
 *                 example: "+919876543210"
 *     responses:
 *       200:
 *         description: Profile updated
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success: { type: boolean, example: true }
 *                 data:
 *                   $ref: '#/components/schemas/User'
 *       401:
 *         description: Unauthorized
 */
router.patch('/me', requireAuth, validate({ body: updateProfileSchema }), asyncHandler(authCtrl.updateProfile));
router.post('/fcm-token', requireAuth, asyncHandler(authCtrl.updateFcmToken));
module.exports = router;
