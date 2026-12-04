const bcrypt = require('bcryptjs');
const crypto = require('crypto');
const prisma = require('../config/prisma');
const config = require('../config');
const ApiError = require('../utils/ApiError');
const { sendEmail } = require('./mailer.service');

const OTP_LENGTH = 6;
const OTP_TTL_SECONDS = 5 * 60;        // 5 minutes
const RESEND_COOLDOWN_SECONDS = 60;    // 60 seconds
const MAX_ATTEMPTS = 3;

function generateOtpCode() {
  // 6-digit numeric OTP, cryptographically random, no leading zero bias
  const n = crypto.randomInt(0, 10 ** OTP_LENGTH);
  return String(n).padStart(OTP_LENGTH, '0');
}

function otpEmailTemplate({ fullName, code, ttlSeconds }) {
  const minutes = Math.floor(ttlSeconds / 60);
  const subject = `Your Stockanize login code: ${code}`;
  const html = `
    <div style="font-family:Arial,sans-serif;max-width:520px;margin:0 auto;color:#0f172a">
      <p>Hi ${fullName || ''},</p>
      <p>Your one-time login code is:</p>
      <div style="font-size:28px;font-weight:700;letter-spacing:6px;padding:14px 20px;background:#f1f5f9;border-radius:8px;display:inline-block;font-family:'Courier New',monospace">${code}</div>
      <p>This code expires in <strong>${minutes} minute(s)</strong>. Do not share it with anyone.</p>
      <p>If you did not attempt to log in, you can safely ignore this email.</p>
      <hr/><small>Stockanize WMS · automated message.</small>
    </div>`;
  const text = `Your Stockanize one-time login code is ${code}. It expires in ${minutes} minute(s). Do not share it.`;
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
  const tpl = otpEmailTemplate({ fullName: user.fullName, code, ttlSeconds: OTP_TTL_SECONDS });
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
