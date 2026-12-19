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
const { evaluateWarehouseAccess } = require('../utils/subscriptionAccess');

async function assertWarehouseAccessForUser(user) {
  if (!user || user.role?.name === 'SUPER_ADMIN' || !user.warehouseId) return null;
  const warehouse = await prisma.warehouse.findUnique({ where: { id: user.warehouseId } });
  const access = evaluateWarehouseAccess(warehouse);
  if (!access.allowed) {
    throw new ApiError(403, access.code, access.reason, access);
  }
  return { warehouse, access };
}

function hashResetOtp(otp) {
  return crypto.createHash('sha256').update(String(otp).trim()).digest('hex');
}

async function loadUserEmailIdentity(user) {
  if (!user) {
    return {
      recipientName: 'User',
      accountType: 'Warehouse',
      warehouseName: null,
      customerName: null,
      notifyEmails: [],
    };
  }

  const roleName = user.role?.name || null;
  let warehouseName = null;
  let customerName = null;
  let recipientName = user.fullName || 'User';
  const emailSet = new Set();
  const addEmail = (raw) => {
    const clean = String(raw || '').trim().toLowerCase();
    if (clean && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clean)) emailSet.add(clean);
  };
  addEmail(user.email);

  if (user.customerId) {
    const cust = await prisma.customer.findUnique({
      where: { id: user.customerId },
      select: {
        businessName: true,
        contactPerson: true,
        businessEmail: true,
        warehouse: { select: { name: true } },
      },
    });
    if (cust) {
      customerName = cust.businessName || null;
      warehouseName = cust.warehouse?.name || null;
      recipientName = cust.contactPerson || cust.businessName || user.fullName || 'Customer';
      addEmail(cust.businessEmail);
    }
  } else if (user.warehouseId) {
    const wh = await prisma.warehouse.findUnique({
      where: { id: user.warehouseId },
      select: { name: true, email: true },
    });
    if (wh) {
      warehouseName = wh.name || null;
      recipientName = user.fullName || wh.name || 'Warehouse Admin';
      if (roleName === 'WAREHOUSE_ADMIN') addEmail(wh.email);
    }
  }

  const accountType =
    roleName === 'SUPER_ADMIN'
      ? 'Super Admin'
      : roleName === 'CUSTOMER'
      ? 'Customer'
      : 'Warehouse';

  return {
    recipientName,
    accountType,
    warehouseName,
    customerName,
    notifyEmails: Array.from(emailSet),
  };
}

async function notifyPasswordChanged(user, changedVia) {
  try {
    const identity = await loadUserEmailIdentity(user);
    if (!identity.notifyEmails.length) return;
    const tpl = templates.passwordChangedTemplate({
      recipientName: identity.recipientName,
      accountType: identity.accountType,
      warehouseName: identity.warehouseName,
      customerName: identity.customerName,
      email: user.email,
      changedVia,
      changedAt: new Date(),
    });
    await Promise.allSettled(
      identity.notifyEmails.map((to) => sendEmail({ to, ...tpl }))
    );
  } catch (err) {
    console.error('[Auth] Failed to send password changed email:', err.message);
  }
}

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

function formatCustomerProfile(customer) {
  if (!customer) return null;
  const p = customer.profile || {};
  return {
    id: customer.id,
    warehouseId: customer.warehouseId,
    warehouseName: customer.warehouse ? customer.warehouse.name : null,
    businessName: customer.businessName,
    businessLogoUrl: customer.businessLogoUrl,
    contactPerson: customer.contactPerson,
    businessEmail: customer.businessEmail,
    businessPhone: customer.businessPhone,
    businessCategory: customer.businessCategory,
    category: customer.businessCategory,
    address: customer.address,
    perCartonPerDayRate:
      customer.perCartonPerDayRate != null ? Number(customer.perCartonPerDayRate) : null,
    ratePerCartonPerDay:
      customer.perCartonPerDayRate != null ? Number(customer.perCartonPerDayRate) : null,
    status: customer.status,
    gstNumber: p.gstNumber || null,
    pan: p.panNumber || null,
    panNumber: p.panNumber || null,
    city: p.city || null,
    state: p.state || null,
    country: p.country || null,
    pincode: p.pincode || null,
    createdAt: customer.createdAt,
    updatedAt: customer.updatedAt,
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

  await assertWarehouseAccessForUser(user);

  // Step 1 of 2-step login — issue an OTP challenge.
  const challenge = await otpService.createChallenge({
    user: { id: user.id, email: user.email, fullName: user.fullName, roleName: user.role.name },
    ip,
    userAgent,
  });
  return {
    step: 'otp_required',
    role: user.role.name,
    ...challenge,
  };
}

async function verifyOtp(challengeId, code) {
  const user = await otpService.verify({ challengeId, code });
  const whCheck = await assertWarehouseAccessForUser(user);
  await userRepo.updateLastLogin(user.id);
  const tokens = await issueTokens(user);

  let warehouseName = whCheck?.warehouse?.name || null;
  let customerProfile = null;
  const subscription = whCheck?.access || null;

  if (user.customerId) {
    const cust = await prisma.customer.findUnique({
      where: { id: user.customerId },
      include: {
        warehouse: { select: { name: true } },
        profile: true,
      },
    });
    if (cust) {
      warehouseName = cust.warehouse ? cust.warehouse.name : warehouseName;
      customerProfile = formatCustomerProfile(cust);
    }
  } else if (user.warehouseId && !warehouseName) {
    const wh = await prisma.warehouse.findUnique({
      where: { id: user.warehouseId },
      select: { name: true },
    });
    warehouseName = wh ? wh.name : null;
  }

  const pub = publicUser(user);
  return {
    user: { ...pub, warehouseName, subscription },
    customer: customerProfile,
    subscription,
    ...tokens,
  };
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
  const whCheck = await assertWarehouseAccessForUser(user);

  // Rotate refresh token
  await refreshTokenRepo.revoke(refreshToken);
  const tokens = await issueTokens(user);
  return { user: { ...publicUser(user), subscription: whCheck?.access || null }, ...tokens };
}

async function forgotPassword(email, { portalRole } = {}) {
  const normalizedEmail = String(email || '').trim().toLowerCase();
  const user = await userRepo.findByEmail(normalizedEmail);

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

  if (!user || user.isDeleted) {
    return { message: 'If this email exists, reset instructions have been sent.' };
  }

  if (user.status !== 'ACTIVE') {
    throw ApiError.forbidden('Account is disabled');
  }

  if (user.role.name === 'CUSTOMER') {
    const otp = String(crypto.randomInt(100000, 999999));
    const otpHash = hashResetOtp(otp);
    const expiresAt = new Date(Date.now() + 10 * 60 * 1000);

    await prisma.user.update({
      where: { id: user.id },
      data: {
        passwordResetToken: otpHash,
        passwordResetExpiresAt: expiresAt,
      },
    });

    const identity = await loadUserEmailIdentity(user);
    const otpTpl = templates.passwordResetOtpTemplate({
      recipientName: identity.recipientName,
      accountType: identity.accountType,
      warehouseName: identity.warehouseName,
      customerName: identity.customerName,
      otp,
      expiresInMinutes: 10,
    });
    await sendEmail({ to: user.email, ...otpTpl });

    const response = {
      flow: 'OTP',
      message: 'If this email exists, a 6-digit OTP has been sent.',
      expiresAt,
    };
    if (config.env !== 'production') response.devOtp = otp;
    return response;
  }

  const token = signResetToken({ sub: user.id, purpose: 'reset', role: user.role.name });
  const expiresAt = new Date(Date.now() + 60 * 60 * 1000);
  await userRepo.setResetToken(user.id, token, expiresAt);

  const rawUrl =
    user.role.name === 'SUPER_ADMIN'
      ? config.urls.superAdminLogin
      : user.role.name === 'WAREHOUSE_ADMIN'
      ? config.urls.warehouseLogin
      : config.urls.appWeb || config.urls.warehouseLogin;

  let webOrigin = 'https://app.stockanize.com';
  try {
    if (rawUrl) webOrigin = new URL(rawUrl).origin;
  } catch {
    webOrigin = String(rawUrl || 'https://app.stockanize.com')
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

  const identity = await loadUserEmailIdentity(user);
  const tpl = templates.passwordResetTemplate({
    fullName: identity.recipientName,
    accountType: identity.accountType,
    warehouseName: identity.warehouseName,
    resetUrl,
  });
  await sendEmail({ to: user.email, ...tpl });

  const response = {
    flow: 'LINK',
    message: 'If this email exists, a reset link has been sent.',
  };
  if (config.env !== 'production') response.resetUrl = resetUrl;
  return response;
}

async function verifyResetOtp({ email, otp }) {
  const normalizedEmail = String(email || '').trim().toLowerCase();
  const cleanOtp = String(otp || '').trim();
  const user = await userRepo.findByEmail(normalizedEmail);

  if (!user || user.isDeleted || user.role.name !== 'CUSTOMER') {
    throw ApiError.badRequest('Invalid or expired OTP');
  }
  if (!user.passwordResetToken) {
    throw ApiError.badRequest('Invalid or expired OTP');
  }
  if (user.passwordResetExpiresAt && user.passwordResetExpiresAt < new Date()) {
    throw ApiError.badRequest('OTP has expired');
  }
  if (user.passwordResetToken !== hashResetOtp(cleanOtp)) {
    throw ApiError.badRequest('Invalid OTP');
  }

  return { verified: true, message: 'OTP verified successfully' };
}

async function assertNotSameAsCurrentPassword(newPassword, currentHash, message) {
  if (!currentHash) return;
  const isSame = await bcrypt.compare(String(newPassword || ''), currentHash);
  if (isSame) {
    throw ApiError.badRequest(message);
  }
}

async function resetPassword(payloadOrToken, maybeNewPassword) {
  const isObjectPayload = typeof payloadOrToken === 'object' && payloadOrToken !== null;
  const email = isObjectPayload ? payloadOrToken.email : undefined;
  const otp = isObjectPayload ? payloadOrToken.otp : undefined;
  const rawToken = isObjectPayload ? payloadOrToken.token : payloadOrToken;
  const newPassword = isObjectPayload ? payloadOrToken.newPassword : maybeNewPassword;

  if (email && otp) {
    const normalizedEmail = String(email).trim().toLowerCase();
    const cleanOtp = String(otp).trim();
    const user = await userRepo.findByEmail(normalizedEmail);

    if (!user || user.isDeleted || user.role.name !== 'CUSTOMER') {
      throw ApiError.badRequest('Invalid or expired OTP');
    }
    if (!user.passwordResetToken) {
      throw ApiError.badRequest('Invalid or expired OTP');
    }
    if (user.passwordResetExpiresAt && user.passwordResetExpiresAt < new Date()) {
      throw ApiError.badRequest('OTP has expired');
    }
    if (user.passwordResetToken !== hashResetOtp(cleanOtp)) {
      throw ApiError.badRequest('Invalid OTP');
    }

    await assertNotSameAsCurrentPassword(
      newPassword,
      user.passwordHash,
      'You cannot reuse your previous password. Please enter a different new password.'
    );

    const hash = await bcrypt.hash(newPassword, config.bcryptSaltRounds);
    await userRepo.updatePassword(user.id, hash, false);
    await prisma.user.update({
      where: { id: user.id },
      data: {
        passwordResetToken: null,
        passwordResetExpiresAt: null,
      },
    });
    await refreshTokenRepo.revokeAllForUser(user.id);
    await notifyPasswordChanged(user, 'Forgot Password (OTP)');
    return { message: 'Password has been reset. Please log in again.' };
  }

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

  await assertNotSameAsCurrentPassword(
    newPassword,
    user.passwordHash,
    'You cannot reuse your previous password. Please enter a different new password.'
  );

  const hash = await bcrypt.hash(newPassword, config.bcryptSaltRounds);
  await userRepo.updatePassword(user.id, hash, false);
  await refreshTokenRepo.revokeAllForUser(user.id);
  await notifyPasswordChanged(user, 'Forgot Password (Reset Link)');
  return { message: 'Password has been reset. Please log in again.' };
}

async function changePassword(userId, currentPassword, newPassword) {
  const user = await userRepo.findById(userId);
  if (!user) throw ApiError.notFound('User not found');

  const ok = await bcrypt.compare(currentPassword, user.passwordHash);
  if (!ok) throw ApiError.unauthorized('Current password is incorrect');

  await assertNotSameAsCurrentPassword(
    newPassword,
    user.passwordHash,
    'New password cannot be the same as your previous password. Please choose a different password.'
  );

  const hash = await bcrypt.hash(newPassword, config.bcryptSaltRounds);
  await userRepo.updatePassword(user.id, hash, false);
  await refreshTokenRepo.revokeAllForUser(user.id);
  await notifyPasswordChanged(user, 'Change Password');
  return { message: 'Password changed successfully. Please log in again.' };
}

async function me(userId) {
  const user = await userRepo.findById(userId);
  if (!user) throw ApiError.notFound('User not found');
  return publicUser(user);
}

async function getProfile(userId) {
  const user = await userRepo.findById(userId);
  if (!user || user.isDeleted) throw ApiError.notFound('User not found');

  let warehouseName = null;
  let customerProfile = null;
  let subscription = null;

  if (user.customerId) {
    const cust = await prisma.customer.findUnique({
      where: { id: user.customerId },
      include: {
        warehouse: true,
        profile: true,
      },
    });
    if (cust) {
      warehouseName = cust.warehouse ? cust.warehouse.name : null;
      customerProfile = formatCustomerProfile(cust);
      if (cust.warehouse) subscription = evaluateWarehouseAccess(cust.warehouse);
    }
  } else if (user.warehouseId) {
    const wh = await prisma.warehouse.findUnique({
      where: { id: user.warehouseId },
    });
    warehouseName = wh ? wh.name : null;
    if (wh && user.role?.name !== 'SUPER_ADMIN') {
      subscription = evaluateWarehouseAccess(wh);
    }
  }

  return {
    user: { ...publicUser(user), warehouseName, subscription },
    customer: customerProfile,
    subscription,
  };
}

async function updateProfileData(userId, customerId, payload, updatedBy) {
  const user = await userRepo.findById(userId);
  if (!user || user.isDeleted) throw ApiError.notFound('User not found');

  const userUpdates = {};
  if (payload.fullName !== undefined) {
    userUpdates.fullName = String(payload.fullName).trim();
  } else if (payload.contactPerson !== undefined) {
    userUpdates.fullName = String(payload.contactPerson).trim();
  }

  if (payload.mobile !== undefined) {
    userUpdates.mobile = payload.mobile === null ? null : String(payload.mobile).trim();
  } else if (payload.businessPhone !== undefined) {
    userUpdates.mobile = String(payload.businessPhone).trim();
  }

  let updatedUser = user;
  if (Object.keys(userUpdates).length > 0) {
    updatedUser = await prisma.user.update({
      where: { id: userId },
      data: { ...userUpdates, updatedBy },
      include: { role: true },
    });
  }

  const targetCustomerId = customerId || user.customerId;
  let customerProfile = null;

  if (targetCustomerId) {
    const customerData = {};
    if (payload.businessName !== undefined) customerData.businessName = String(payload.businessName).trim();
    if (payload.businessLogoUrl !== undefined) {
      customerData.businessLogoUrl = payload.businessLogoUrl ? String(payload.businessLogoUrl).trim() : null;
    }
    if (payload.contactPerson !== undefined) {
      customerData.contactPerson = String(payload.contactPerson).trim();
    } else if (payload.fullName !== undefined) {
      customerData.contactPerson = String(payload.fullName).trim();
    }
    if (payload.businessEmail !== undefined) {
      customerData.businessEmail = String(payload.businessEmail).trim().toLowerCase();
    }
    if (payload.businessPhone !== undefined) {
      customerData.businessPhone = String(payload.businessPhone).trim();
    } else if (payload.mobile !== undefined && payload.mobile) {
      customerData.businessPhone = String(payload.mobile).trim();
    }

    const categoryInput =
      payload.businessCategory !== undefined ? payload.businessCategory : payload.category;
    if (categoryInput !== undefined) {
      const cleanCat = categoryInput === null ? null : String(categoryInput).trim();
      customerData.businessCategory =
        !cleanCat || cleanCat.toLowerCase() === 'none / clear' || cleanCat.toLowerCase() === 'none'
          ? null
          : cleanCat;
    }

    if (payload.address !== undefined) {
      customerData.address = String(payload.address).trim();
    }

    // Note: perCartonPerDayRate is billing rate; allow only if explicitly passed by non-customer or keep protected
    if (Object.keys(customerData).length > 0) {
      customerData.updatedBy = updatedBy;
      await prisma.customer.update({
        where: { id: targetCustomerId },
        data: customerData,
      });
    }

    const profileData = {};
    if (payload.gstNumber !== undefined) {
      profileData.gstNumber = payload.gstNumber ? String(payload.gstNumber).trim().toUpperCase() : null;
    }
    const panInput = payload.pan !== undefined ? payload.pan : payload.panNumber;
    if (panInput !== undefined) {
      profileData.panNumber = panInput ? String(panInput).trim().toUpperCase() : null;
    }
    if (payload.city !== undefined) {
      profileData.city = payload.city ? String(payload.city).trim() : null;
    }
    if (payload.state !== undefined) {
      profileData.state = payload.state ? String(payload.state).trim() : null;
    }
    if (payload.country !== undefined) {
      profileData.country = payload.country ? String(payload.country).trim() : null;
    }
    if (payload.pincode !== undefined) {
      profileData.pincode = payload.pincode ? String(payload.pincode).trim() : null;
    }

    if (Object.keys(profileData).length > 0) {
      await prisma.customerProfile.upsert({
        where: { customerId: targetCustomerId },
        create: {
          customerId: targetCustomerId,
          ...profileData,
        },
        update: profileData,
      });
    }

    const refreshedCustomer = await prisma.customer.findUnique({
      where: { id: targetCustomerId },
      include: {
        warehouse: { select: { name: true } },
        profile: true,
      },
    });
    customerProfile = formatCustomerProfile(refreshedCustomer);
  }

  const warehouseName =
    customerProfile?.warehouseName ||
    (updatedUser.warehouseId
      ? (
          await prisma.warehouse.findUnique({
            where: { id: updatedUser.warehouseId },
            select: { name: true },
          })
        )?.name || null
      : null);

  return {
    user: { ...publicUser(updatedUser), warehouseName },
    customer: customerProfile,
  };
}

// Keep backward compatibility for existing callers
async function updateProfile(userId, data, updatedBy) {
  const user = await userRepo.findById(userId);
  return updateProfileData(userId, user?.customerId, data, updatedBy);
}

module.exports = {
  loginWithRole,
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
  updateProfileData,
  updateProfile,
  publicUser,
  issueTokens,
};