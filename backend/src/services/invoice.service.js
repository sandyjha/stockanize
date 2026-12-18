const prisma = require('../config/prisma');
const ApiError = require('../utils/ApiError');
const { emitSyncEvent } = require('../realtime/socket');
const { notifyCustomerUsers } = require('./fcm.service');

async function buildUnitMapForInvoices(invoices) {
  const list = Array.isArray(invoices) ? invoices : [invoices];
  const warehouseIds = [...new Set(list.map((inv) => inv?.warehouseId).filter(Boolean))];
  const productNames = [
    ...new Set(
      list.flatMap((inv) => (inv?.items || []).map((it) => it.productName)).filter(Boolean)
    ),
  ];

  const map = new Map();
  if (warehouseIds.length === 0 || productNames.length === 0) return map;

  const masters = await prisma.productMaster.findMany({
    where: {
      warehouseId: { in: warehouseIds },
      isDeleted: false,
      name: { in: productNames },
    },
    select: { warehouseId: true, name: true, companyName: true, unit: true },
  });

  for (const pm of masters) {
    if (!pm.unit) continue;
    const nameKey = (pm.name || '').trim().toLowerCase();
    const compKey = (pm.companyName || '').trim().toLowerCase();
    if (compKey) map.set(`${pm.warehouseId}::${nameKey}::${compKey}`, pm.unit);
    if (!map.has(`${pm.warehouseId}::${nameKey}`)) {
      map.set(`${pm.warehouseId}::${nameKey}`, pm.unit);
    }
  }
  return map;
}

function extractPaymentMeta(inv) {
  const rawPayments = Array.isArray(inv?.payments) ? inv.payments : [];
  const sortedPayments = [...rawPayments].sort(
    (a, b) => new Date(b.paidAt || b.createdAt || 0) - new Date(a.paidAt || a.createdAt || 0)
  );
  const latest = sortedPayments[0] || null;
  const paidAt = inv?.paidAt || latest?.paidAt || null;
  const paymentMethod = inv?.paymentMethod || latest?.method || null;
  const paymentReference = inv?.paymentReference || latest?.reference || null;
  const paidAmount =
    latest?.amount != null
      ? Number(latest.amount)
      : inv?.status === 'PAID' && inv?.grandTotal != null
      ? Number(inv.grandTotal)
      : null;

  return {
    paidAt,
    paymentMethod,
    paymentReference,
    paidAmount,
    payments: sortedPayments.map((p) => ({
      id: p.id,
      amount: Number(p.amount),
      method: p.method || null,
      reference: p.reference || null,
      paidAt: p.paidAt,
      recordedBy: p.recordedBy || null,
    })),
    paymentDetails:
      inv?.status === 'PAID' || latest
        ? {
            paidAt,
            method: paymentMethod,
            reference: paymentReference,
            amount: paidAmount,
          }
        : null,
  };
}

function toPublic(inv, dispatchInvMap = new Map(), unitMap = new Map()) {
  if (!inv) return null;

  const fallbackDispatchInvNum =
    inv.dispatchRequest?.dispatchInvoiceNumber ||
    inv.dispatchRequest?.customerInvoiceNumber ||
    null;
  const paymentMeta = extractPaymentMeta(inv);

  return {
    ...inv,
    ...paymentMeta,
    customer: inv.customer || null,
    warehouse: inv.warehouse || null,
    dispatchRequest: inv.dispatchRequest || null,
    items: (inv.items || []).map((item) => {
      const nameKey = (item.productName || '').trim().toLowerCase();
      const unit =
        unitMap.get(`${inv.warehouseId}::${nameKey}`) ||
        'CTN';
      return {
        ...item,
        unit,
        dispatchInvoiceNumber:
          item.dispatchInvoiceNumber ||
          (item.dispatchBusinessId ? dispatchInvMap.get(item.dispatchBusinessId) : null) ||
          fallbackDispatchInvNum ||
          null,
      };
    }),
    additionalCharges: inv.additionalCharges || [],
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
      payments: { orderBy: { paidAt: 'desc' } },
      customer: true,
      warehouse: true,
    },
  });
  if (!inv) throw ApiError.notFound('Invoice not found');
  const [map, unitMap] = await Promise.all([
    buildDispatchInvMap(inv),
    buildUnitMapForInvoices(inv),
  ]);
  return toPublic(inv, map, unitMap);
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
        payments: { orderBy: { paidAt: 'desc' } },
      },
    }),
    prisma.invoice.count({ where }),
  ]);

  const [map, unitMap] = await Promise.all([
    buildDispatchInvMap(items),
    buildUnitMapForInvoices(items),
  ]);
  return { items: items.map((inv) => toPublic(inv, map, unitMap)), total };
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
}

async function markPaid(warehouseId, id, data, actor) {
  const inv = await prisma.invoice.findFirst({ where: { id, warehouseId, isDeleted: false } });
  if (!inv) throw ApiError.notFound('Invoice not found');
  if (inv.status === 'PAID') throw ApiError.badRequest('Invoice already paid');
  if (inv.status === 'CANCELLED') throw ApiError.badRequest('Cancelled invoices cannot be paid');

  const paidAmount = data.amount !== undefined ? Number(data.amount) : Number(inv.grandTotal);

  await prisma.$transaction(async (tx) => {
    await tx.payment.create({
      data: {
        invoiceId: id,
        amount: paidAmount,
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
  await notifyCustomerUsers({
    customerId: result.customerId,
    warehouseId,
    type: 'INVOICE_PAID',
    title: 'Payment Received',
    body: `Payment of ₹${paidAmount.toFixed(2)} received for invoice (${result.invoiceNumber}).`,
    referenceId: id,
  });
  emitSyncEvent({ warehouseId, customerId: result.customerId, entity: 'INVOICE', action: 'PAID', recordId: id });
  return result;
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
      payments: { orderBy: { paidAt: 'desc' } },
      customer: true,
      warehouse: true,
    },
  });
  if (!inv) throw ApiError.notFound('Invoice not found');
  const [map, unitMap] = await Promise.all([
    buildDispatchInvMap(inv),
    buildUnitMapForInvoices(inv),
  ]);
  return toPublic(inv, map, unitMap);
}

module.exports = {
  getById,
  list,
  updateAdditionalCharges,
  markPaid,
  listForCustomer,
  getForCustomer,
  toPublic,
  extractPaymentMeta,
};