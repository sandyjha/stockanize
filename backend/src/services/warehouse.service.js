const bcrypt = require('bcryptjs');
const config = require('../config');
const prisma = require('../config/prisma');
const ApiError = require('../utils/ApiError');
const { warehouseRepo } = require('../repositories/warehouse.repository');
const { roleRepo, userRepo } = require('../repositories/user.repository');
const { generateTempPassword } = require('../utils/generators');
const { sendEmail, templates } = require('./mailer.service');
const whatsappSvc = require('./whatsapp.service');
const { evaluateWarehouseAccess, addMonthsUtc, DEFAULT_TRIAL_MONTHS } = require('../utils/subscriptionAccess');

function toPublic(w) {
  if (!w) return null;
  return {
    id: w.id,
    name: w.name,
    logoUrl: w.logoUrl,
    contactPersonName: w.contactPersonName,
    email: w.email,
    mobile: w.mobile,
    alternateContactNumber: w.alternateContactNumber,
    address: w.address,
    freeTrialEnabled: w.freeTrialEnabled,
    trialStartDate: w.trialStartDate,
    trialEndDate: w.trialEndDate,
    membershipStartDate: w.membershipStartDate,
    membershipEndDate: w.membershipEndDate,
    subscription: evaluateWarehouseAccess(w),
    status: w.status,
    profile: w.profile || null,
    customerCount: w._count ? w._count.customers : w.customerCount,
    activeCustomerCount: w.activeCustomerCount,
    disabledCustomerCount: w.disabledCustomerCount,
    customers: w.customers,
    customerInvoices: w.customerInvoices,
    admins: w.admins
      ? w.admins.map((a) => ({ id: a.id, email: a.email, fullName: a.fullName, status: a.status }))
      : undefined,
    createdAt: w.createdAt,
    updatedAt: w.updatedAt,
  };
}
function resolveWarehouseIdForUser(user) {
  const whId = user?.warehouseId || user?.warehouse_id;
  if (!whId) {
    throw ApiError.forbidden('No warehouse assigned to this account');
  }
  return whId;
}

async function getMyWarehouse(user) {
  const whId = resolveWarehouseIdForUser(user);
  const w = await warehouseRepo.findById(whId);
  if (!w || w.isDeleted) throw ApiError.notFound('Warehouse not found');
  return toPublic(w);
}

async function updateMyWarehouse(user, data) {
  const whId = resolveWarehouseIdForUser(user);
  const existing = await warehouseRepo.findById(whId);
  if (!existing || existing.isDeleted) throw ApiError.notFound('Warehouse not found');

  const {
    gstNumber,
    panNumber,
    companyName,
    billingAddress,
    city,
    state,
    country,
    pincode,
    logoUrl,
    logo_url,
    address,
    name,
  } = data;

  const resolvedLogo = logoUrl !== undefined ? logoUrl : logo_url;
  const resolvedAddress = address !== undefined ? address : billingAddress;

  await prisma.$transaction(async (tx) => {
    const whUpdate = {
      updatedBy: user.id || null,
    };
    if (name !== undefined) whUpdate.name = name;
    if (resolvedLogo !== undefined) whUpdate.logoUrl = resolvedLogo || null;
    if (resolvedAddress !== undefined) whUpdate.address = resolvedAddress;

    await tx.warehouse.update({
      where: { id: whId },
      data: whUpdate,
    });

    const anyProfile =
      gstNumber !== undefined ||
      panNumber !== undefined ||
      companyName !== undefined ||
      resolvedAddress !== undefined ||
      city !== undefined ||
      state !== undefined ||
      country !== undefined ||
      pincode !== undefined;

    if (anyProfile) {
      await tx.warehouseProfile.upsert({
        where: { warehouseId: whId },
        update: {
          gstNumber: gstNumber !== undefined ? (gstNumber || null) : undefined,
          panNumber: panNumber !== undefined ? (panNumber || null) : undefined,
          companyName: companyName !== undefined ? (companyName || null) : undefined,
          billingAddress: resolvedAddress !== undefined ? (resolvedAddress || null) : undefined,
          city: city !== undefined ? (city || null) : undefined,
          state: state !== undefined ? (state || null) : undefined,
          country: country !== undefined ? (country || null) : undefined,
          pincode: pincode !== undefined ? (pincode || null) : undefined,
        },
        create: {
          warehouseId: whId,
          gstNumber: gstNumber || null,
          panNumber: panNumber || null,
          companyName: companyName || null,
          billingAddress: resolvedAddress || null,
          city: city || null,
          state: state || null,
          country: country || null,
          pincode: pincode || null,
        },
      });
    }
  });

  const fresh = await warehouseRepo.findById(whId);
  return toPublic(fresh);
}
async function create(data, actor) {
  const existing = await warehouseRepo.findByEmail(data.email);
  if (existing) throw ApiError.conflict('A warehouse with this email already exists');

  const emailNorm = data.email.toLowerCase();
  const tempPassword = generateTempPassword(10);
  const passwordHash = await bcrypt.hash(tempPassword, config.bcryptSaltRounds);
  const role = await roleRepo.findByName('WAREHOUSE_ADMIN');
  if (!role) throw ApiError.internal('WAREHOUSE_ADMIN role missing (seed not run)');

  const trialEnabled = !!data.freeTrialEnabled;

  if (trialEnabled && (data.membershipStartDate || data.membershipEndDate)) {
    throw ApiError.badRequest('Free trial and membership subscription cannot both be active at the same time');
  }
  if (!trialEnabled && (data.trialStartDate || data.trialEndDate)) {
    throw ApiError.badRequest('Cannot set trial dates when free trial is disabled');
  }

  const trialStart = trialEnabled ? (data.trialStartDate || new Date()) : null;
  const trialEnd = trialEnabled
    ? (data.trialEndDate || addMonthsUtc(trialStart, DEFAULT_TRIAL_MONTHS))
    : null;
  const membershipStart = trialEnabled ? null : (data.membershipStartDate || null);
  const membershipEnd = trialEnabled ? null : (data.membershipEndDate || null);

  if (trialStart && trialEnd && new Date(trialEnd) < new Date(trialStart)) {
    throw ApiError.badRequest('Trial end date cannot be before trial start date');
  }
  if ((membershipStart && !membershipEnd) || (!membershipStart && membershipEnd)) {
    throw ApiError.badRequest('Both membership start date and end date are required');
  }
  if (membershipStart && membershipEnd && new Date(membershipEnd) < new Date(membershipStart)) {
    throw ApiError.badRequest('Membership end date cannot be before membership start date');
  }

  const result = await prisma.$transaction(async (tx) => {
    const warehouse = await tx.warehouse.create({
      data: {
        name: data.name,
        logoUrl: data.logoUrl || null,
        contactPersonName: data.contactPersonName,
        email: emailNorm,
        mobile: data.mobile,
        alternateContactNumber: data.alternateContactNumber || null,
        address: data.address,
        freeTrialEnabled: trialEnabled,
        trialStartDate: trialStart,
        trialEndDate: trialEnd,
        membershipStartDate: membershipStart,
        membershipEndDate: membershipEnd,
        createdBy: actor ? actor.id : null,
        updatedBy: actor ? actor.id : null,
        profile: {
          create: {
            gstNumber: data.gstNumber || null,
            panNumber: data.panNumber || null,
            companyName: data.companyName || null,
            billingAddress: data.address,
            city: data.city || null,
            state: data.state || null,
            country: data.country || null,
            pincode: data.pincode || null,
          },
        },
      },
      include: { profile: true },
    });

    const user = await tx.user.create({
      data: {
        email: emailNorm,
        passwordHash,
        fullName: data.contactPersonName,
        mobile: data.mobile,
        roleId: role.id,
        warehouseId: warehouse.id,
        mustChangePassword: true,
        createdBy: actor ? actor.id : null,
        updatedBy: actor ? actor.id : null,
      },
    });

    return { warehouse, user };
  });

  // Send welcome email (mocked-safe if SMTP not configured)
  const loginUrl = config.urls.warehouseLogin;
  const emailTpl = templates.welcomeWarehouseTemplate({
    warehouseName: data.name,
    contactPerson: data.contactPersonName,
    loginUrl,
    email: emailNorm,
    tempPassword,
  });
  await sendEmail({ to: emailNorm, ...emailTpl });

  // Build WhatsApp share link (Super Admin will click it in UI to send from own phone)
  const waMessage = whatsappSvc.warehouseWelcomeMessage({
    warehouseName: data.name,
    loginUrl,
    email: emailNorm,
    tempPassword,
  });
  const whatsappShareUrl = await whatsappSvc.buildAndLogShare({
    toPhone: data.mobile,
    message: waMessage,
    createdBy: actor ? actor.id : null,
  });

  return {
    warehouse: toPublic(result.warehouse),
    credentials: { email: emailNorm, tempPassword, loginUrl },
    whatsappShareUrl,
  };
}

async function update(id, data, actor) {
  const existing = await warehouseRepo.findById(id);
  if (!existing) throw ApiError.notFound('Warehouse not found');

  if (data.email && data.email.toLowerCase() !== existing.email) {
    const dup = await warehouseRepo.findByEmail(data.email);
    if (dup) throw ApiError.conflict('Another warehouse already uses this email');
  }

  const {
    gstNumber, panNumber, companyName, city, state, country, pincode,
    ...core
  } = data;

  const effectiveTrialEnabled = data.freeTrialEnabled !== undefined ? !!data.freeTrialEnabled : existing.freeTrialEnabled;

  if (effectiveTrialEnabled) {
    if (data.membershipStartDate || data.membershipEndDate) {
      throw ApiError.badRequest('Free trial and membership subscription cannot both be active at the same time');
    }
    const trialStart =
      data.trialStartDate !== undefined
        ? (data.trialStartDate || new Date())
        : (existing.trialStartDate || new Date());
    const trialEnd =
      data.trialEndDate !== undefined
        ? (data.trialEndDate || addMonthsUtc(trialStart, DEFAULT_TRIAL_MONTHS))
        : (!existing.freeTrialEnabled
          ? addMonthsUtc(trialStart, DEFAULT_TRIAL_MONTHS)
          : (existing.trialEndDate || addMonthsUtc(trialStart, DEFAULT_TRIAL_MONTHS)));

    if (new Date(trialEnd) < new Date(trialStart)) {
      throw ApiError.badRequest('Trial end date cannot be before trial start date');
    }
    core.freeTrialEnabled = true;
    core.trialStartDate = trialStart;
    core.trialEndDate = trialEnd;
    core.membershipStartDate = null;
    core.membershipEndDate = null;
  } else {
    if (data.trialStartDate || data.trialEndDate) {
      throw ApiError.badRequest('Cannot set trial dates when free trial is disabled');
    }
    const effectiveMemStart = data.membershipStartDate !== undefined ? data.membershipStartDate : existing.membershipStartDate;
    const effectiveMemEnd = data.membershipEndDate !== undefined ? data.membershipEndDate : existing.membershipEndDate;
    if ((effectiveMemStart && !effectiveMemEnd) || (!effectiveMemStart && effectiveMemEnd)) {
      throw ApiError.badRequest('Both membership start date and end date are required');
    }
    if (effectiveMemStart && effectiveMemEnd && new Date(effectiveMemEnd) < new Date(effectiveMemStart)) {
      throw ApiError.badRequest('Membership end date cannot be before membership start date');
    }
    core.freeTrialEnabled = false;
    core.trialStartDate = null;
    core.trialEndDate = null;
  }

  const updated = await prisma.$transaction(async (tx) => {
    const w = await tx.warehouse.update({
      where: { id },
      data: {
        ...core,
        email: core.email ? core.email.toLowerCase() : undefined,
        updatedBy: actor ? actor.id : null,
      },
      include: { profile: true },
    });
    const anyProfile =
      gstNumber !== undefined || panNumber !== undefined || companyName !== undefined ||
      city !== undefined || state !== undefined || country !== undefined || pincode !== undefined;
    if (anyProfile) {
      await tx.warehouseProfile.upsert({
        where: { warehouseId: id },
        update: {
          gstNumber: gstNumber ?? undefined,
          panNumber: panNumber ?? undefined,
          companyName: companyName ?? undefined,
          city: city ?? undefined,
          state: state ?? undefined,
          country: country ?? undefined,
          pincode: pincode ?? undefined,
        },
        create: {
          warehouseId: id,
          gstNumber: gstNumber || null,
          panNumber: panNumber || null,
          companyName: companyName || null,
          city: city || null,
          state: state || null,
          country: country || null,
          pincode: pincode || null,
        },
      });
    }
    return w;
  });

  const fresh = await warehouseRepo.findById(id);
  return toPublic(fresh);
}

async function setStatus(id, status, actor) {
  const w = await warehouseRepo.findById(id);
  if (!w) throw ApiError.notFound('Warehouse not found');
  const updated = await prisma.warehouse.update({
    where: { id },
    data: { status, updatedBy: actor ? actor.id : null },
    include: { profile: true, admins: { where: { isDeleted: false, customerId: null } } },
  });
  // Cascade user status
  await prisma.user.updateMany({
    where: { warehouseId: id, isDeleted: false },
    data: { status, updatedBy: actor ? actor.id : null },
  });
  return toPublic(updated);
}

async function softDelete(id, actor) {
  const w = await warehouseRepo.findById(id);
  if (!w) throw ApiError.notFound('Warehouse not found');
  await prisma.$transaction([
    prisma.warehouse.update({
      where: { id },
      data: {
        isDeleted: true,
        deletedAt: new Date(),
        status: 'DISABLED',
        updatedBy: actor ? actor.id : null,
      },
    }),
    prisma.user.updateMany({
      where: { warehouseId: id },
      data: {
        isDeleted: true,
        deletedAt: new Date(),
        status: 'DISABLED',
        updatedBy: actor ? actor.id : null,
      },
    }),
  ]);
  return { id, deleted: true };
}

async function getById(id) {
  const [w, customers, customerInvoices] = await Promise.all([
    warehouseRepo.findById(id),
    prisma.customer.findMany({
      where: { warehouseId: id, isDeleted: false },
      include: { profile: true },
      orderBy: { createdAt: 'desc' },
    }),
    prisma.invoice.findMany({
      where: { warehouseId: id, isDeleted: false },
      orderBy: { issueDate: 'desc' },
      take: 50,
      include: {
        customer: { select: { id: true, businessName: true } },
        payments: { orderBy: { paidAt: 'desc' }, take: 1 },
      },
    }),
  ]);
  if (!w) throw ApiError.notFound('Warehouse not found');

  const activeCustomerCount = customers.filter((c) => c.status === 'ACTIVE').length;
  const disabledCustomerCount = customers.length - activeCustomerCount;

  return toPublic({
    ...w,
    customerCount: customers.length,
    activeCustomerCount,
    disabledCustomerCount,
    customerInvoices: customerInvoices.map((inv) => {
      const latestPay = inv.payments?.[0] || null;
      return {
        id: inv.id,
        invoiceNumber: inv.invoiceNumber,
        customerName: inv.customer?.businessName || '—',
        issueDate: inv.issueDate,
        grandTotal: Number(inv.grandTotal || 0),
        status: inv.status,
        paidAt: inv.paidAt || latestPay?.paidAt || null,
        paymentMethod: latestPay?.method || null,
        paymentReference: inv.paymentReference || latestPay?.reference || null,
      };
    }),
    customers: customers.map((c) => ({
      id: c.id,
      businessName: c.businessName,
      contactPerson: c.contactPerson,
      businessEmail: c.businessEmail,
      businessPhone: c.businessPhone,
      businessCategory: c.businessCategory,
      address: c.address,
      perCartonPerDayRate: c.perCartonPerDayRate != null ? Number(c.perCartonPerDayRate) : null,
      status: c.status,
      profile: c.profile || null,
      createdAt: c.createdAt,
    })),
  });
}

async function list({ where, skip, take, orderBy }) {
  const { items, total } = await warehouseRepo.list({ where, skip, take, orderBy });
  return { items: items.map(toPublic), total };
}

module.exports = { create, update, setStatus, softDelete, getById, list, toPublic,getMyWarehouse,updateMyWarehouse };
