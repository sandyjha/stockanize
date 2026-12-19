const bcrypt = require('bcryptjs');
const crypto = require('crypto');
const prisma = require('../config/prisma');
const config = require('../config');
const ApiError = require('../utils/ApiError');
const { sendEmail, templates } = require('./mailer.service');

const OTP_LENGTH = 6;
const OTP_TTL_SECONDS = 5 * 60;        // 5 minutes
const RESEND_COOLDOWN_SECONDS = 60;    // 60 seconds
const MAX_ATTEMPTS = 3;

function generateOtpCode() {
  // 6-digit numeric OTP, cryptographically random, no leading zero bias
  const n = crypto.randomInt(0, 10 ** OTP_LENGTH);
  return String(n).padStart(OTP_LENGTH, '0');
}

async function resolveOtpIdentity(user) {
  let detailed = null;
  if (user?.id && typeof prisma.user?.findFirst === 'function') {
    try {
      detailed = await prisma.user.findFirst({
        where: { id: user.id, isDeleted: false },
        select: {
          fullName: true,
          role: { select: { name: true } },
          warehouse: { select: { name: true } },
          customer: {
            select: {
              businessName: true,
              contactPerson: true,
              warehouse: { select: { name: true } },
            },
          },
        },
      });
    } catch {
      detailed = null;
    }
  }

  const roleName = detailed?.role?.name || user?.roleName || null;
  const accountType =
    roleName === 'SUPER_ADMIN'
      ? 'Super Admin'
      : roleName === 'CUSTOMER'
      ? 'Customer'
      : 'Warehouse';
  const warehouseName =
    detailed?.customer?.warehouse?.name ||
    detailed?.warehouse?.name ||
    user?.warehouseName ||
    null;
  const customerName = detailed?.customer?.businessName || user?.customerName || null;
  const recipientName =
    (roleName === 'CUSTOMER'
      ? detailed?.customer?.contactPerson || detailed?.customer?.businessName || detailed?.fullName
      : detailed?.fullName) ||
    user?.fullName ||
    warehouseName ||
    'User';

  return { recipientName, accountType, warehouseName, customerName };
}

function otpEmailTemplate({ recipientName, accountType, warehouseName, customerName, code, ttlSeconds }) {
  if (templates && typeof templates.loginOtpTemplate === 'function') {
    return templates.loginOtpTemplate({
      recipientName,
      accountType,
      warehouseName,
      customerName,
      code,
      ttlSeconds,
    });
  }
  const minutes = Math.floor(ttlSeconds / 60);
  const subject = `Your Stockanize login code: ${code}`;
  const html = `<p>Hi ${recipientName || ''}${warehouseName ? ` (${warehouseName})` : ''}, OTP: <b>${code}</b> (expires in ${minutes}m)</p>`;
  const text = `Hi ${recipientName || ''}, your Stockanize OTP is ${code}. Expires in ${minutes} minute(s).`;
  return { subject, html, text };
}

async function createChallenge({ user, ip, userAgent }) {
  // Invalidate any pending OTPs for this user (LOGIN purpose)
  await prisma.emailOtp.updateMany({
    where: { userId: user.id, purpose: 'LOGIN', status: 'PENDING' },
    data: { status: 'INVALIDATED' },
  });

  const code = generateOtpCode();
  const otpHash = await bcrypt.hash(code, config.bcryptSaltRounds);
  const now = new Date();
  const expiresAt = new Date(now.getTime() + OTP_TTL_SECONDS * 1000);
  const resendAvailableAt = new Date(now.getTime() + RESEND_COOLDOWN_SECONDS * 1000);
  const challengeId = crypto.randomUUID();

  await prisma.emailOtp.create({
    data: {
      challengeId,
      userId: user.id,
      purpose: 'LOGIN',
      otpHash,
      maxAttempts: MAX_ATTEMPTS,
      expiresAt,
      resendAvailableAt,
      lastSentAt: now,
      ip: ip || null,
      userAgent: userAgent || null,
    },
  });

  // Send OTP email (mock-safe when SMTP is not configured)
  const identity = await resolveOtpIdentity(user);
  const tpl = otpEmailTemplate({ ...identity, code, ttlSeconds: OTP_TTL_SECONDS });
  await sendEmail({ to: user.email, ...tpl });

  const payload = {
    challengeId,
    expiresAt,
    resendAvailableAt,
    ttlSeconds: OTP_TTL_SECONDS,
    resendCooldownSeconds: RESEND_COOLDOWN_SECONDS,
    maxAttempts: MAX_ATTEMPTS,
    email: user.email,
  };
  // Dev/test convenience: expose the OTP so QA can complete the flow without SMTP.
  // NEVER exposed in production.
  if (config.env !== 'production') payload.otp = code;
  return payload;
}

async function resend({ challengeId, ip, userAgent }) {
  const otp = await prisma.emailOtp.findUnique({ where: { challengeId } });
  if (!otp) throw ApiError.notFound('Login session not found. Please log in again.');
  if (otp.status !== 'PENDING') throw ApiError.badRequest('This login session is no longer active. Please log in again.');
  const now = new Date();
  if (otp.resendAvailableAt > now) {
    const waitSec = Math.ceil((otp.resendAvailableAt - now) / 1000);
    throw ApiError.tooManyRequests(`Please wait ${waitSec}s before requesting a new code.`, { waitSeconds: waitSec });
  }

  const user = await prisma.user.findFirst({ where: { id: otp.userId, isDeleted: false } });
  if (!user || user.status !== 'ACTIVE') throw ApiError.forbidden('Account is disabled.');

  // Invalidate this OTP and create a fresh one
  await prisma.emailOtp.update({
    where: { challengeId },
    data: { status: 'INVALIDATED' },
  });
  return createChallenge({ user: { id: user.id, email: user.email, fullName: user.fullName }, ip, userAgent });
}

async function verify({ challengeId, code }) {
  const otp = await prisma.emailOtp.findUnique({ where: { challengeId } });
  if (!otp) throw ApiError.notFound('Login session not found. Please log in again.');

  if (otp.status === 'VERIFIED' || otp.status === 'CONSUMED') {
    throw ApiError.badRequest('This code has already been used. Please log in again.');
  }
  if (otp.status === 'INVALIDATED') {
    throw ApiError.badRequest('This code is no longer valid. Please request a new one.');
  }
  const now = new Date();
  if (otp.expiresAt <= now || otp.status === 'EXPIRED') {
    await prisma.emailOtp.update({ where: { challengeId }, data: { status: 'EXPIRED' } });
    throw ApiError.badRequest('This code has expired. Please request a new one.');
  }
  if (otp.attempts >= otp.maxAttempts) {
    await prisma.emailOtp.update({ where: { challengeId }, data: { status: 'INVALIDATED' } });
    throw ApiError.tooManyRequests('Too many incorrect attempts. Please request a new code.');
  }

  const ok = await bcrypt.compare(String(code), otp.otpHash);
  if (!ok) {
    const attemptsUsed = otp.attempts + 1;
    const attemptsLeft = Math.max(0, otp.maxAttempts - attemptsUsed);
    const shouldInvalidate = attemptsLeft === 0;
    await prisma.emailOtp.update({
      where: { challengeId },
      data: {
        attempts: attemptsUsed,
        status: shouldInvalidate ? 'INVALIDATED' : 'PENDING',
      },
    });
    if (shouldInvalidate) throw ApiError.tooManyRequests('Too many incorrect attempts. Please request a new code.');
    throw ApiError.unauthorized(`Invalid code. ${attemptsLeft} attempt(s) left.`, { attemptsLeft });
  }

  // Mark verified & fetch user
  await prisma.emailOtp.update({
    where: { challengeId },
    data: { status: 'VERIFIED', verifiedAt: now },
  });
  const user = await prisma.user.findFirst({
    where: { id: otp.userId, isDeleted: false },
    include: { role: true },
  });
  if (!user || user.status !== 'ACTIVE') throw ApiError.forbidden('Account is disabled.');

  // Mark consumed only right before token issuance
  await prisma.emailOtp.update({ where: { challengeId }, data: { status: 'CONSUMED' } });
  return user;
}

module.exports = { createChallenge, resend, verify, OTP_TTL_SECONDS, RESEND_COOLDOWN_SECONDS, MAX_ATTEMPTS };
