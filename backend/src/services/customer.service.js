const bcrypt = require('bcryptjs');
const config = require('../config');
const prisma = require('../config/prisma');
const ApiError = require('../utils/ApiError');
const { customerRepo } = require('../repositories/customer.repository');
const { roleRepo, userRepo } = require('../repositories/user.repository');
const { generateTempPassword } = require('../utils/generators');
const { sendEmail, templates } = require('./mailer.service');
const whatsappSvc = require('./whatsapp.service');
const { parseTabularUpload, buildTabularBuffer } = require('../utils/tabularImportExport');

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const CUSTOMER_IMPORT_COLUMNS = [
  { key: 'businessName', label: 'businessName', aliases: ['business', 'company', 'customername'], required: true },
  { key: 'contactPerson', label: 'contactPerson', aliases: ['contact', 'contactname'], required: true },
  { key: 'businessEmail', label: 'businessEmail', aliases: ['email', 'emailid'], required: true },
  { key: 'businessPhone', label: 'businessPhone', aliases: ['phone', 'mobile', 'phonenumber'], required: true },
  { key: 'address', label: 'address', aliases: ['billingaddress'], required: true },
  {
    key: 'perCartonPerDayRate',
    label: 'ratePerCartonPerWeek',
    aliases: ['percartonperdayrate', 'percartonperweekrate', 'rate', 'rateperweek', 'ratecartonweek'],
    required: true,
  },
  { key: 'businessCategory', label: 'businessCategory', aliases: ['category'], required: false },
  { key: 'gstNumber', label: 'gstNumber', aliases: ['gst', 'gstin'], required: false },
  { key: 'panNumber', label: 'panNumber', aliases: ['pan'], required: false },
  { key: 'city', label: 'city', aliases: [], required: false },
  { key: 'state', label: 'state', aliases: [], required: false },
  { key: 'country', label: 'country', aliases: [], required: false },
  { key: 'pincode', label: 'pincode', aliases: ['zip', 'postalcode'], required: false },
];

const CUSTOMER_TEMPLATE_COLUMNS = [
  { key: 'businessName', header: 'businessName' },
  { key: 'contactPerson', header: 'contactPerson' },
  { key: 'businessEmail', header: 'businessEmail' },
  { key: 'businessPhone', header: 'businessPhone' },
  { key: 'businessCategory', header: 'businessCategory' },
  { key: 'address', header: 'address' },
  { key: 'ratePerCartonPerWeek', header: 'ratePerCartonPerWeek' },
  { key: 'gstNumber', header: 'gstNumber' },
  { key: 'panNumber', header: 'panNumber' },
  { key: 'city', header: 'city' },
  { key: 'state', header: 'state' },
  { key: 'country', header: 'country' },
  { key: 'pincode', header: 'pincode' },
];

const CUSTOMER_EXPORT_COLUMNS = [
  ...CUSTOMER_TEMPLATE_COLUMNS,
  { key: 'availableStock', header: 'availableStock' },
  { key: 'activeBatches', header: 'activeBatches' },
  { key: 'status', header: 'status' },
  { key: 'createdAt', header: 'createdAt' },
];

function toPublic(c, stockStats = null) {
  if (!c) return null;
  const activeUsers = Array.isArray(c.users) ? c.users : [];
  const hasLoggedIn = activeUsers.some((u) => Boolean(u.lastLoginAt));
  return {
    id: c.id,
    warehouseId: c.warehouseId,
    businessName: c.businessName,
    businessLogoUrl: c.businessLogoUrl,
    contactPerson: c.contactPerson,
    businessEmail: c.businessEmail,
    businessPhone: c.businessPhone,
    businessCategory: c.businessCategory,
    address: c.address,
    perCartonPerDayRate: c.perCartonPerDayRate ? String(c.perCartonPerDayRate) : null,
    status: c.status,
    hasLoggedIn,
    canEditEmail: !hasLoggedIn,
    profile: c.profile || null,
    users: c.users || undefined,
    totalAvailableStock: stockStats ? stockStats.totalAvailableStock : 0,
    activeStockBatches: stockStats ? stockStats.activeStockBatches : 0,
    createdAt: c.createdAt,
    updatedAt: c.updatedAt,
  };
}

async function create(warehouseId, data, actor) {
  const dup = await customerRepo.findByEmailInWarehouse(warehouseId, data.businessEmail);
  if (dup) throw ApiError.conflict('A customer with this email already exists in this warehouse');

  const emailNorm = data.businessEmail.toLowerCase();
  // Global user email uniqueness — if some other tenant already has this email, we allow customer creation
  // but the login user must have a unique email globally. We enforce that.
  const existingUser = await prisma.user.findUnique({ where: { email: emailNorm } });
  if (existingUser) throw ApiError.conflict('A user with this email already exists in the system');

  const tempPassword = generateTempPassword(10);
  const passwordHash = await bcrypt.hash(tempPassword, config.bcryptSaltRounds);
  const role = await roleRepo.findByName('CUSTOMER');
  if (!role) throw ApiError.internal('CUSTOMER role missing (seed not run)');

  const result = await prisma.$transaction(async (tx) => {
    const customer = await tx.customer.create({
      data: {
        warehouseId,
        businessName: data.businessName,
        businessLogoUrl: data.businessLogoUrl || null,
        contactPerson: data.contactPerson,
        businessEmail: emailNorm,
        businessPhone: data.businessPhone,
        businessCategory: data.businessCategory || null,
        address: data.address,
        perCartonPerDayRate: data.perCartonPerDayRate,
        createdBy: actor ? actor.id : null,
        updatedBy: actor ? actor.id : null,
        profile: {
          create: {
            gstNumber: data.gstNumber || null,
            panNumber: data.panNumber || null,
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
        fullName: data.contactPerson,
        mobile: data.businessPhone,
        roleId: role.id,
        customerId: customer.id,
        warehouseId,
        mustChangePassword: true,
        createdBy: actor ? actor.id : null,
        updatedBy: actor ? actor.id : null,
      },
    });
    return { customer, user };
  });

  const mobileDownloadUrl =
    config.urls.mobileDownload || 'https://play.google.com/store/apps/details?id=com.stockanize.client';

  const emailTpl = templates.welcomeCustomerTemplate({
    businessName: data.businessName,
    contactPerson: data.contactPerson,
    email: emailNorm,
    tempPassword,
    mobileDownloadUrl,
  });
  await sendEmail({ to: emailNorm, ...emailTpl });

  const waMessage = whatsappSvc.customerWelcomeMessage({
    businessName: data.businessName,
    mobileDownloadUrl,
    email: emailNorm,
    tempPassword,
  });
  const whatsappShareUrl = await whatsappSvc.buildAndLogShare({
    toPhone: data.businessPhone,
    message: waMessage,
    createdBy: actor ? actor.id : null,
  });

  return {
    customer: toPublic(result.customer),
    credentials: { email: emailNorm, tempPassword, mobileDownloadUrl, loginUrl: mobileDownloadUrl },
    whatsappShareUrl,
  };
}

async function update(warehouseId, id, data, actor) {
  const existing = await customerRepo.findById(id, warehouseId);
  if (!existing) throw ApiError.notFound('Customer not found');

  const activeUsers = Array.isArray(existing.users) ? existing.users : [];
  const hasLoggedIn = activeUsers.some((u) => Boolean(u.lastLoginAt));
  const requestedEmail = data.businessEmail ? data.businessEmail.trim().toLowerCase() : undefined;
  const emailChanged = Boolean(requestedEmail && requestedEmail !== existing.businessEmail.toLowerCase());

  if (emailChanged) {
    if (hasLoggedIn) {
      throw ApiError.badRequest('Email cannot be edited after the customer has logged in for the first time');
    }

    const dup = await customerRepo.findByEmailInWarehouse(warehouseId, requestedEmail);
    if (dup && dup.id !== id) {
      throw ApiError.conflict('Another customer already uses this email');
    }

    const existingUser = await prisma.user.findUnique({ where: { email: requestedEmail } });
    if (existingUser && existingUser.customerId !== id) {
      throw ApiError.conflict('A user with this email already exists in the system');
    }
  }

  const { gstNumber, panNumber, city, state, country, pincode, ...core } = data;
  let newTempPassword = null;
  let newPasswordHash = null;

  if (emailChanged) {
    newTempPassword = generateTempPassword(10);
    newPasswordHash = await bcrypt.hash(newTempPassword, config.bcryptSaltRounds);
  }

  await prisma.$transaction(async (tx) => {
    const c = await tx.customer.update({
      where: { id },
      data: {
        ...core,
        businessEmail: emailChanged ? requestedEmail : undefined,
        updatedBy: actor ? actor.id : null,
      },
      include: { profile: true },
    });

    if (emailChanged) {
      const targetUserIds = activeUsers.map((u) => u.id);
      if (targetUserIds.length > 0) {
        await tx.user.update({
          where: { id: targetUserIds[0] },
          data: {
            email: requestedEmail,
            passwordHash: newPasswordHash,
            mustChangePassword: true,
            updatedBy: actor ? actor.id : null,
          },
        });
        await tx.emailOtp.updateMany({
          where: { userId: targetUserIds[0], status: 'PENDING' },
          data: { status: 'INVALIDATED' },
        });
      }
    }

    const anyProfile =
      gstNumber !== undefined || panNumber !== undefined || city !== undefined ||
      state !== undefined || country !== undefined || pincode !== undefined;
    if (anyProfile) {
      await tx.customerProfile.upsert({
        where: { customerId: id },
        update: {
          gstNumber: gstNumber ?? undefined,
          panNumber: panNumber ?? undefined,
          city: city ?? undefined,
          state: state ?? undefined,
          country: country ?? undefined,
          pincode: pincode ?? undefined,
        },
        create: {
          customerId: id,
          gstNumber: gstNumber || null,
          panNumber: panNumber || null,
          city: city || null,
          state: state || null,
          country: country || null,
          pincode: pincode || null,
        },
      });
    }
    return c;
  });

  const refreshed = await customerRepo.findById(id, warehouseId);
  const pub = toPublic(refreshed);

  if (emailChanged && newTempPassword) {
    const mobileDownloadUrl =
      config.urls.mobileDownload || 'https://play.google.com/store/apps/details?id=com.stockanize.client';

    const emailTpl = templates.welcomeCustomerTemplate({
      businessName: refreshed.businessName,
      contactPerson: refreshed.contactPerson,
      email: requestedEmail,
      tempPassword: newTempPassword,
      mobileDownloadUrl,
    });
    await sendEmail({ to: requestedEmail, ...emailTpl });

    const waMessage = whatsappSvc.customerWelcomeMessage({
      businessName: refreshed.businessName,
      mobileDownloadUrl,
      email: requestedEmail,
      tempPassword: newTempPassword,
    });
    const whatsappShareUrl = await whatsappSvc.buildAndLogShare({
      toPhone: refreshed.businessPhone,
      message: waMessage,
      createdBy: actor ? actor.id : null,
    });

    return {
      ...pub,
      credentials: { email: requestedEmail, tempPassword: newTempPassword, mobileDownloadUrl, loginUrl: mobileDownloadUrl },
      whatsappShareUrl,
    };
  }

  return pub;
}

async function setStatus(warehouseId, id, status, actor) {
  const c = await customerRepo.findById(id, warehouseId);
  if (!c) throw ApiError.notFound('Customer not found');
  const updated = await prisma.customer.update({
    where: { id },
    data: { status, updatedBy: actor ? actor.id : null },
    include: { profile: true, users: { where: { isDeleted: false } } },
  });
  await prisma.user.updateMany({
    where: { customerId: id, isDeleted: false },
    data: { status, updatedBy: actor ? actor.id : null },
  });
  return toPublic(updated);
}

async function softDelete(warehouseId, id, actor) {
  const c = await customerRepo.findById(id, warehouseId);
  if (!c) throw ApiError.notFound('Customer not found');
  await prisma.$transaction([
    prisma.customer.update({
      where: { id },
      data: {
        isDeleted: true,
        deletedAt: new Date(),
        status: 'DISABLED',
        updatedBy: actor ? actor.id : null,
      },
    }),
    prisma.user.updateMany({
      where: { customerId: id },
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

async function resetPassword(warehouseId, id, actor) {
  const c = await customerRepo.findById(id, warehouseId);
  if (!c) throw ApiError.notFound('Customer not found');
  const user = await prisma.user.findFirst({ where: { customerId: id, isDeleted: false } });
  if (!user) throw ApiError.notFound('No login user attached to this customer');

  const tempPassword = generateTempPassword(10);
  const passwordHash = await bcrypt.hash(tempPassword, config.bcryptSaltRounds);
  await prisma.user.update({
    where: { id: user.id },
    data: { passwordHash, mustChangePassword: true, updatedBy: actor ? actor.id : null },
  });

  const mobileDownloadUrl =
    config.urls.mobileDownload || 'https://play.google.com/store/apps/details?id=com.stockanize.client';
  const emailTpl = templates.customerPasswordResetByAdminTemplate({
    businessName: c.businessName,
    contactPerson: c.contactPerson,
    email: user.email,
    tempPassword,
    mobileDownloadUrl,
  });
  await sendEmail({ to: user.email, ...emailTpl });

  const waMessage = whatsappSvc.customerWelcomeMessage({
    businessName: c.businessName,
    mobileDownloadUrl,
    email: user.email,
    tempPassword,
  });
  const whatsappShareUrl = await whatsappSvc.buildAndLogShare({
    toPhone: c.businessPhone,
    message: waMessage,
    createdBy: actor ? actor.id : null,
  });

  return {
    credentials: { email: user.email, tempPassword, mobileDownloadUrl, loginUrl: mobileDownloadUrl },
    whatsappShareUrl,
  };
}

async function getById(warehouseId, id) {
  const c = await customerRepo.findById(id, warehouseId);
  if (!c) throw ApiError.notFound('Customer not found');
  return toPublic(c);
}

async function list(warehouseId, { where, skip, take, orderBy }) {
  const finalWhere = { ...where, warehouseId, isDeleted: false };
  const { items, total } = await customerRepo.list({ where: finalWhere, skip, take, orderBy });

  const customerIds = items.map((c) => c.id);
  const stockMap = new Map();

  if (customerIds.length > 0) {
    const grouped = await prisma.inventory.groupBy({
      by: ['customerId'],
      where: {
        warehouseId,
        customerId: { in: customerIds },
        isDeleted: false,
        availableQuantity: { gt: 0 },
      },
      _sum: { availableQuantity: true },
      _count: { id: true },
    });

    for (const row of grouped) {
      if (row.customerId) {
        stockMap.set(row.customerId, {
          totalAvailableStock: Number(row._sum.availableQuantity || 0),
          activeStockBatches: Number(row._count.id || 0),
        });
      }
    }
  }

  return {
    items: items.map((c) => toPublic(c, stockMap.get(c.id))),
    total,
  };
}

function generateTemplate(format = 'xlsx') {
  const sample = [
    {
      businessName: 'Sunrise Pharma Distributors',
      contactPerson: 'Rahul Sharma',
      businessEmail: 'rahul@sunrisepharma.example.com',
      businessPhone: '9876543210',
      businessCategory: 'Pharmaceuticals',
      address: 'Plot 12, Industrial Estate, Phase II',
      ratePerCartonPerWeek: 15,
      gstNumber: '27AABCS1429B1Z5',
      panNumber: 'AABCS1429B',
      city: 'Mumbai',
      state: 'Maharashtra',
      country: 'India',
      pincode: '400001',
    },
  ];
  return buildTabularBuffer(sample, CUSTOMER_TEMPLATE_COLUMNS, { format, sheetName: 'Customers' });
}

async function exportAll(warehouseId, { format = 'csv', where = {} } = {}) {
  const { items } = await list(warehouseId, { where, skip: 0, take: 5000, orderBy: { createdAt: 'desc' } });
  const rows = items.map((c) => ({
    businessName: c.businessName,
    contactPerson: c.contactPerson,
    businessEmail: c.businessEmail,
    businessPhone: c.businessPhone,
    businessCategory: c.businessCategory || '',
    address: c.address,
    ratePerCartonPerWeek: c.perCartonPerDayRate != null ? Number(c.perCartonPerDayRate) : 0,
    gstNumber: c.profile?.gstNumber || '',
    panNumber: c.profile?.panNumber || '',
    city: c.profile?.city || '',
    state: c.profile?.state || '',
    country: c.profile?.country || '',
    pincode: c.profile?.pincode || '',
    availableStock: c.totalAvailableStock ?? 0,
    activeBatches: c.activeStockBatches ?? 0,
    status: c.status,
    createdAt: c.createdAt ? new Date(c.createdAt).toISOString().slice(0, 10) : '',
  }));
  return buildTabularBuffer(rows, CUSTOMER_EXPORT_COLUMNS, { format, sheetName: 'Customers' });
}

async function importFromFile(warehouseId, buffer, originalName, actor, { dryRun = false } = {}) {
  const rows = parseTabularUpload(buffer, originalName, CUSTOMER_IMPORT_COLUMNS);

  const [warehouseCustomers, allUsers, role] = await Promise.all([
    prisma.customer.findMany({
      where: { warehouseId },
      select: { id: true, businessEmail: true, isDeleted: true },
    }),
    prisma.user.findMany({
      select: { id: true, email: true },
    }),
    roleRepo.findByName('CUSTOMER'),
  ]);
  if (!role) throw ApiError.internal('CUSTOMER role missing (seed not run)');

  const warehouseEmailMap = new Map(
    warehouseCustomers.map((c) => [c.businessEmail.trim().toLowerCase(), c])
  );
  const globalUserEmails = new Set(allUsers.map((u) => u.email.trim().toLowerCase()));
  const seenEmailsInFile = new Map();

  const results = {
    total: rows.length,
    valid: 0,
    created: 0,
    skipped: 0,
    failed: 0,
    dryRun: Boolean(dryRun),
    errors: [],
    skippedRows: [],
  };

  for (const r of rows) {
    const rowNum = r.__rowNum;
    const businessName = String(r.businessName || '').trim();
    const contactPerson = String(r.contactPerson || '').trim();
    const businessEmail = String(r.businessEmail || '').trim().toLowerCase();
    const businessPhone = String(r.businessPhone || '').trim();
    const address = String(r.address || '').trim();
    const rawRate = String(r.perCartonPerDayRate ?? '').trim();
    const rate = Number(rawRate);

    if (!businessName) {
      results.failed++;
      results.errors.push({ row: rowNum, field: 'businessName', message: 'Business name is required' });
      continue;
    }
    if (businessName.length > 200) {
      results.failed++;
      results.errors.push({ row: rowNum, field: 'businessName', message: 'Business name must be 200 characters or fewer' });
      continue;
    }
    if (!contactPerson) {
      results.failed++;
      results.errors.push({ row: rowNum, field: 'contactPerson', message: 'Contact person is required' });
      continue;
    }
    if (!businessEmail || !EMAIL_RE.test(businessEmail)) {
      results.failed++;
      results.errors.push({
        row: rowNum,
        field: 'businessEmail',
        message: businessEmail ? `Invalid email address "${businessEmail}"` : 'Business email is required',
      });
      continue;
    }
    if (!businessPhone || businessPhone.length < 5 || businessPhone.length > 20) {
      results.failed++;
      results.errors.push({
        row: rowNum,
        field: 'businessPhone',
        message: 'Business phone must be between 5 and 20 characters',
      });
      continue;
    }
    if (!address || address.length > 500) {
      results.failed++;
      results.errors.push({
        row: rowNum,
        field: 'address',
        message: !address ? 'Address is required' : 'Address must be 500 characters or fewer',
      });
      continue;
    }
    if (rawRate === '' || Number.isNaN(rate) || rate < 0) {
      results.failed++;
      results.errors.push({
        row: rowNum,
        field: 'ratePerCartonPerWeek',
        message: `Invalid rate "${rawRate}". Must be a non-negative number`,
      });
      continue;
    }

    if (seenEmailsInFile.has(businessEmail)) {
      results.failed++;
      results.errors.push({
        row: rowNum,
        field: 'businessEmail',
        message: `Duplicate email "${businessEmail}" in file (first seen at row ${seenEmailsInFile.get(businessEmail)})`,
      });
      continue;
    }
    seenEmailsInFile.set(businessEmail, rowNum);

    const existingInWh = warehouseEmailMap.get(businessEmail);
    if (existingInWh && !existingInWh.isDeleted) {
      results.skipped++;
      results.skippedRows.push({ row: rowNum, name: businessEmail, message: 'Customer email already exists in this warehouse' });
      continue;
    }
    if (existingInWh && existingInWh.isDeleted) {
      results.failed++;
      results.errors.push({
        row: rowNum,
        field: 'businessEmail',
        message: `Email "${businessEmail}" belongs to a previously deleted customer record`,
      });
      continue;
    }
    if (globalUserEmails.has(businessEmail)) {
      results.failed++;
      results.errors.push({
        row: rowNum,
        field: 'businessEmail',
        message: `Email "${businessEmail}" is already registered to another user`,
      });
      continue;
    }

    results.valid++;
    if (dryRun) continue;

    try {
      await create(
        warehouseId,
        {
          businessName,
          contactPerson,
          businessEmail,
          businessPhone,
          businessCategory: String(r.businessCategory || '').trim() || null,
          address,
          perCartonPerDayRate: rate,
          gstNumber: String(r.gstNumber || '').trim() || null,
          panNumber: String(r.panNumber || '').trim() || null,
          city: String(r.city || '').trim() || null,
          state: String(r.state || '').trim() || null,
          country: String(r.country || '').trim() || null,
          pincode: String(r.pincode || '').trim() || null,
        },
        actor
      );
      warehouseEmailMap.set(businessEmail, { businessEmail, isDeleted: false });
      globalUserEmails.add(businessEmail);
      results.created++;
    } catch (err) {
      results.failed++;
      results.errors.push({ row: rowNum, field: 'row', message: err.message });
    }
  }

  return results;
}

module.exports = {
  create,
  update,
  setStatus,
  softDelete,
  resetPassword,
  getById,
  list,
  generateTemplate,
  exportAll,
  importFromFile,
  toPublic,
};
