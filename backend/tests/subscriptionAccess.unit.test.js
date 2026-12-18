const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const bcrypt = require('bcryptjs');

const {
  addMonthsUtc,
  evaluateWarehouseAccess,
} = require('../src/utils/subscriptionAccess');
const prisma = require('../src/config/prisma');
const { signAccessToken } = require('../src/utils/jwt');
const { requireAuth } = require('../src/middlewares/auth');
const authService = require('../src/services/auth.service');
const { userRepo } = require('../src/repositories/user.repository');
const otpService = require('../src/services/otp.service');

describe('SaaS 3-Month Trial & Membership Access Control', () => {
  it('1. Blocks warehouse with no trial and no subscription dates with "Plan is expired"', async () => {
    const noPlanWarehouse = {
      id: 'wh-jha',
      name: 'Jha Warehouse',
      status: 'ACTIVE',
      isDeleted: false,
      freeTrialEnabled: false,
      trialStartDate: null,
      trialEndDate: null,
      membershipStartDate: null,
      membershipEndDate: null,
    };

    const access = evaluateWarehouseAccess(noPlanWarehouse, new Date('2026-12-12T10:00:00Z'));
    assert.equal(access.allowed, false);
    assert.equal(access.code, 'PLAN_EXPIRED');
    assert.equal(access.reason, 'Plan is expired');

    // Missing start date or missing end date also counts as no active plan
    const missingStart = evaluateWarehouseAccess(
      { ...noPlanWarehouse, membershipEndDate: new Date('2027-01-01T00:00:00Z') },
      new Date('2026-12-12T10:00:00Z')
    );
    assert.equal(missingStart.allowed, false);
    assert.equal(missingStart.reason, 'Plan is expired');

    const missingEnd = evaluateWarehouseAccess(
      { ...noPlanWarehouse, membershipStartDate: new Date('2026-12-01T00:00:00Z') },
      new Date('2026-12-12T10:00:00Z')
    );
    assert.equal(missingEnd.allowed, false);
    assert.equal(missingEnd.reason, 'Plan is expired');

    // Login attempt for Jha warehouse admin must fail with "Plan is expired"
    const passwordHash = await bcrypt.hash('Secret@123', 4);
    const origFindByEmail = userRepo.findByEmail;
    const origWhFindUnique = prisma.warehouse.findUnique;
    userRepo.findByEmail = async () => ({
      id: 'u-jha',
      email: 'jha@test.com',
      fullName: 'Jha Admin',
      passwordHash,
      status: 'ACTIVE',
      isDeleted: false,
      warehouseId: noPlanWarehouse.id,
      customerId: null,
      role: { name: 'WAREHOUSE_ADMIN' },
    });
    prisma.warehouse.findUnique = async () => noPlanWarehouse;
    try {
      await assert.rejects(
        () => authService.loginWithRole('jha@test.com', 'Secret@123', 'WAREHOUSE_ADMIN'),
        (err) => err.status === 403 && err.code === 'PLAN_EXPIRED' && err.message === 'Plan is expired'
      );
    } finally {
      userRepo.findByEmail = origFindByEmail;
      prisma.warehouse.findUnique = origWhFindUnique;
    }
  });

  it('2. Grants 3-month trial and allows portal access when > 15 days remain without alert', () => {
    const start = new Date('2026-12-01T00:00:00Z');
    const threeMonthEnd = addMonthsUtc(start, 3);
    assert.equal(threeMonthEnd.toISOString().slice(0, 10), '2027-03-01');

    const warehouse = {
      id: 'wh-1',
      status: 'ACTIVE',
      isDeleted: false,
      freeTrialEnabled: true,
      trialStartDate: start,
      trialEndDate: threeMonthEnd,
      membershipStartDate: null,
      membershipEndDate: null,
    };

    const access = evaluateWarehouseAccess(warehouse, new Date('2027-01-15T10:00:00Z'));
    assert.equal(access.allowed, true);
    assert.equal(access.state, 'TRIAL_ACTIVE');
    assert.equal(access.planType, 'TRIAL');
    assert.equal(access.showExpiryAlert, false);
    assert.ok(access.daysRemaining > 15);
  });

  it('3. Shows 15-day pre-expiry alert for trial from 15 days down to 0 days (not at 16 days)', () => {
    const warehouse = {
      id: 'wh-1',
      status: 'ACTIVE',
      isDeleted: false,
      freeTrialEnabled: true,
      trialStartDate: new Date('2026-09-12T00:00:00Z'),
      trialEndDate: new Date('2026-12-12T00:00:00Z'),
      membershipStartDate: null,
      membershipEndDate: null,
    };

    const day16 = evaluateWarehouseAccess(warehouse, new Date('2026-11-26T12:00:00Z'));
    assert.equal(day16.allowed, true);
    assert.equal(day16.daysRemaining, 16);
    assert.equal(day16.showExpiryAlert, false);

    const day15 = evaluateWarehouseAccess(warehouse, new Date('2026-11-27T12:00:00Z'));
    assert.equal(day15.allowed, true);
    assert.equal(day15.daysRemaining, 15);
    assert.equal(day15.showExpiryAlert, true);
    assert.equal(day15.state, 'TRIAL_EXPIRING_SOON');
    assert.match(day15.alertMessage, /15 days/);

    const day1 = evaluateWarehouseAccess(warehouse, new Date('2026-12-11T12:00:00Z'));
    assert.equal(day1.allowed, true);
    assert.equal(day1.daysRemaining, 1);
    assert.equal(day1.showExpiryAlert, true);
    assert.match(day1.alertMessage, /1 day/);

    const day0 = evaluateWarehouseAccess(warehouse, new Date('2026-12-12T23:00:00Z'));
    assert.equal(day0.allowed, true);
    assert.equal(day0.daysRemaining, 0);
    assert.equal(day0.showExpiryAlert, true);
    assert.match(day0.alertMessage, /expires today/i);
  });

  it('4. Blocks portal access for warehouse admin and customer once 3-month trial expires', async () => {
    const expiredWarehouse = {
      id: 'wh-exp-trial',
      name: 'Trial Expired WH',
      status: 'ACTIVE',
      isDeleted: false,
      freeTrialEnabled: true,
      trialStartDate: new Date('2026-06-01T00:00:00Z'),
      trialEndDate: new Date('2026-09-01T00:00:00Z'),
      membershipStartDate: null,
      membershipEndDate: null,
    };

    const access = evaluateWarehouseAccess(expiredWarehouse, new Date('2026-09-02T00:00:00Z'));
    assert.equal(access.allowed, false);
    assert.equal(access.code, 'TRIAL_EXPIRED');
    assert.equal(access.reason, 'Plan is expired');

    const passwordHash = await bcrypt.hash('Secret@123', 4);
    const users = {
      'wh@test.com': {
        id: 'u-wh',
        email: 'wh@test.com',
        fullName: 'WH Admin',
        passwordHash,
        status: 'ACTIVE',
        isDeleted: false,
        warehouseId: expiredWarehouse.id,
        customerId: null,
        role: { name: 'WAREHOUSE_ADMIN' },
        warehouse: expiredWarehouse,
      },
      'cust@test.com': {
        id: 'u-cust',
        email: 'cust@test.com',
        fullName: 'Customer User',
        passwordHash,
        status: 'ACTIVE',
        isDeleted: false,
        warehouseId: expiredWarehouse.id,
        customerId: 'cust-1',
        role: { name: 'CUSTOMER' },
        warehouse: expiredWarehouse,
      },
      'super@test.com': {
        id: 'u-super',
        email: 'super@test.com',
        fullName: 'Super Admin',
        passwordHash,
        status: 'ACTIVE',
        isDeleted: false,
        warehouseId: null,
        customerId: null,
        role: { name: 'SUPER_ADMIN' },
        warehouse: null,
      },
    };

    const origFindByEmail = userRepo.findByEmail;
    const origWhFindUnique = prisma.warehouse.findUnique;
    const origUserFindUnique = prisma.user.findUnique;

    userRepo.findByEmail = async (email) => users[email.toLowerCase()] || null;
    prisma.warehouse.findUnique = async ({ where }) =>
      where.id === expiredWarehouse.id ? expiredWarehouse : null;
    prisma.user.findUnique = async ({ where }) =>
      Object.values(users).find((u) => u.id === where.id) || null;

    try {
      await assert.rejects(
        () => authService.loginWithRole('wh@test.com', 'Secret@123', 'WAREHOUSE_ADMIN'),
        (err) => err.status === 403 && err.code === 'TRIAL_EXPIRED'
      );

      await assert.rejects(
        () => authService.loginWithRole('cust@test.com', 'Secret@123', 'CUSTOMER'),
        (err) => err.status === 403 && err.code === 'TRIAL_EXPIRED'
      );

      for (const userId of ['u-wh', 'u-cust']) {
        const token = signAccessToken({ sub: userId });
        const req = { headers: { authorization: `Bearer ${token}` } };
        let capturedErr = null;
        await requireAuth(req, {}, (err) => {
          capturedErr = err || null;
        });
        assert.ok(capturedErr, `Expected requireAuth to block ${userId}`);
        assert.equal(capturedErr.status, 403);
        assert.equal(capturedErr.code, 'TRIAL_EXPIRED');
      }

      const superToken = signAccessToken({ sub: 'u-super' });
      const superReq = { headers: { authorization: `Bearer ${superToken}` } };
      let superErr = null;
      await requireAuth(superReq, {}, (err) => {
        superErr = err || null;
      });
      assert.equal(superErr, null);
      assert.equal(superReq.user.role, 'SUPER_ADMIN');
    } finally {
      userRepo.findByEmail = origFindByEmail;
      prisma.warehouse.findUnique = origWhFindUnique;
      prisma.user.findUnique = origUserFindUnique;
    }
  });

  it('5. Handles both trial and subscription dates together accurately against current date', () => {
    // Case A: Trial active now, future membership starts after trial
    const trialNowFutureMem = {
      id: 'wh-combo-1',
      status: 'ACTIVE',
      isDeleted: false,
      freeTrialEnabled: true,
      trialStartDate: new Date('2026-12-01T00:00:00Z'),
      trialEndDate: new Date('2027-03-01T00:00:00Z'),
      membershipStartDate: new Date('2027-03-02T00:00:00Z'),
      membershipEndDate: new Date('2028-03-01T00:00:00Z'),
    };
    const resA = evaluateWarehouseAccess(trialNowFutureMem, new Date('2026-12-12T10:00:00Z'));
    assert.equal(resA.allowed, true);
    assert.equal(resA.planType, 'TRIAL');

    // Once current date enters membership window, seamlessly switches to MEMBERSHIP
    const resB = evaluateWarehouseAccess(trialNowFutureMem, new Date('2027-03-10T10:00:00Z'));
    assert.equal(resB.allowed, true);
    assert.equal(resB.planType, 'MEMBERSHIP');

    // Case B: Old trial expired, active membership covers current date -> allowed under MEMBERSHIP
    const expTrialActiveMem = {
      id: 'wh-combo-2',
      status: 'ACTIVE',
      isDeleted: false,
      freeTrialEnabled: true,
      trialStartDate: new Date('2026-01-01T00:00:00Z'),
      trialEndDate: new Date('2026-04-01T00:00:00Z'),
      membershipStartDate: new Date('2026-04-01T00:00:00Z'),
      membershipEndDate: new Date('2027-04-01T00:00:00Z'),
    };
    const resC = evaluateWarehouseAccess(expTrialActiveMem, new Date('2026-12-12T10:00:00Z'));
    assert.equal(resC.allowed, true);
    assert.equal(resC.planType, 'MEMBERSHIP');

    // Case C: Active trial covers current date even if an old membership ended earlier
    const activeTrialOldMem = {
      id: 'wh-combo-3',
      status: 'ACTIVE',
      isDeleted: false,
      freeTrialEnabled: true,
      trialStartDate: new Date('2026-12-01T00:00:00Z'),
      trialEndDate: new Date('2027-03-01T00:00:00Z'),
      membershipStartDate: new Date('2026-01-01T00:00:00Z'),
      membershipEndDate: new Date('2026-06-01T00:00:00Z'),
    };
    const resD = evaluateWarehouseAccess(activeTrialOldMem, new Date('2026-12-12T10:00:00Z'));
    assert.equal(resD.allowed, true);
    assert.equal(resD.planType, 'TRIAL');

    // Case D: Both expired -> blocked with "Plan is expired"
    const resE = evaluateWarehouseAccess(expTrialActiveMem, new Date('2027-04-02T10:00:00Z'));
    assert.equal(resE.allowed, false);
    assert.equal(resE.reason, 'Plan is expired');
  });

  it('6. Enforces membership expiry (blocks login & API) and triggers 15-day alert before expiry', async () => {
    const expiringSoonWh = {
      id: 'wh-mem-soon',
      name: 'Expiring Soon WH',
      status: 'ACTIVE',
      isDeleted: false,
      freeTrialEnabled: true,
      trialStartDate: new Date('2026-01-01T00:00:00Z'),
      trialEndDate: new Date('2026-04-01T00:00:00Z'),
      membershipStartDate: new Date('2026-04-01T00:00:00Z'),
      membershipEndDate: new Date(Date.now() + 10 * 24 * 60 * 60 * 1000),
    };

    const soonAccess = evaluateWarehouseAccess(expiringSoonWh);
    assert.equal(soonAccess.allowed, true);
    assert.equal(soonAccess.planType, 'MEMBERSHIP');
    assert.equal(soonAccess.state, 'MEMBERSHIP_EXPIRING_SOON');
    assert.equal(soonAccess.showExpiryAlert, true);
    assert.ok(soonAccess.daysRemaining >= 9 && soonAccess.daysRemaining <= 11);

    const expiredMemberWh = {
      ...expiringSoonWh,
      id: 'wh-mem-exp',
      membershipEndDate: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000),
    };

    const expAccess = evaluateWarehouseAccess(expiredMemberWh);
    assert.equal(expAccess.allowed, false);
    assert.equal(expAccess.code, 'MEMBERSHIP_EXPIRED');
    assert.equal(expAccess.reason, 'Plan is expired');

    const origFindById = userRepo.findById;
    const origWhFindUnique = prisma.warehouse.findUnique;
    const origCreateChallenge = otpService.createChallenge;

    userRepo.findById = async () => ({
      id: 'u-soon',
      email: 'soon@test.com',
      fullName: 'Soon Admin',
      status: 'ACTIVE',
      isDeleted: false,
      warehouseId: expiringSoonWh.id,
      customerId: null,
      role: { name: 'WAREHOUSE_ADMIN' },
    });
    prisma.warehouse.findUnique = async ({ where }) => {
      if (where.id === expiringSoonWh.id) return expiringSoonWh;
      if (where.id === expiredMemberWh.id) return expiredMemberWh;
      return null;
    };

    try {
      const profile = await authService.getProfile('u-soon');
      assert.equal(profile.subscription.allowed, true);
      assert.equal(profile.subscription.showExpiryAlert, true);
      assert.equal(profile.subscription.planType, 'MEMBERSHIP');

      const origFindByEmail = userRepo.findByEmail;
      const passwordHash = await bcrypt.hash('Secret@123', 4);
      userRepo.findByEmail = async () => ({
        id: 'u-mem-exp',
        email: 'exp@test.com',
        fullName: 'Exp Admin',
        passwordHash,
        status: 'ACTIVE',
        isDeleted: false,
        warehouseId: expiredMemberWh.id,
        customerId: null,
        role: { name: 'WAREHOUSE_ADMIN' },
      });
      try {
        await assert.rejects(
          () => authService.loginWithRole('exp@test.com', 'Secret@123', 'WAREHOUSE_ADMIN'),
          (err) => err.status === 403 && err.code === 'MEMBERSHIP_EXPIRED' && err.message === 'Plan is expired'
        );
      } finally {
        userRepo.findByEmail = origFindByEmail;
      }
    } finally {
      userRepo.findById = origFindById;
      prisma.warehouse.findUnique = origWhFindUnique;
      otpService.createChallenge = origCreateChallenge;
    }
  });

  it('7. Enforces mutual exclusion between Free Trial and Membership on create/update', async () => {
    const warehouseService = require('../src/services/warehouse.service');
    const { warehouseRepo } = require('../src/repositories/warehouse.repository');
    const { roleRepo } = require('../src/repositories/user.repository');

    const origFindByEmail = warehouseRepo.findByEmail;
    const origFindById = warehouseRepo.findById;
    const origRoleFindByName = roleRepo.findByName;
    const origTx = prisma.$transaction;

    warehouseRepo.findByEmail = async () => null;
    roleRepo.findByName = async () => ({ id: 'role-wh', name: 'WAREHOUSE_ADMIN' });

    try {
      // Reject creating with BOTH freeTrialEnabled and membership dates
      await assert.rejects(
        () =>
          warehouseService.create({
            name: 'Both WH',
            contactPersonName: 'Boss',
            email: 'both@test.com',
            mobile: '9999999999',
            address: 'Mumbai',
            freeTrialEnabled: true,
            trialStartDate: new Date('2026-12-01T00:00:00Z'),
            trialEndDate: new Date('2027-03-01T00:00:00Z'),
            membershipStartDate: new Date('2026-12-01T00:00:00Z'),
            membershipEndDate: new Date('2027-12-01T00:00:00Z'),
          }),
        (err) => err.status === 400 && /cannot both be active/i.test(err.message)
      );

      // Reject creating with freeTrialEnabled=false and trial dates
      await assert.rejects(
        () =>
          warehouseService.create({
            name: 'Invalid Trial WH',
            contactPersonName: 'Boss',
            email: 'inv@test.com',
            mobile: '9999999999',
            address: 'Mumbai',
            freeTrialEnabled: false,
            trialStartDate: new Date('2026-12-01T00:00:00Z'),
            trialEndDate: new Date('2027-03-01T00:00:00Z'),
          }),
        (err) => err.status === 400 && /free trial is disabled/i.test(err.message)
      );

      // Updating from Trial to Membership clears trial dates automatically
      let savedUpdateData = null;
      warehouseRepo.findById = async () => ({
        id: 'wh-switch',
        email: 'sw@test.com',
        status: 'ACTIVE',
        isDeleted: false,
        freeTrialEnabled: true,
        trialStartDate: new Date('2026-12-01T00:00:00Z'),
        trialEndDate: new Date('2027-03-01T00:00:00Z'),
        membershipStartDate: null,
        membershipEndDate: null,
      });
      prisma.$transaction = async (fn) =>
        fn({
          warehouse: {
            update: async ({ data }) => {
              savedUpdateData = data;
              return { id: 'wh-switch', ...data };
            },
          },
          warehouseProfile: { upsert: async () => ({}) },
        });

      await warehouseService.update('wh-switch', {
        freeTrialEnabled: false,
        membershipStartDate: new Date('2026-12-12T00:00:00Z'),
        membershipEndDate: new Date('2027-12-12T00:00:00Z'),
      });
      assert.equal(savedUpdateData.freeTrialEnabled, false);
      assert.equal(savedUpdateData.trialStartDate, null);
      assert.equal(savedUpdateData.trialEndDate, null);
      assert.ok(savedUpdateData.membershipStartDate);
      assert.ok(savedUpdateData.membershipEndDate);

      // Updating from Membership to Trial auto-sets 3-month dates and clears membership dates
      warehouseRepo.findById = async () => ({
        id: 'wh-switch',
        email: 'sw@test.com',
        status: 'ACTIVE',
        isDeleted: false,
        freeTrialEnabled: false,
        trialStartDate: null,
        trialEndDate: null,
        membershipStartDate: new Date('2026-01-01T00:00:00Z'),
        membershipEndDate: new Date('2026-12-01T00:00:00Z'),
      });
      await warehouseService.update('wh-switch', { freeTrialEnabled: true });
      assert.equal(savedUpdateData.freeTrialEnabled, true);
      assert.equal(savedUpdateData.membershipStartDate, null);
      assert.equal(savedUpdateData.membershipEndDate, null);
      assert.ok(savedUpdateData.trialStartDate);
      assert.ok(savedUpdateData.trialEndDate);
    } finally {
      warehouseRepo.findByEmail = origFindByEmail;
      warehouseRepo.findById = origFindById;
      roleRepo.findByName = origRoleFindByName;
      prisma.$transaction = origTx;
    }
  });
});
