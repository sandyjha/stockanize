const bcrypt = require('bcryptjs');
const config = require('../config');
const prisma = require('../config/prisma');
const ApiError = require('../utils/ApiError');
const { customerRepo } = require('../repositories/customer.repository');
const { roleRepo, userRepo } = require('../repositories/user.repository');
const { generateTempPassword } = require('../utils/generators');
const { sendEmail, templates } = require('./mailer.service');
const whatsappSvc = require('./whatsapp.service');

function toPublic(c, stockStats = null) {
  if (!c) return null;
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

  const loginUrl = config.urls.warehouseLogin.replace('/warehouse/', '/customer/');
  const mobileDownloadUrl = config.urls.mobileDownload;

  const emailTpl = templates.welcomeCustomerTemplate({
    businessName: data.businessName,
    contactPerson: data.contactPerson,
    loginUrl,
    email: emailNorm,
    tempPassword,
    mobileDownloadUrl,
  });
  await sendEmail({ to: emailNorm, ...emailTpl });

  const waMessage = whatsappSvc.customerWelcomeMessage({
    businessName: data.businessName,
    loginUrl,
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
    credentials: { email: emailNorm, tempPassword, loginUrl },
    whatsappShareUrl,
  };
}

async function update(warehouseId, id, data, actor) {
  const existing = await customerRepo.findById(id, warehouseId);
  if (!existing) throw ApiError.notFound('Customer not found');

  if (data.businessEmail && data.businessEmail.toLowerCase() !== existing.businessEmail) {
    const dup = await customerRepo.findByEmailInWarehouse(warehouseId, data.businessEmail);
    if (dup) throw ApiError.conflict('Another customer already uses this email');
  }

  const { gstNumber, panNumber, city, state, country, pincode, ...core } = data;

  const updated = await prisma.$transaction(async (tx) => {
    const c = await tx.customer.update({
      where: { id },
      data: {
        ...core,
        businessEmail: core.businessEmail ? core.businessEmail.toLowerCase() : undefined,
        updatedBy: actor ? actor.id : null,
      },
      include: { profile: true },
    });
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

  return toPublic(await customerRepo.findById(id, warehouseId));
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

  const loginUrl = config.urls.warehouseLogin.replace('/warehouse/', '/customer/');
  const emailTpl = templates.customerPasswordResetByAdminTemplate({
    businessName: c.businessName,
    contactPerson: c.contactPerson,
    email: user.email,
    tempPassword,
    loginUrl,
  });
  await sendEmail({ to: user.email, ...emailTpl });

  const waMessage = whatsappSvc.customerWelcomeMessage({
    businessName: c.businessName,
    loginUrl,
    mobileDownloadUrl: config.urls.mobileDownload,
    email: user.email,
    tempPassword,
  });
  const whatsappShareUrl = await whatsappSvc.buildAndLogShare({
    toPhone: c.businessPhone,
    message: waMessage,
    createdBy: actor ? actor.id : null,
  });

  return { credentials: { email: user.email, tempPassword, loginUrl }, whatsappShareUrl };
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

module.exports = { create, update, setStatus, softDelete, resetPassword, getById, list, toPublic };
