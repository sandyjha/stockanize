const prisma = require('../config/prisma');
const config = require('../config');
const ApiError = require('../utils/ApiError');
const { generateInvoiceNumber } = require('../utils/generators');

const KEY_COST_PER_CUSTOMER = 'cost_per_customer';

async function getCostPerCustomer() {
  const setting = await prisma.platformSetting.findUnique({ where: { key: KEY_COST_PER_CUSTOMER } });
  if (!setting) return config.billing.defaultCostPerCustomer;
  const v = parseFloat(setting.value);
  return Number.isFinite(v) ? v : config.billing.defaultCostPerCustomer;
}

async function setCostPerCustomer(value, actor) {
  const numeric = Number(value);
  if (!Number.isFinite(numeric) || numeric < 0) throw ApiError.badRequest('Invalid cost value');
  await prisma.platformSetting.upsert({
    where: { key: KEY_COST_PER_CUSTOMER },
    update: { value: String(numeric) },
    create: { key: KEY_COST_PER_CUSTOMER, value: String(numeric) },
  });
  return { costPerCustomer: numeric };
}

/**
 * Generate (or return) the platform invoice for a given warehouse & billing month.
 * Idempotent — one invoice per (warehouseId, month, year).
 */
async function generateMonthlyInvoice(warehouseId, month, year, actor) {
  const warehouse = await prisma.warehouse.findFirst({
    where: { id: warehouseId, isDeleted: false },
  });
  if (!warehouse) throw ApiError.notFound('Warehouse not found');

  const existing = await prisma.platformInvoice.findFirst({
    where: { warehouseId, billingMonth: month, billingYear: year, isDeleted: false },
  });
  if (existing) return existing;

  // Count customers who were active by end of that billing month
  const end = new Date(Date.UTC(year, month, 1)); // first day of next month
  const start = new Date(Date.UTC(year, month - 1, 1));
  const customerCount = await prisma.customer.count({
    where: {
      warehouseId,
      isDeleted: false,
      createdAt: { lt: end },
      OR: [
        { status: 'ACTIVE' },
        { updatedAt: { gte: start } },
      ],
    },
  });

  const cost = await getCostPerCustomer();
  const amount = +(cost * customerCount).toFixed(2);

  return prisma.platformInvoice.create({
    data: {
      invoiceNumber: generateInvoiceNumber('SUB'),
      warehouseId,
      billingMonth: month,
      billingYear: year,
      customerCount,
      costPerCustomer: cost,
      amount,
      status: 'UNPAID',
      createdBy: actor ? actor.id : null,
      updatedBy: actor ? actor.id : null,
    },
  });
}

/**
 * Generate invoices for ALL active warehouses for a specific month.
 */
async function generateAllForMonth(month, year, actor) {
  const warehouses = await prisma.warehouse.findMany({
    where: { isDeleted: false },
    select: { id: true },
  });
  const results = [];
  for (const w of warehouses) {
    const inv = await generateMonthlyInvoice(w.id, month, year, actor);
    results.push(inv);
  }
  return results;
}

function parsePlatformPaymentMeta(inv) {
  if (!inv) return inv;
  const raw = String(inv.notes || '').trim();
  let paymentMethod = null;
  let paymentReference = null;
  let cleanNotes = raw || null;

  if (raw) {
    const modeMatch = raw.match(/Mode:\s*([^|]+)/i);
    const refMatch = raw.match(/Ref:\s*([^|]+)/i);
    const noteMatch = raw.match(/Note:\s*(.+)$/i);
    if (modeMatch) paymentMethod = modeMatch[1].trim();
    if (refMatch) paymentReference = refMatch[1].trim();
    if (noteMatch) cleanNotes = noteMatch[1].trim();
  }

  return {
    ...inv,
    paymentMethod,
    paymentReference,
    cleanNotes,
  };
}

async function list({ where, skip, take, orderBy }) {
  const [items, total] = await Promise.all([
    prisma.platformInvoice.findMany({
      where: { ...where, isDeleted: false },
      skip, take, orderBy,
      include: { warehouse: { select: { id: true, name: true, email: true } } },
    }),
    prisma.platformInvoice.count({ where: { ...where, isDeleted: false } }),
  ]);
  return { items: items.map(parsePlatformPaymentMeta), total };
}

async function getById(id) {
  const inv = await prisma.platformInvoice.findFirst({
    where: { id, isDeleted: false },
    include: { warehouse: { select: { id: true, name: true, email: true, mobile: true } } },
  });
  if (!inv) throw ApiError.notFound('Platform invoice not found');
  return parsePlatformPaymentMeta(inv);
}

async function markPaid(id, actor, payload = {}) {
  const inv = await prisma.platformInvoice.findFirst({ where: { id, isDeleted: false } });
  if (!inv) throw ApiError.notFound('Platform invoice not found');
  if (inv.status === 'PAID') throw ApiError.badRequest('Already paid');

  const opts = typeof payload === 'string' ? { notes: payload } : (payload || {});
  const parts = [];
  if (opts.method) parts.push(`Mode: ${String(opts.method).trim()}`);
  if (opts.reference) parts.push(`Ref: ${String(opts.reference).trim()}`);
  if (opts.notes) parts.push(`Note: ${String(opts.notes).trim()}`);
  const combinedNotes = parts.length > 0 ? parts.join(' | ') : inv.notes;

  const updated = await prisma.platformInvoice.update({
    where: { id },
    data: {
      status: 'PAID',
      paidAt: new Date(),
      markedPaidBy: actor.id,
      notes: combinedNotes || null,
      updatedBy: actor.id,
    },
  });
  return parsePlatformPaymentMeta(updated);
}

module.exports = {
  getCostPerCustomer,
  setCostPerCustomer,
  generateMonthlyInvoice,
  generateAllForMonth,
  list,
  getById,
  markPaid,
};
