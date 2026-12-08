const prisma = require('../config/prisma');
const authService = require('../services/auth.service');
const ApiError = require('../utils/ApiError');
const { ok } = require('../utils/apiResponse');

function ctx(req) {
  return { ip: req.ip, userAgent: req.headers['user-agent'] || null };
}

// -------- Role-specific login endpoints (Step 1 — issues OTP) --------
async function loginSuperAdmin(req, res) {
  const { email, password } = req.body;
  const result = await authService.loginWithRole(email, password, 'SUPER_ADMIN', ctx(req));
  return ok(res, result, 'OTP sent to your registered email');
}

async function loginWarehouse(req, res) {
  const { email, password } = req.body;
  const result = await authService.loginWithRole(email, password, 'WAREHOUSE_ADMIN', ctx(req));
  return ok(res, result, 'OTP sent to your registered email');
}

async function loginCustomer(req, res) {
  const { email, password } = req.body;
  const result = await authService.loginWithRole(email, password, 'CUSTOMER', ctx(req));
  return ok(res, result, 'OTP sent to your registered email');
}

// -------- OTP verification (Step 2 — issues JWT tokens) --------
async function verifyOtp(req, res) {
  const { challengeId, otp } = req.body;
  const result = await authService.verifyOtp(challengeId, otp);
  return ok(res, result, 'Login successful');
}

async function resendOtp(req, res) {
  const { challengeId } = req.body;
  const result = await authService.resendOtp(challengeId, ctx(req));
  return ok(res, result, 'A new OTP has been sent');
}

// -------- Shared --------
async function logout(req, res) {
  const { refreshToken } = req.body || {};
  await authService.logout(refreshToken);
  return ok(res, null, 'Logged out');
}

async function refresh(req, res) {
  const result = await authService.refresh(req.body.refreshToken);
  return ok(res, result, 'Token refreshed');
}

async function forgotPassword(req, res) {
  const result = await authService.forgotPassword(req.body.email, {
    portalRole: req.body.portalRole,
    origin: req.headers.origin || req.headers.referer || '',
  });
  return ok(res, result, result.message);
}

async function verifyResetOtp(req, res) {
  const result = await authService.verifyResetOtp(req.body);
  return ok(res, result, result.message);
}

async function resetPassword(req, res) {
  const result = await authService.resetPassword(req.body);
  return ok(res, null, result.message);
}

async function changePassword(req, res) {
  const result = await authService.changePassword(req.user.id, req.body.currentPassword, req.body.newPassword);
  return ok(res, null, result.message);
}

async function me(req, res) {
  const user = await authService.me(req.user.id);
  return ok(res, user);
}

async function getProfile(req, res) {
  const profile = await authService.getProfile(req.user.id);
  return ok(res, profile);
}

async function updateProfile(req, res) {
  const profile = await authService.updateProfileData(
    req.user.id,
    req.user.customerId,
    req.body,
    req.user.id
  );
  return ok(res, profile, 'Profile updated');
}

async function updateFcmToken(req, res) {
  const { fcmToken } = req.body;
  if (!fcmToken || typeof fcmToken !== 'string') {
    throw ApiError.badRequest('fcmToken is required');
  }
  await prisma.user.update({
    where: { id: req.user.id },
    data: { fcmToken: fcmToken.trim() },
  });
  return ok(res, { saved: true }, 'FCM token updated');
}

module.exports = {
  loginSuperAdmin,
  loginWarehouse,
  loginCustomer,
  verifyOtp,
  resendOtp,
  logout,
  refresh,
  forgotPassword,
  verifyResetOtp,
  resetPassword,
  changePassword,
  me,
  getProfile,
  updateProfile,
  updateFcmToken,
};