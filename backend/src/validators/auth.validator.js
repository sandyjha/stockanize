const { z } = require('zod');

const email = z.string().email('Invalid email');
const password = z.string().min(8, 'Password must be at least 8 characters');
const strongPassword = z
  .string()
  .min(8, 'Password must be at least 8 characters')
  .regex(/[a-z]/, 'Must contain a lowercase letter')
  .regex(/[A-Z]/, 'Must contain an uppercase letter')
  .regex(/[0-9]/, 'Must contain a digit');

const loginSchema = z.object({
  email,
  password: z.string().min(1, 'Password required'),
});

const forgotPasswordSchema = z.object({
  email,
  portalRole: z.enum(['SUPER_ADMIN', 'WAREHOUSE_ADMIN', 'CUSTOMER']).optional(),
});

const resetPasswordSchema = z.object({
  token: z.string().min(1),
  newPassword: strongPassword,
});

const changePasswordSchema = z.object({
  currentPassword: z.string().min(1),
  newPassword: strongPassword,
});

const refreshTokenSchema = z.object({
  refreshToken: z.string().min(1),
});

const verifyOtpSchema = z.object({
  challengeId: z.string().min(1),
  otp: z.string().regex(/^\d{6}$/, 'OTP must be a 6-digit code'),
});

const resendOtpSchema = z.object({
  challengeId: z.string().min(1),
});

module.exports = {
  loginSchema,
  forgotPasswordSchema,
  resetPasswordSchema,
  changePasswordSchema,
  refreshTokenSchema,
  verifyOtpSchema,
  resendOtpSchema,
  password,
  strongPassword,
};
