const prisma = require('../config/prisma');
const ApiError = require('../utils/ApiError');
const { emitSyncEvent } = require('../realtime/socket');
function toPublic(inv, dispatchInvMap = new Map()) {
  if (!inv) return null;

  const fallbackDispatchInvNum =
    inv.dispatchRequest?.dispatchInvoiceNumber ||
    inv.dispatchRequest?.customerInvoiceNumber ||
    null;

  return {
    ...inv,
    customer: inv.customer || null,
    warehouse: inv.warehouse || null,
    dispatchRequest: inv.dispatchRequest || null,
    items: (inv.items || []).map((item) => ({
      ...item,
      dispatchInvoiceNumber:
        item.dispatchInvoiceNumber ||
        (item.dispatchBusinessId ? dispatchInvMap.get(item.dispatchBusinessId) : null) ||
        fallbackDispatchInvNum ||
        null,
    })),
    additionalCharges: inv.additionalCharges || [],
    payments: inv.payments || [],
  };
}

async function buildDispatchInvMap(invoices) {
  const list = Array.isArray(invoices) ? invoices : [invoices];
  const bizIds = [
    ...new Set(
      list
        .flatMap((inv) => (inv?.items || []).map((it) => it.dispatchBusinessId))
        .filter(Boolean)
    ),
  ];

  const map = new Map();
  if (bizIds.length === 0) return map;

  const dispatches = await prisma.dispatchRequest.findMany({
    where: { businessId: { in: bizIds } },
    select: {
      businessId: true,
      dispatchInvoiceNumber: true,
      customerInvoiceNumber: true,
    },
  });

  for (const d of dispatches) {
    // Note: complete() ke baad customerInvoiceNumber par INV-xxxx overwrite ho jata hai,
    // isliye priority dispatchInvoiceNumber ko denge, fallback me customerInvoiceNumber (agar INV- nahi hai)
    const clientInv =
      d.dispatchInvoiceNumber ||
      (d.customerInvoiceNumber && !d.customerInvoiceNumber.startsWith('INV-')
        ? d.customerInvoiceNumber
        : null);
    if (d.businessId && clientInv) {
      map.set(d.businessId, clientInv);
    }
  }
  return map;
}

async function getById(warehouseId, id) {
  const where = warehouseId ? { id, warehouseId, isDeleted: false } : { id, isDeleted: false };
  const inv = await prisma.invoice.findFirst({
    where,
    include: {
      items: true,
      dispatchRequest: {
        include: {
          items: {
            include: {
              inventory: true,
            },
          },
        },
      },
      additionalCharges: true,
      payments: true,
      customer: true,
      warehouse: true,
    },
  });
  if (!inv) throw ApiError.notFound('Invoice not found');
  const map = await buildDispatchInvMap(inv);
  return toPublic(inv, map);
}

async function list({ where, skip, take, orderBy }) {
  const [items, total] = await Promise.all([
    prisma.invoice.findMany({
      where,
      skip,
      take,
      orderBy,
      include: {
        customer: true,
        dispatchRequest: {
          include: {
            items: {
              include: {
                inventory: true,
              },
            },
          },
        },
        items: true,
        additionalCharges: true,
      },
    }),
    prisma.invoice.count({ where }),
  ]);

  const map = await buildDispatchInvMap(items);
  return { items: items.map((inv) => toPublic(inv, map)), total };
}

async function updateAdditionalCharges(warehouseId, id, actor, data) {
  const inv = await prisma.invoice.findFirst({
    where: { id, warehouseId, isDeleted: false },
    include: { items: true, additionalCharges: true },
  });
  if (!inv) throw ApiError.notFound('Invoice not found');
  if (inv.status === 'PAID') throw ApiError.badRequest('Cannot update charges on a paid invoice');

  const subtotal = inv.items.reduce((sum, it) => sum + Number(it.subtotal || 0), 0);
  const additionalChargesTotal = (data.additionalCharges || []).reduce((sum, c) => sum + Number(c.amount || 0), 0);
  const taxable = subtotal + additionalChargesTotal;
  const gstPercent = Number(data.gstPercent ?? data.gstPercentage ?? inv.gstPercent ?? 18);
  const gstAmount = Math.round(((taxable * gstPercent) / 100) * 100) / 100;
  const grandTotal = taxable + gstAmount;

  await prisma.$transaction(async (tx) => {
    await tx.invoiceAdditionalCharge.deleteMany({ where: { invoiceId: id } });
    if (data.additionalCharges && data.additionalCharges.length > 0) {
      for (const c of data.additionalCharges) {
        await tx.invoiceAdditionalCharge.create({
          data: { invoiceId: id, name: c.name, amount: Number(c.amount) },
        });
      }
    }
    await tx.invoice.update({
      where: { id },
      data: {
        gstPercent,
        gstAmount,
        additionalChargesTotal,
        grandTotal,
        updatedBy: actor?.id || null,
      },
    });
  });
const result = await getById(warehouseId, id);
emitSyncEvent({ warehouseId, customerId: result.customerId, entity: 'INVOICE', action: 'UPDATED', recordId: id });
return result;
  return getById(warehouseId, id);
}

async function markPaid(warehouseId, id, data, actor) {
  const inv = await prisma.invoice.findFirst({ where: { id, warehouseId, isDeleted: false } });
  if (!inv) throw ApiError.notFound('Invoice not found');
  if (inv.status === 'PAID') throw ApiError.badRequest('Invoice already paid');
  if (inv.status === 'CANCELLED') throw ApiError.badRequest('Cancelled invoices cannot be paid');

  await prisma.$transaction(async (tx) => {
    await tx.payment.create({
      data: {
        invoiceId: id,
        amount: data.amount !== undefined ? data.amount : inv.grandTotal,
        method: data.method || null,
        reference: data.paymentReference || null,
        paidAt: data.paidAt ? new Date(data.paidAt) : new Date(),
        recordedBy: actor?.id || null,
      },
    });
    await tx.invoice.update({
      where: { id },
      data: {
        status: 'PAID',
        paidAt: data.paidAt ? new Date(data.paidAt) : new Date(),
        paymentReference: data.paymentReference || null,
        updatedBy: actor?.id || null,
      },
    });
  });
  const result = await getById(warehouseId, id);
emitSyncEvent({ warehouseId, customerId: result.customerId, entity: 'INVOICE', action: 'PAID', recordId: id });
return result;
  return getById(warehouseId, id);
}

async function listForCustomer(customerId, { where, skip, take, orderBy }) {
  const finalWhere = { ...where, customerId, isDeleted: false };
  return list({ where: finalWhere, skip, take, orderBy });
}

async function getForCustomer(customerId, id) {
  const inv = await prisma.invoice.findFirst({
    where: { id, customerId, isDeleted: false },
    include: {
      items: true,
      dispatchRequest: {
        include: {
          items: {
            include: {
              inventory: true,
            },
          },
        },
      },
      additionalCharges: true,
      payments: true,
      customer: true,
      warehouse: true,
    },
  });
  if (!inv) throw ApiError.notFound('Invoice not found');
  const map = await buildDispatchInvMap(inv);
  return toPublic(inv, map);
}

module.exports = {
  getById,
  list,
  updateAdditionalCharges,
  markPaid,
  listForCustomer,
  getForCustomer,
  toPublic,
};