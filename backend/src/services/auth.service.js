const bcrypt = require('bcryptjs');
const crypto = require('crypto');
const config = require('../config');
const ApiError = require('../utils/ApiError');
const {
  signAccessToken,
  signRefreshToken,
  signResetToken,
  verifyRefreshToken,
  verifyResetToken,
} = require('../utils/jwt');
const { userRepo, refreshTokenRepo } = require('../repositories/user.repository');
const prisma = require('../config/prisma');
const { sendEmail, templates } = require('./mailer.service');
const otpService = require('./otp.service');

function publicUser(user) {
  return {
    id: user.id,
    email: user.email,
    fullName: user.fullName,
    mobile: user.mobile,
    role: user.role ? user.role.name : user.roleName,
    status: user.status,
    warehouseId: user.warehouseId,
    customerId: user.customerId,
    mustChangePassword: user.mustChangePassword,
    lastLoginAt: user.lastLoginAt,
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
  };
}

async function issueTokens(user) {
  const payload = {
    sub: user.id,
    email: user.email,
    role: user.role.name,
    warehouseId: user.warehouseId,
    customerId: user.customerId,
  };
  const accessToken = signAccessToken(payload);
  const refreshToken = signRefreshToken({ sub: user.id, tokenId: crypto.randomUUID() });
  const decoded = verifyRefreshToken(refreshToken);
  await refreshTokenRepo.create({
    userId: user.id,
    token: refreshToken,
    expiresAt: new Date(decoded.exp * 1000),
  });
  return { accessToken, refreshToken };
}

// Ensures role matches expected scope for role-specific login endpoints
function assertRole(user, expected) {
  if (!user) throw ApiError.unauthorized('Invalid email or password');
  if (user.role.name !== expected) {
    throw ApiError.forbidden(`This login endpoint is for ${expected.replace('_', ' ').toLowerCase()} accounts only`);
  }
}

async function loginWithRole(email, password, expectedRole, { ip, userAgent } = {}) {
  const user = await userRepo.findByEmail(email);
  if (!user) throw ApiError.unauthorized('Invalid email or password');
  assertRole(user, expectedRole);
  if (user.status !== 'ACTIVE') throw ApiError.forbidden('Account is disabled');

  const ok = await bcrypt.compare(password, user.passwordHash);
  if (!ok) throw ApiError.unauthorized('Invalid email or password');

  // Step 1 of 2-step login — issue an OTP challenge.
  const challenge = await otpService.createChallenge({
    user: { id: user.id, email: user.email, fullName: user.fullName },
    ip, userAgent,
  });
  return {
    step: 'otp_required',
    role: user.role.name,
    ...challenge,
  };
}

async function verifyOtp(challengeId, code) {
  const user = await otpService.verify({ challengeId, code });
  await userRepo.updateLastLogin(user.id);
  const tokens = await issueTokens(user);
  // Attach warehouseName if user is scoped to a warehouse
  let warehouseName = null;
  if (user.warehouseId) {
    const wh = await prisma.warehouse.findUnique({ where: { id: user.warehouseId }, select: { name: true } });
    warehouseName = wh ? wh.name : null;
  } else if (user.customerId) {
    const cust = await prisma.customer.findUnique({
      where: { id: user.customerId },
      select: { warehouseId: true, warehouse: { select: { name: true } } },
    });
    if (cust) warehouseName = cust.warehouse ? cust.warehouse.name : null;
  }
  const pub = publicUser(user);
  return { user: { ...pub, warehouseName }, ...tokens };
}

async function resendOtp(challengeId, { ip, userAgent } = {}) {
  const challenge = await otpService.resend({ challengeId, ip, userAgent });
  return { step: 'otp_required', ...challenge };
}

async function logout(refreshToken) {
  if (!refreshToken) return;
  await refreshTokenRepo.revoke(refreshToken);
}

async function refresh(refreshToken) {
  const decoded = verifyRefreshToken(refreshToken);
  const stored = await refreshTokenRepo.findValid(refreshToken);
  if (!stored) throw ApiError.unauthorized('Refresh token invalid or revoked');

  const user = await userRepo.findById(decoded.sub);
  if (!user || user.status !== 'ACTIVE') throw ApiError.unauthorized('User inactive');

  // Rotate refresh token
  await refreshTokenRepo.revoke(refreshToken);
  const tokens = await issueTokens(user);
  return { user: publicUser(user), ...tokens };
}

async function forgotPassword(email, { portalRole, origin } = {}) {
  const normalizedEmail = String(email || '').trim().toLowerCase();
  const user = await userRepo.findByEmail(normalizedEmail);

  // If portalRole is specified from web panel (/admin/login or /warehouse/login),
  // block CUSTOMER accounts and enforce exact portal-role matching.
  if (portalRole === 'SUPER_ADMIN' || portalRole === 'WAREHOUSE_ADMIN') {
    if (user) {
      if (user.role.name === 'CUSTOMER') {
        throw ApiError.forbidden('Customer accounts cannot reset passwords from the admin web portal. Please use the mobile app.');
      }
      if (user.role.name !== portalRole) {
        const expectedPortal = portalRole === 'SUPER_ADMIN' ? 'Super Admin' : 'Warehouse Admin';
        throw ApiError.forbidden(`This email is not registered as a ${expectedPortal}. Please use the correct login portal.`);
      }
    }
  } else if (portalRole === 'CUSTOMER' && user && user.role.name !== 'CUSTOMER') {
    throw ApiError.forbidden('Admin accounts must reset their password from the web portal.');
  }

  // Do not reveal whether the account exists when email is not found
  if (!user) return { message: 'If this email exists, a reset link has been sent.' };

  const token = signResetToken({ sub: user.id, purpose: 'reset', role: user.role.name });
  const expiresAt = new Date(Date.now() + 60 * 60 * 1000);
  await userRepo.setResetToken(user.id, token, expiresAt);

  const rawUrl =
    user.role.name === 'SUPER_ADMIN'
      ? config.urls.superAdminLogin
      : user.role.name === 'WAREHOUSE_ADMIN'
      ? config.urls.warehouseLogin
      : config.urls.appWeb || config.urls.warehouseLogin;

  let webOrigin = 'https://stockanize.com';
  try {
    if (rawUrl) webOrigin = new URL(rawUrl).origin;
  } catch {
    webOrigin = String(rawUrl || 'https://stockanize.com')
      .replace(/\/(admin|warehouse)\/login\/?$/, '')
      .replace(/\/+$/, '');
  }

  const portalParam =
    user.role.name === 'SUPER_ADMIN'
      ? '&portal=admin'
      : user.role.name === 'WAREHOUSE_ADMIN'
      ? '&portal=warehouse'
      : '&portal=customer';

  const resetUrl = `${webOrigin}/reset-password?token=${encodeURIComponent(token)}${portalParam}`;

  const tpl = templates.passwordResetTemplate({ fullName: user.fullName, resetUrl });
  await sendEmail({ to: user.email, ...tpl });

  const response = { message: 'If this email exists, a reset link has been sent.' };
  // Only expose resetUrl in non-production to help local development / testing.
  if (config.env !== 'production') response.resetUrl = resetUrl;
  return response;
}

async function resetPassword(rawToken, newPassword) {
  let token = String(rawToken || '').trim();
  try {
    if (token.includes('%')) token = decodeURIComponent(token).trim();
  } catch {
    // keep trimmed token
  }

  const decoded = verifyResetToken(token);
  if (decoded.purpose && decoded.purpose !== 'reset') {
    throw ApiError.unauthorized('Invalid reset token');
  }

  const user = await userRepo.findById(decoded.sub);
  if (!user) throw ApiError.unauthorized('Invalid reset token');

  if (user.passwordResetExpiresAt && user.passwordResetExpiresAt < new Date()) {
    throw ApiError.unauthorized('Reset token has expired');
  }

  if (!user.passwordResetToken) {
    throw ApiError.unauthorized('Reset token has already been used');
  }

  const stored = String(user.passwordResetToken).trim();
  const isExactMatch = stored === token;
  const isTruncatedMatch = stored.length === 191 && token.startsWith(stored);
  if (!isExactMatch && !isTruncatedMatch) {
    throw ApiError.unauthorized('Reset token is no longer valid');
  }

  const hash = await bcrypt.hash(newPassword, config.bcryptSaltRounds);
  await userRepo.updatePassword(user.id, hash, false);
  await refreshTokenRepo.revokeAllForUser(user.id);
  return { message: 'Password has been reset. Please log in again.' };
}



async function changePassword(userId, currentPassword, newPassword) {
  const user = await userRepo.findById(userId);
  if (!user) throw ApiError.notFound('User not found');

  const ok = await bcrypt.compare(currentPassword, user.passwordHash);
  if (!ok) throw ApiError.unauthorized('Current password is incorrect');

  const hash = await bcrypt.hash(newPassword, config.bcryptSaltRounds);
  await userRepo.updatePassword(user.id, hash, false);
  await refreshTokenRepo.revokeAllForUser(user.id);
  return { message: 'Password changed successfully. Please log in again.' };
}

async function me(userId) {
  const user = await userRepo.findById(userId);
  if (!user) throw ApiError.notFound('User not found');
  return publicUser(user);
}

async function updateProfile(userId, data, updatedBy) {
  const allowed = {};
  if (data.fullName !== undefined) allowed.fullName = data.fullName;
  if (data.mobile !== undefined) allowed.mobile = data.mobile;
  const updated = await prisma.user.update({
    where: { id: userId },
    data: { ...allowed, updatedBy },
    include: { role: true },
  });
  return publicUser(updated);
}

module.exports = {
  loginWithRole,
  verifyOtp,
  resendOtp,
  logout,
  refresh,
  forgotPassword,
  resetPassword,
  changePassword,
  me,
  updateProfile,
  publicUser,
  issueTokens,
};
