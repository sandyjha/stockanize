const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '../.env') });
process.env.JWT_ACCESS_SECRET = process.env.JWT_ACCESS_SECRET || 'test-access-secret';
process.env.JWT_REFRESH_SECRET = process.env.JWT_REFRESH_SECRET || 'test-refresh-secret';
process.env.JWT_RESET_SECRET = process.env.JWT_RESET_SECRET || 'test-reset-secret';

const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const crypto = require('node:crypto');
const bcrypt = require('bcryptjs');
const app = require('../src/app');
const prisma = require('../src/config/prisma');
const { signAccessToken, signResetToken } = require('../src/utils/jwt');

function hashOtp(otp) {
  return crypto.createHash('sha256').update(String(otp).trim()).digest('hex');
}

async function postJson(baseUrl, path, body, token) {
  const res = await fetch(`${baseUrl}${path}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify(body),
  });
  const json = await res.json();
  return { status: res.status, json };
}

test('Password format validation and previous-password reuse prevention (Forgot Password + Change Password)', async () => {
  const suffix = `pwdtest-${Date.now()}`;
  let warehouseId = null;
  let customerId = null;
  let customerUserId = null;
  let adminUserId = null;
  let server = null;

  try {
    const [custRole, whRole] = await Promise.all([
      prisma.role.findUnique({ where: { name: 'CUSTOMER' } }),
      prisma.role.findUnique({ where: { name: 'WAREHOUSE_ADMIN' } }),
    ]);
    assert.ok(custRole && whRole, 'CUSTOMER and WAREHOUSE_ADMIN roles must exist');

    const warehouse = await prisma.warehouse.create({
      data: {
        name: `Pwd Test WH ${suffix}`,
        contactPersonName: 'Pwd Admin',
        email: `wh-${suffix}@stockanize.test`,
        mobile: '9999998881',
        address: 'Test Addr',
        freeTrialEnabled: true,
        trialStartDate: new Date(),
        trialEndDate: new Date(Date.now() + 30 * 86400000),
      },
    });
    warehouseId = warehouse.id;

    const initialPassword = 'OldPassword1';
    const initialHash = await bcrypt.hash(initialPassword, 10);

    const adminUser = await prisma.user.create({
      data: {
        email: `wh-${suffix}@stockanize.test`,
        passwordHash: initialHash,
        fullName: 'Pwd Admin',
        roleId: whRole.id,
        warehouseId,
      },
    });
    adminUserId = adminUser.id;

    const customer = await prisma.customer.create({
      data: {
        warehouseId,
        businessName: `Pwd Cust ${suffix}`,
        contactPerson: 'Pwd Cust',
        businessEmail: `cust-${suffix}@stockanize.test`,
        businessPhone: '9999998882',
        address: 'Cust Addr',
        perCartonPerDayRate: 25,
      },
    });
    customerId = customer.id;

    const otpCode = '654321';
    const customerUser = await prisma.user.create({
      data: {
        email: `cust-${suffix}@stockanize.test`,
        passwordHash: initialHash,
        fullName: 'Pwd Cust',
        roleId: custRole.id,
        warehouseId,
        customerId,
        passwordResetToken: hashOtp(otpCode),
        passwordResetExpiresAt: new Date(Date.now() + 10 * 60 * 1000),
      },
    });
    customerUserId = customerUser.id;

    server = http.createServer(app);
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
    const { port } = server.address();
    const baseUrl = `http://127.0.0.1:${port}/api`;

    const custToken = signAccessToken({
      sub: customerUserId,
      email: customerUser.email,
      role: 'CUSTOMER',
      warehouseId,
      customerId,
    });

    // 1. Weak passwords must be rejected identically on BOTH /reset-password and /change-password
    const weakCases = ['Ab12345', 'lowercase1', 'UPPERCASE1', 'NoDigitsHere'];
    for (const badPwd of weakCases) {
      const resetRes = await postJson(baseUrl, '/auth/reset-password', {
        email: customerUser.email,
        otp: otpCode,
        newPassword: badPwd,
      });
      assert.equal(resetRes.status, 422, `Expected reset-password to reject weak "${badPwd}"`);

      const changeRes = await postJson(
        baseUrl,
        '/auth/change-password',
        { currentPassword: initialPassword, newPassword: badPwd },
        custToken
      );
      assert.equal(changeRes.status, 422, `Expected change-password to reject weak "${badPwd}"`);
    }

    // 2. Change Password: reject reusing current/previous password
    const sameChangeRes = await postJson(
      baseUrl,
      '/auth/change-password',
      { currentPassword: initialPassword, newPassword: initialPassword },
      custToken
    );
    assert.equal(sameChangeRes.status, 400);
    assert.match(sameChangeRes.json?.error?.message || '', /cannot be the same as your previous password/i);

    // 3. Forgot Password (Mobile Customer OTP): reject reusing previous password, keep OTP usable for retry
    const sameResetOtpRes = await postJson(baseUrl, '/auth/reset-password', {
      email: customerUser.email,
      otp: otpCode,
      newPassword: initialPassword,
    });
    assert.equal(sameResetOtpRes.status, 400);
    assert.match(sameResetOtpRes.json?.error?.message || '', /cannot reuse your previous password/i);

    // 4. Retry OTP Forgot Password with a long valid new password (verifies no upper length limit & OTP preserved)
    const newLongPassword = 'BrandNewStrongPassword2026WithNoMaxLimit99';
    const validResetOtpRes = await postJson(baseUrl, '/auth/reset-password', {
      email: customerUser.email,
      otp: otpCode,
      newPassword: newLongPassword,
    });
    assert.equal(validResetOtpRes.status, 200);

    // 5. Change Password now blocks reusing newLongPassword, succeeds with another different strong password
    const reuseAfterResetRes = await postJson(
      baseUrl,
      '/auth/change-password',
      { currentPassword: newLongPassword, newPassword: newLongPassword },
      custToken
    );
    assert.equal(reuseAfterResetRes.status, 400);
    assert.match(reuseAfterResetRes.json?.error?.message || '', /previous password/i);

    const validChangeRes = await postJson(
      baseUrl,
      '/auth/change-password',
      { currentPassword: newLongPassword, newPassword: 'AnotherStrongPassword2' },
      custToken
    );
    assert.equal(validChangeRes.status, 200);

    // 6. Forgot Password (Token link flow): reject reusing previous password, allow retry
    const resetToken = signResetToken({ sub: adminUserId, purpose: 'reset', role: 'WAREHOUSE_ADMIN' });
    await prisma.user.update({
      where: { id: adminUserId },
      data: {
        passwordResetToken: resetToken,
        passwordResetExpiresAt: new Date(Date.now() + 3600 * 1000),
      },
    });

    const sameResetTokenRes = await postJson(baseUrl, '/auth/reset-password', {
      token: resetToken,
      newPassword: initialPassword,
    });
    assert.equal(sameResetTokenRes.status, 400);
    assert.match(sameResetTokenRes.json?.error?.message || '', /cannot reuse your previous password/i);

    const validResetTokenRes = await postJson(baseUrl, '/auth/reset-password', {
      token: resetToken,
      newPassword: 'AdminNewPassword2026',
    });
    assert.equal(validResetTokenRes.status, 200);
  } finally {
    if (server) {
      await new Promise((resolve) => server.close(resolve));
    }
    if (customerUserId) {
      await prisma.refreshToken.deleteMany({ where: { userId: customerUserId } }).catch(() => {});
      await prisma.user.deleteMany({ where: { id: customerUserId } }).catch(() => {});
    }
    if (customerId) {
      await prisma.customer.deleteMany({ where: { id: customerId } }).catch(() => {});
    }
    if (adminUserId) {
      await prisma.refreshToken.deleteMany({ where: { userId: adminUserId } }).catch(() => {});
      await prisma.user.deleteMany({ where: { id: adminUserId } }).catch(() => {});
    }
    if (warehouseId) {
      await prisma.warehouse.deleteMany({ where: { id: warehouseId } }).catch(() => {});
    }
    await prisma.$disconnect();
  }
});
