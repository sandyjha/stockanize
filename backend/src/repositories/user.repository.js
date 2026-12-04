const prisma = require('../config/prisma');

// -------- Users --------
const userRepo = {
  findByEmail: (email) =>
    prisma.user.findFirst({
      where: { email: email.toLowerCase(), isDeleted: false },
      include: { role: true },
    }),
  findById: (id) =>
    prisma.user.findFirst({
      where: { id, isDeleted: false },
      include: { role: true },
    }),
  updateLastLogin: (id) =>
    prisma.user.update({ where: { id }, data: { lastLoginAt: new Date() } }),
  updatePassword: (id, passwordHash, mustChangePassword = false) =>
    prisma.user.update({
      where: { id },
      data: { passwordHash, mustChangePassword, passwordResetToken: null, passwordResetExpiresAt: null },
    }),
  setResetToken: (id, token, expiresAt) =>
    prisma.user.update({
      where: { id },
      data: { passwordResetToken: token, passwordResetExpiresAt: expiresAt },
    }),
  updateProfile: (id, data, updatedBy) =>
    prisma.user.update({ where: { id }, data: { ...data, updatedBy } }),
  softDelete: (id, deletedBy) =>
    prisma.user.update({
      where: { id },
      data: { isDeleted: true, deletedAt: new Date(), status: 'DISABLED', updatedBy: deletedBy },
    }),
};

// -------- Roles --------
const roleRepo = {
  findByName: (name) => prisma.role.findUnique({ where: { name } }),
  ensure: async (name, description) => {
    return prisma.role.upsert({
      where: { name },
      update: {},
      create: { name, description },
    });
  },
};

// -------- Refresh tokens --------
const refreshTokenRepo = {
  create: (data) => prisma.refreshToken.create({ data }),
  findValid: (token) =>
    prisma.refreshToken.findFirst({
      where: { token, revoked: false, expiresAt: { gt: new Date() } },
    }),
  revoke: (token) =>
    prisma.refreshToken.updateMany({ where: { token }, data: { revoked: true } }),
  revokeAllForUser: (userId) =>
    prisma.refreshToken.updateMany({ where: { userId, revoked: false }, data: { revoked: true } }),
};

module.exports = { userRepo, roleRepo, refreshTokenRepo };
