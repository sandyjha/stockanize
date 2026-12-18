const { nextDispatchId } = require("../utils/businessIds");
const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();
const ApiError = require('../utils/ApiError');
const { emitSyncEvent } = require('../realtime/socket');
const { notifyCustomerUsers } = require('./fcm.service');
const { notifyWarehouseActivity } = require('./warehouseNotification.service');
const { sendCustomerDispatchEmail } = require('./customerEmail.service');

async function nextInvoiceNumber(tx) {
  const year = new Date().getFullYear();
  const prefix = `INV-${year}-`;
  const client = tx || prisma;

  const latest = await client.invoice.findFirst({
    where: { invoiceNumber: { startsWith: prefix } },
    orderBy: { invoiceNumber: 'desc' },
    select: { invoiceNumber: true },
  });

  let maxSeq = 0;
  if (latest?.invoiceNumber) {
    const parsed = parseInt(latest.invoiceNumber.slice(prefix.length), 10);
    if (!Number.isNaN(parsed)) {
      maxSeq = parsed;
    }
  }

  return `${prefix}${String(maxSeq + 1).padStart(6, "0")}`;
}

async function buildWarehouseInvoiceSnapshot(txOrPrisma, warehouseId) {
  const wh = await txOrPrisma.warehouse.findUnique({
    where: { id: warehouseId },
    include: { profile: true },
  });
  const p = wh?.profile || {};
  const formattedAddress =
    [
      wh?.address || p.billingAddress || "",
      p.city || "",
      p.state || "",
      p.pincode ? `PIN: ${p.pincode}` : "",
    ]
      .filter(Boolean)
      .join(", ") || null;

  return {
    warehouseName: wh?.name || p.companyName || null,
    warehouseCompanyName: p.companyName || null,
    warehouseLogoUrl: wh?.logoUrl || null,
    warehouseAddress: formattedAddress,
    warehouseGstNumber: p.gstNumber || null,
    warehousePanNumber: p.panNumber || null,
    warehouseEmail: wh?.email || null,
    warehouseMobile: wh?.mobile || null,
  };
}

async function getProductUnitMap(warehouseId, productNames = []) {
  const map = new Map();
  const names = [...new Set(productNames.filter(Boolean))];
  if (!warehouseId || names.length === 0) return map;

  const masters = await prisma.productMaster.findMany({
    where: {
      warehouseId,
      isDeleted: false,
      name: { in: names },
    },
    select: { name: true, companyName: true, unit: true },
  });

  for (const pm of masters) {
    if (!pm.unit) continue;
    const nameKey = (pm.name || '').trim().toLowerCase();
    const compKey = (pm.companyName || '').trim().toLowerCase();
    if (compKey) map.set(`${nameKey}::${compKey}`, pm.unit);
    if (!map.has(nameKey)) map.set(nameKey, pm.unit);
  }
  return map;
}

function resolveItemUnit(item, unitMap = new Map()) {
  if (item?.inventory?.unit && String(item.inventory.unit).trim()) {
    return String(item.inventory.unit).trim();
  }
  const nameKey = (item.productName || '').trim().toLowerCase();
  const compKey = (item.inventory?.companyName || item.companyName || '').trim().toLowerCase();
  return (
    unitMap.get(`${nameKey}::${compKey}`) ||
    unitMap.get(nameKey) ||
    'CTN'
  );
}

function toPublic(d, unitMap = new Map()) {
  if (!d) return null;
  const mappedItems = d.items
    ? d.items.map((i) => {
        const unit = resolveItemUnit(i, unitMap);
        return {
          id: i.id,
          inventoryId: i.inventoryId,
          productName: i.productName,
          batchNumber: i.batchNumber,
          requestedQuantity: i.requestedQuantity,
          unit,
          inDate: i.inventory?.inDate || null,
          inventory: i.inventory ? { ...i.inventory, unit } : null,
          stockBusinessId: i.inventory?.businessId || i.stockBusinessId || null,
        };
      })
    : [];

  const sortedPayments = Array.isArray(d.invoice?.payments)
    ? [...d.invoice.payments].sort((a, b) => new Date(b.paidAt || 0) - new Date(a.paidAt || 0))
    : [];
  const latestInvPayment = sortedPayments[0] || null;
  const formattedInvoice = d.invoice
    ? {
        ...d.invoice,
        paidAt: d.invoice.paidAt || latestInvPayment?.paidAt || null,
        paymentMethod: d.invoice.paymentMethod || latestInvPayment?.method || null,
        paymentReference: d.invoice.paymentReference || latestInvPayment?.reference || null,
        paidAmount:
          latestInvPayment?.amount != null
            ? Number(latestInvPayment.amount)
            : d.invoice.status === 'PAID' && d.invoice.grandTotal != null
            ? Number(d.invoice.grandTotal)
            : null,
        payments: sortedPayments.map((p) => ({
          id: p.id,
          amount: Number(p.amount),
          method: p.method || null,
          reference: p.reference || null,
          paidAt: p.paidAt,
        })),
      }
    : null;

  return {
    id: d.id,
    businessId: d.businessId,
    warehouseId: d.warehouseId,
    customerId: d.customerId,
    customer: d.customer
      ? {
          id: d.customer.id,
          name: d.customer.businessName || d.customer.name || 'Customer',
          businessName: d.customer.businessName,
          contactPerson: d.customer.contactPerson,
          businessPhone: d.customer.businessPhone,
          phone: d.customer.businessPhone,
          email: d.customer.businessEmail,
          code: d.customer.code || null,
        }
      : null,
    dispatchLocation: d.dispatchLocation || null,
    status: d.status,
    requestedDispatchDate: d.requestedDispatchDate,
    customerInvoiceNumber: d.customerInvoiceNumber || null,
    dispatchInvoiceNumber: d.dispatchInvoiceNumber || null,
    invoiceNumber: formattedInvoice ? formattedInvoice.invoiceNumber : (d.customerInvoiceNumber || null),
    invoice: formattedInvoice,
    inDate: mappedItems[0]?.inDate || null,
    notes: d.notes,
    rejectionReason: d.rejectionReason,
    cancellationNote: d.cancellationNote,
    cancellationReason: d.cancellationNote,
    cancelledBy: d.cancelledBy || null,
    cancelledByRole: d.cancelledByRole || null,
    requestedAt: d.requestedAt,
    approvedAt: d.approvedAt,
    rejectedAt: d.rejectedAt,
    completedAt: d.completedAt,
    cancelledAt: d.cancelledAt,
    dispatchDate: d.dispatchDate,
    items: mappedItems,
    createdAt: d.createdAt,
    updatedAt: d.updatedAt,
  };
}

function dispatchInvNum(data) {
  return data.dispatchInvoiceNumber || data.dispatchInvoiceNo || null;
}

async function validateItems(warehouseId, customerId, items) {
  if (!Array.isArray(items) || items.length === 0) {
    throw ApiError.badRequest('At least one item is required');
  }
  const enriched = [];
  for (const it of items) {
    if (!it.requestedQuantity || Number(it.requestedQuantity) <= 0) {
      throw ApiError.badRequest('Requested quantity must be greater than 0');
    }
    const inv = await prisma.inventory.findFirst({
      where: { id: it.inventoryId, warehouseId, customerId, isDeleted: false },
    });
    if (!inv) {
      throw ApiError.badRequest(`Inventory not found or does not belong to customer: ${it.inventoryId}`);
    }
    if (inv.approvalStatus !== 'APPROVED') {
      throw ApiError.badRequest(
        `Stock batch "${inv.batchNumber}" (${inv.productName}) is ${inv.approvalStatus} and cannot be dispatched yet`
      );
    }
    if (inv.availableQuantity < it.requestedQuantity) {
      throw ApiError.badRequest(
        `Insufficient available quantity for product "${inv.productName}". Available: ${inv.availableQuantity}`
      );
    }
    enriched.push({ item: it, inventory: inv });
  }
  return enriched;
}

function requestedDate(data) {
  return data.requestedDispatchDate ? new Date(data.requestedDispatchDate) : null;
}

function invNum(data) {
  return data.customerInvoiceNumber || data.invoiceNumber || null;
}

function isBeforeRequestedDate(requested) {
  if (!requested) return true;
  const now = new Date();
  const req = new Date(requested);
  now.setHours(0, 0, 0, 0);
  req.setHours(0, 0, 0, 0);
  return now < req;
}

async function createByCustomer(customerId, warehouseId, data) {
  const enriched = await validateItems(warehouseId, customerId, data.items);
  const customer = await prisma.customer.findUnique({
    where: { id: customerId },
    select: { perCartonPerDayRate: true },
  });
  const lockedRate = customer?.perCartonPerDayRate != null ? Number(customer.perCartonPerDayRate) : 10;

  const created = await prisma.$transaction(async (tx) => {
    const businessId = await nextDispatchId(tx);
    const dr = await tx.dispatchRequest.create({
      data: {
        businessId,
        warehouseId,
        customerId,
        dispatchLocation: data.dispatchLocation || null,
        requestedDispatchDate: requestedDate(data),
        customerInvoiceNumber: invNum(data),
        dispatchInvoiceNumber: dispatchInvNum(data) || invNum(data),
        notes: data.notes || null,
        status: 'PENDING',
        createdBy: customerId,
        updatedBy: customerId,
      },
    });

    for (const { item, inventory } of enriched) {
      const reserved = await tx.inventory.updateMany({
        where: {
          id: inventory.id,
          warehouseId,
          customerId,
          isDeleted: false,
          approvalStatus: 'APPROVED',
          availableQuantity: { gte: item.requestedQuantity },
        },
        data: {
          availableQuantity: { decrement: item.requestedQuantity },
        },
      });

      if (reserved.count === 0) {
        throw ApiError.badRequest(
          `Insufficient available quantity for product "${inventory.productName}". Please refresh and try again.`
        );
      }

      await tx.dispatchRequestItem.create({
        data: {
          dispatchRequestId: dr.id,
          inventoryId: inventory.id,
          productName: inventory.productName,
          batchNumber: inventory.batchNumber,
          requestedQuantity: item.requestedQuantity,
          perCartonPerDayRate: lockedRate,
        },
      });
    }

    return dr;
  });

  const result = await getById(warehouseId, created.id);
  const totalQty = (result.items || []).reduce((s, it) => s + Number(it.requestedQuantity || 0), 0);
  const custLabel = result.customer?.businessName || 'Customer';
  const refLabel = result.businessId || created.id;
  await notifyWarehouseActivity({
    warehouseId,
    customerId,
    type: 'DISPATCH_CREATED',
    title: 'New Dispatch Request',
    body: `${custLabel} created dispatch request ${refLabel} (${totalQty} units across ${(result.items || []).length} item(s)).`,
    referenceId: created.id,
    emailSubject: `New Dispatch Request: ${refLabel}`,
    detailsRows: [
      ['Dispatch ID', refLabel],
      ['Items', String((result.items || []).length)],
      ['Total Qty', String(totalQty)],
      ['Requested Date', result.requestedDispatchDate ? new Date(result.requestedDispatchDate).toDateString() : 'Not set'],
      ['Notes', result.notes || '—'],
    ],
    actionPath: `/warehouse/dispatch/${created.id}`,
  });
  await sendCustomerDispatchEmail({
    customerId,
    warehouseId,
    eventType: 'CREATED',
    dispatch: result,
  });
  emitSyncEvent({ warehouseId, customerId, entity: 'DISPATCH', action: 'CREATED', recordId: created.id });
  emitSyncEvent({ warehouseId, customerId, entity: 'INVENTORY', action: 'UPDATED', recordId: created.id });
  return result;
}

async function updateByCustomer(customerId, warehouseId, id, data) {
  const existing = await prisma.dispatchRequest.findFirst({
    where: { id, warehouseId, customerId, isDeleted: false },
    include: { items: true },
  });
  if (!existing) throw ApiError.notFound('Dispatch request not found');
  if (['DISPATCHED', 'COMPLETED', 'CANCELLED', 'REJECTED'].includes(existing.status)) {
    throw ApiError.badRequest('This request cannot be edited');
  }
  if (!isBeforeRequestedDate(existing.requestedDispatchDate)) {
    throw ApiError.badRequest('Edit not allowed on or after the requested dispatch date');
  }

  const updates = {
    updatedBy: customerId,
    notes: data.notes !== undefined ? data.notes : existing.notes,
  };

  if (data.customerInvoiceNumber !== undefined || data.invoiceNumber !== undefined) {
    updates.customerInvoiceNumber = invNum(data);
  }
  if (data.dispatchInvoiceNumber !== undefined || data.dispatchInvoiceNo !== undefined) {
    updates.dispatchInvoiceNumber = dispatchInvNum(data);
  }
  const newReq = requestedDate(data);
  if (newReq) updates.requestedDispatchDate = newReq;

  if (data.items) {
    await prisma.$transaction(async (tx) => {
      for (const oldItem of existing.items) {
        await tx.inventory.update({
          where: { id: oldItem.inventoryId },
          data: { availableQuantity: { increment: oldItem.requestedQuantity } },
        });
      }

      await tx.dispatchRequestItem.deleteMany({ where: { dispatchRequestId: id } });

      for (const it of data.items) {
        const inv = await tx.inventory.findFirst({
          where: { id: it.inventoryId, warehouseId, customerId, isDeleted: false },
        });
        if (!inv) {
          throw ApiError.badRequest(`Inventory not found: ${it.inventoryId}`);
        }
        const reserved = await tx.inventory.updateMany({
          where: {
            id: inv.id,
            isDeleted: false,
            availableQuantity: { gte: it.requestedQuantity },
          },
          data: { availableQuantity: { decrement: it.requestedQuantity } },
        });
        if (reserved.count === 0) {
          throw ApiError.badRequest(`Insufficient available quantity for product "${inv.productName}"`);
        }

        await tx.dispatchRequestItem.create({
          data: {
            dispatchRequestId: id,
            inventoryId: inv.id,
            productName: inv.productName,
            batchNumber: inv.batchNumber,
            requestedQuantity: it.requestedQuantity,
          },
        });
      }
      await tx.dispatchRequest.update({ where: { id }, data: updates });
    });
  } else {
    await prisma.dispatchRequest.update({ where: { id }, data: updates });
  }

  const result = await getById(warehouseId, id);
  const totalQty = (result.items || []).reduce((s, it) => s + Number(it.requestedQuantity || 0), 0);
  const custLabel = result.customer?.businessName || 'Customer';
  const refLabel = result.businessId || id;
  await notifyWarehouseActivity({
    warehouseId,
    customerId,
    type: 'DISPATCH_UPDATED',
    title: 'Dispatch Request Updated',
    body: `${custLabel} updated dispatch request ${refLabel} (${totalQty} units).`,
    referenceId: id,
    emailSubject: `Dispatch Request Updated: ${refLabel}`,
    detailsRows: [
      ['Dispatch ID', refLabel],
      ['Items', String((result.items || []).length)],
      ['Total Qty', String(totalQty)],
      ['Requested Date', result.requestedDispatchDate ? new Date(result.requestedDispatchDate).toDateString() : 'Not set'],
      ['Notes', result.notes || '—'],
    ],
    actionPath: `/warehouse/dispatch/${id}`,
  });
  await sendCustomerDispatchEmail({
    customerId,
    warehouseId,
    eventType: 'UPDATED',
    dispatch: result,
  });
  emitSyncEvent({ warehouseId, customerId, entity: 'DISPATCH', action: 'UPDATED', recordId: id });
  return result;
}

async function cancelByCustomer(customerId, warehouseId, id, reason) {
  await prisma.$transaction(async (tx) => {
    const existing = await tx.dispatchRequest.findFirst({
      where: { id, warehouseId, customerId, isDeleted: false },
      include: { items: true },
    });
    if (!existing) throw ApiError.notFound('Dispatch request not found');
    if (existing.status !== 'PENDING') {
      throw ApiError.badRequest('Only PENDING requests can be cancelled by customer');
    }

    const locked = await tx.dispatchRequest.updateMany({
      where: { id, warehouseId, customerId, status: 'PENDING', isDeleted: false },
      data: {
        status: 'CANCELLED',
        cancellationNote: reason || null,
        cancelledBy: customerId,
        cancelledByRole: 'CUSTOMER',
        cancelledAt: new Date(),
        updatedBy: customerId,
      },
    });
    if (locked.count === 0) {
      throw ApiError.badRequest('Dispatch request status changed concurrently, please retry');
    }

    for (const it of existing.items) {
      await tx.inventory.update({
        where: { id: it.inventoryId },
        data: { availableQuantity: { increment: it.requestedQuantity } },
      });
    }
  });

  const result = await getById(warehouseId, id);
  const custLabel = result.customer?.businessName || 'Customer';
  const refLabel = result.businessId || id;
  await notifyWarehouseActivity({
    warehouseId,
    customerId,
    type: 'DISPATCH_CANCELLED',
    title: 'Dispatch Request Cancelled',
    body: reason
      ? `${custLabel} cancelled dispatch request ${refLabel}: ${reason}`
      : `${custLabel} cancelled dispatch request ${refLabel}.`,
    referenceId: id,
    emailSubject: `Dispatch Request Cancelled: ${refLabel}`,
    detailsRows: [
      ['Dispatch ID', refLabel],
      ['Status', 'CANCELLED'],
      ['Reason', reason || '—'],
    ],
    actionPath: `/warehouse/dispatch/${id}`,
  });
  await sendCustomerDispatchEmail({
    customerId,
    warehouseId,
    eventType: 'CANCELLED_BY_CUSTOMER',
    dispatch: result,
    reason,
  });
  emitSyncEvent({ warehouseId, customerId, entity: 'DISPATCH', action: 'CANCELLED', recordId: id });
  emitSyncEvent({ warehouseId, customerId, entity: 'INVENTORY', action: 'UPDATED', recordId: id });
  return result;
}

async function cancelByWarehouse(warehouseId, id, actor, reason) {
  const actorId = actor?.id || (typeof actor === "string" ? actor : null);

  await prisma.$transaction(async (tx) => {
    const existing = await tx.dispatchRequest.findFirst({
      where: { id, warehouseId, isDeleted: false },
      include: { items: true },
    });
    if (!existing) throw ApiError.notFound("Dispatch request not found");
    if (["DISPATCHED", "COMPLETED", "CANCELLED", "REJECTED"].includes(existing.status)) {
      throw ApiError.badRequest("Completed, dispatched, rejected, or already cancelled requests cannot be cancelled");
    }

    const updated = await tx.dispatchRequest.updateMany({
      where: { id, warehouseId, status: existing.status, isDeleted: false },
      data: {
        status: "CANCELLED",
        cancellationNote: reason || null,
        cancelledBy: actorId,
        cancelledByRole: "WAREHOUSE_ADMIN",
        cancelledAt: new Date(),
        updatedBy: actorId,
      },
    });
    if (updated.count === 0) {
      throw ApiError.badRequest("Dispatch request status changed concurrently, please retry");
    }

    if (["PENDING", "APPROVED"].includes(existing.status)) {
      for (const it of existing.items) {
        await tx.inventory.update({
          where: { id: it.inventoryId },
          data: { availableQuantity: { increment: it.requestedQuantity } },
        });
        if (existing.status === "APPROVED") {
          await tx.inventoryTransaction.create({
            data: {
              inventoryId: it.inventoryId,
              type: "ADJUSTMENT",
              quantity: it.requestedQuantity,
              reason: `Dispatch cancelled (${existing.businessId || existing.id})`,
              referenceId: existing.id,
              performedBy: actorId,
            },
          });
        }
      }
    }
  });

  const result = await getById(warehouseId, id);
  const label = result.businessId || id;
  await notifyCustomerUsers({
    customerId: result.customerId,
    warehouseId,
    type: 'DISPATCH_CANCELLED',
    title: 'Dispatch Cancelled',
    body: reason
      ? `Your dispatch request (${label}) has been cancelled by warehouse: ${reason}`
      : `Your dispatch request (${label}) has been cancelled by warehouse.`,
    referenceId: id,
  });
  await sendCustomerDispatchEmail({
    customerId: result.customerId,
    warehouseId,
    eventType: 'CANCELLED_BY_WAREHOUSE',
    dispatch: result,
    reason,
  });
  emitSyncEvent({ warehouseId, customerId: result.customerId, entity: 'DISPATCH', action: 'CANCELLED', recordId: id });
  emitSyncEvent({ warehouseId, customerId: result.customerId, entity: 'INVENTORY', action: 'UPDATED', recordId: id });
  return result;
}

async function approve(warehouseId, id, actor) {
  const actorId = actor?.id || (typeof actor === "string" ? actor : null);

  await prisma.$transaction(async (tx) => {
    const locked = await tx.dispatchRequest.updateMany({
      where: { id, warehouseId, status: "PENDING", isDeleted: false },
      data: {
        status: "APPROVED",
        approvedAt: new Date(),
        updatedBy: actorId,
      },
    });
    if (locked.count === 0) {
      const current = await tx.dispatchRequest.findFirst({
        where: { id, warehouseId, isDeleted: false },
        select: { status: true },
      });
      if (!current) throw ApiError.notFound("Dispatch request not found");
      throw ApiError.badRequest(`Cannot approve dispatch in ${current.status} status`);
    }

    const existing = await tx.dispatchRequest.findFirst({
      where: { id, warehouseId, isDeleted: false },
      include: { items: true },
    });

    for (const it of existing.items) {
      await tx.inventoryTransaction.create({
        data: {
          inventoryId: it.inventoryId,
          type: "DISPATCH",
          quantity: it.requestedQuantity,
          reason: `Dispatch approved (${existing.businessId || existing.id})`,
          referenceId: existing.id,
          performedBy: actorId,
        },
      });
    }
  });

  const result = await getById(warehouseId, id);
  const label = result.businessId || id;
  await notifyCustomerUsers({
    customerId: result.customerId,
    warehouseId,
    type: 'DISPATCH_APPROVED',
    title: 'Dispatch Approved',
    body: `Your dispatch request (${label}) has been approved.`,
    referenceId: id,
  });
  await sendCustomerDispatchEmail({
    customerId: result.customerId,
    warehouseId,
    eventType: 'APPROVED',
    dispatch: result,
  });
  emitSyncEvent({ warehouseId, customerId: result.customerId, entity: 'DISPATCH', action: 'APPROVED', recordId: id });
  return result;
}

async function reject(warehouseId, id, actor, reason) {
  const actorId = actor?.id || (typeof actor === 'string' ? actor : null);

  await prisma.$transaction(async (tx) => {
    const existing = await tx.dispatchRequest.findFirst({
      where: { id, warehouseId, isDeleted: false },
      include: { items: true },
    });
    if (!existing) throw ApiError.notFound('Dispatch request not found');
    if (existing.status !== 'PENDING') throw ApiError.badRequest('Only PENDING requests can be rejected');

    const locked = await tx.dispatchRequest.updateMany({
      where: { id, warehouseId, status: 'PENDING', isDeleted: false },
      data: {
        status: 'REJECTED',
        rejectionReason: reason || null,
        rejectedAt: new Date(),
        updatedBy: actorId,
      },
    });
    if (locked.count === 0) {
      throw ApiError.badRequest('Dispatch request status changed concurrently, please retry');
    }

    for (const it of existing.items) {
      await tx.inventory.update({
        where: { id: it.inventoryId },
        data: { availableQuantity: { increment: it.requestedQuantity } },
      });
    }
  });

  const result = await getById(warehouseId, id);
  const label = result.businessId || id;
  await notifyCustomerUsers({
    customerId: result.customerId,
    warehouseId,
    type: 'DISPATCH_REJECTED',
    title: 'Dispatch Rejected',
    body: reason
      ? `Your dispatch request (${label}) was rejected: ${reason}`
      : `Your dispatch request (${label}) was rejected.`,
    referenceId: id,
  });
  await sendCustomerDispatchEmail({
    customerId: result.customerId,
    warehouseId,
    eventType: 'REJECTED',
    dispatch: result,
    reason,
  });
  emitSyncEvent({ warehouseId, customerId: result.customerId, entity: 'DISPATCH', action: 'REJECTED', recordId: id });
  emitSyncEvent({ warehouseId, customerId: result.customerId, entity: 'INVENTORY', action: 'UPDATED', recordId: id });
  return result;
}

async function complete(warehouseId, id, actor, data = {}) {
  const actorId = actor?.id || (typeof actor === 'string' ? actor : null);
  const existing = await prisma.dispatchRequest.findFirst({
    where: { id, warehouseId, isDeleted: false },
    include: {
      items: { include: { inventory: true } },
      customer: { select: { perCartonPerDayRate: true } },
    },
  });
  if (!existing) throw ApiError.notFound('Dispatch request not found');
  if (existing.status !== 'APPROVED') {
    throw ApiError.badRequest('Only APPROVED dispatch requests can be marked completed');
  }

  const actualDispatchDate = data.dispatchDate ? new Date(data.dispatchDate) : new Date();
  const additionalCharges = Array.isArray(data.additionalCharges) ? data.additionalCharges : [];
  const gstPercent = Number(data.gstPercent != null ? data.gstPercent : 18);

  const customerRate = existing.customer?.perCartonPerDayRate != null
    ? Number(existing.customer.perCartonPerDayRate)
    : 10;

  const items = existing.items.map((it) => {
    const inDate = it.inventory?.inDate || it.inventory?.createdAt || existing.requestedAt || new Date();
    const diffMs = Math.max(0, actualDispatchDate.getTime() - new Date(inDate).getTime());
    const storageDays = Math.max(1, Math.ceil(diffMs / (1000 * 60 * 60 * 24)));
    const billableWeeks = Math.max(1, Math.ceil(storageDays / 7));
    const billableDays = billableWeeks * 7;

    const appliedRate = it.perCartonPerDayRate != null
      ? Number(it.perCartonPerDayRate)
      : (data.rate != null ? Number(data.rate) : customerRate);

    const subtotal = +(appliedRate * (it.requestedQuantity || 1) * billableWeeks).toFixed(2);

    return {
      productName: it.productName || 'Item',
      batchNumber: it.batchNumber || null,
      quantity: it.requestedQuantity || 1,
      inDate: new Date(inDate),
      dispatchDate: actualDispatchDate,
      storageDays,
      billableWeeks,
      billableDays,
      rate: appliedRate,
      subtotal: isNaN(subtotal) ? 0 : subtotal,
      stockBusinessId: it.inventory?.businessId || it.stockBusinessId || null,
      dispatchBusinessId: existing.businessId || null,
    };
  });

  const dayStart = new Date(actualDispatchDate);
  dayStart.setHours(0, 0, 0, 0);
  const dayEnd = new Date(actualDispatchDate);
  dayEnd.setHours(23, 59, 59, 999);

  let targetInvoiceNumber = null;
  let generatedInvoice = null;

  await prisma.$transaction(async (tx) => {
    let existingInv = await tx.invoice.findFirst({
      where: {
        warehouseId,
        customerId: existing.customerId,
        isDeleted: false,
        dispatchDate: { gte: dayStart, lte: dayEnd },
        status: 'UNPAID',
      },
      include: { items: true, additionalCharges: true },
    });

    const itemsSubtotal = +items.reduce((s, i) => s + i.subtotal, 0).toFixed(2);
    const addlTotal = +additionalCharges.reduce((s, c) => s + Number(c.amount || 0), 0).toFixed(2);

    if (existingInv) {
      targetInvoiceNumber = existingInv.invoiceNumber;
      for (const item of items) {
        await tx.invoiceItem.create({ data: { invoiceId: existingInv.id, ...item } });
      }
      const newItemsTotal = +(Number(existingInv.subtotal) + itemsSubtotal).toFixed(2);
      const newAddlTotal = +(Number(existingInv.additionalChargesTotal) + addlTotal).toFixed(2);
      for (const c of additionalCharges) {
        const normalizedName = (c.name || "Additional Charge").replace(/charege/i, "Charge").trim();
        const existingCharge = await tx.invoiceAdditionalCharge.findFirst({
          where: { invoiceId: existingInv.id, name: normalizedName },
        });
        if (existingCharge) {
          await tx.invoiceAdditionalCharge.update({
            where: { id: existingCharge.id },
            data: { amount: { increment: Number(c.amount || 0) } },
          });
        } else {
          await tx.invoiceAdditionalCharge.create({
            data: { invoiceId: existingInv.id, name: normalizedName, amount: Number(c.amount || 0) },
          });
        }
      }
      const gp = Number(existingInv.gstPercent);
      const taxable = +(newItemsTotal + newAddlTotal).toFixed(2);
      const gstAmount = +(taxable * (gp / 100)).toFixed(2);
      const grandTotal = +(taxable + gstAmount).toFixed(2);
      generatedInvoice = await tx.invoice.update({
        where: { id: existingInv.id },
        data: {
          subtotal: newItemsTotal,
          additionalChargesTotal: newAddlTotal,
          gstAmount,
          grandTotal,
          updatedBy: actorId,
        },
      });
    } else {
      const invoiceNumber = await nextInvoiceNumber(tx);
      targetInvoiceNumber = invoiceNumber;
      const taxable = +(itemsSubtotal + addlTotal).toFixed(2);
      const gstAmount = +(taxable * (gstPercent / 100)).toFixed(2);
      const grandTotal = +(taxable + gstAmount).toFixed(2);
      const snapshot = await buildWarehouseInvoiceSnapshot(tx, warehouseId);

      const inv = await tx.invoice.create({
        data: {
          invoiceNumber,
          warehouseId,
          customerId: existing.customerId,
          dispatchRequestId: existing.id,
          dispatchDate: actualDispatchDate,
          subtotal: itemsSubtotal,
          gstPercent,
          gstAmount,
          additionalChargesTotal: addlTotal,
          grandTotal,
          ...snapshot,
          status: 'UNPAID',
          createdBy: actorId,
          updatedBy: actorId,
        },
      });
      generatedInvoice = inv;
      for (const item of items) {
        await tx.invoiceItem.create({ data: { invoiceId: inv.id, ...item } });
      }
      for (const c of additionalCharges) {
        await tx.invoiceAdditionalCharge.create({ data: { invoiceId: inv.id, name: c.name, amount: c.amount } });
      }
    }

    await tx.dispatchRequest.update({
      where: { id },
      data: {
        status: 'DISPATCHED',
        completedAt: new Date(),
        dispatchDate: actualDispatchDate,
        customerInvoiceNumber: targetInvoiceNumber,
        updatedBy: actorId,
      },
    });
  });

  const result = await getById(warehouseId, id);
  const label = result.businessId || id;
  await notifyCustomerUsers({
    customerId: result.customerId,
    warehouseId,
    type: 'DISPATCH_DISPATCHED',
    title: 'Order Dispatched',
    body: `Your dispatch request (${label}) has been dispatched.`,
    referenceId: id,
  });
  if (generatedInvoice) {
    await notifyCustomerUsers({
      customerId: result.customerId,
      warehouseId,
      type: 'INVOICE_GENERATED',
      title: 'Invoice Generated',
      body: `Invoice (${generatedInvoice.invoiceNumber}) of ₹${Number(generatedInvoice.grandTotal).toFixed(2)} has been generated.`,
      referenceId: generatedInvoice.id,
    });
  }
  await sendCustomerDispatchEmail({
    customerId: result.customerId,
    warehouseId,
    eventType: 'DISPATCHED',
    dispatch: result,
    invoice: generatedInvoice,
  });
  emitSyncEvent({ warehouseId, customerId: result.customerId, entity: 'DISPATCH', action: 'DISPATCHED', recordId: id });
  emitSyncEvent({ warehouseId, customerId: result.customerId, entity: 'INVENTORY', action: 'UPDATED', recordId: id });
  emitSyncEvent({ warehouseId, customerId: result.customerId, entity: 'INVOICE', action: 'CREATED', recordId: generatedInvoice?.id || result.invoiceId || id });
  return result;
}

async function getById(warehouseId, id) {
  const d = await prisma.dispatchRequest.findFirst({
    where: { id, warehouseId, isDeleted: false },
    include: {
      items: { include: { inventory: true } },
      customer: true,
      invoice: { include: { payments: { orderBy: { paidAt: 'desc' }, take: 1 } } },
    },
  });
  if (!d) throw ApiError.notFound('Dispatch request not found');
  const unitMap = await getProductUnitMap(
    d.warehouseId,
    (d.items || []).map((i) => i.productName)
  );
  const pub = toPublic(d, unitMap);

  if (d.status === 'DISPATCHED' && (!pub.invoice || !pub.invoiceNumber) && d.dispatchDate) {
    const dayStart = new Date(Date.UTC(d.dispatchDate.getUTCFullYear(), d.dispatchDate.getUTCMonth(), d.dispatchDate.getUTCDate()));
    const dayEnd = new Date(dayStart.getTime() + 24 * 60 * 60 * 1000);
    const merged = await prisma.invoice.findFirst({
      where: {
        customerId: d.customerId,
        warehouseId,
        isDeleted: false,
        dispatchDate: { gte: dayStart, lt: dayEnd },
      },
      select: {
        id: true,
        invoiceNumber: true,
        status: true,
        grandTotal: true,
        paidAt: true,
        paymentReference: true,
        payments: {
          orderBy: { paidAt: 'desc' },
          take: 1,
          select: { id: true, amount: true, method: true, reference: true, paidAt: true },
        },
      },
      orderBy: { createdAt: 'desc' },
    });
    if (merged) {
      const latestMergedPay = merged.payments?.[0] || null;
      pub.invoice = {
        ...merged,
        paidAt: merged.paidAt || latestMergedPay?.paidAt || null,
        paymentMethod: latestMergedPay?.method || null,
        paymentReference: merged.paymentReference || latestMergedPay?.reference || null,
        paidAmount:
          latestMergedPay?.amount != null
            ? Number(latestMergedPay.amount)
            : merged.status === 'PAID' && merged.grandTotal != null
            ? Number(merged.grandTotal)
            : null,
      };
      pub.invoiceNumber = merged.invoiceNumber;
      pub.invoiceStatus = merged.status;
      pub.invoiceId = merged.id;
    }
  } else if (pub.invoice) {
    pub.invoiceNumber = pub.invoice.invoiceNumber;
    pub.invoiceStatus = pub.invoice.status;
    pub.invoiceId = pub.invoice.id;
  }

  return pub;
}

async function runBulkDispatchAction(warehouseId, ids, handler) {
  const uniqueIds = [...new Set((ids || []).filter(Boolean))];
  const metaRows = uniqueIds.length
    ? await prisma.dispatchRequest.findMany({
        where: { id: { in: uniqueIds }, warehouseId },
        select: { id: true, businessId: true },
      })
    : [];
  const refMap = new Map(metaRows.map((r) => [r.id, r.businessId || r.id]));

  const succeeded = [];
  const failed = [];

  for (const id of uniqueIds) {
    try {
      const updated = await handler(id);
      succeeded.push({
        id,
        businessId: updated?.businessId || refMap.get(id) || id,
      });
    } catch (err) {
      failed.push({
        id,
        businessId: refMap.get(id) || id,
        reason: err?.message || 'Operation failed',
      });
    }
  }

  return {
    total: uniqueIds.length,
    succeeded,
    failed,
    succeededCount: succeeded.length,
    failedCount: failed.length,
  };
}

async function bulkApprove(warehouseId, ids, actor) {
  return runBulkDispatchAction(warehouseId, ids, (id) => approve(warehouseId, id, actor));
}

async function bulkReject(warehouseId, ids, actor, reason) {
  return runBulkDispatchAction(warehouseId, ids, (id) => reject(warehouseId, id, actor, reason));
}

async function bulkApproveAndDispatch(warehouseId, ids, actor, data = {}) {
  const results = { total: ids.length, approved: 0, dispatched: 0, failed: 0, errors: [] };
  for (const id of ids) {
    try {
      const cur = await prisma.dispatchRequest.findFirst({ where: { id, warehouseId, isDeleted: false } });
      if (!cur) throw new Error('not found');
      if (cur.status === 'PENDING') {
        await approve(warehouseId, id, actor);
        results.approved++;
      }
      const cur2 = await prisma.dispatchRequest.findFirst({ where: { id } });
      if (cur2 && cur2.status === 'APPROVED') {
        await complete(warehouseId, id, actor, data);
        results.dispatched++;
      }
    } catch (err) {
      results.failed++;
      results.errors.push({ id, error: err.message });
    }
  }
  return results;
}

async function list(warehouseId, { where = {}, skip = 0, take = 50, orderBy } = {}) {
  const finalWhere = { ...where, warehouseId, isDeleted: false };
  const [items, total] = await Promise.all([
    prisma.dispatchRequest.findMany({
      where: finalWhere,
      skip,
      take,
      orderBy: orderBy || { createdAt: 'desc' },
      include: {
        items: { include: { inventory: true } },
        customer: true,
        invoice: { include: { payments: { orderBy: { paidAt: 'desc' }, take: 1 } } },
      },
    }),
    prisma.dispatchRequest.count({ where: finalWhere }),
  ]);
  const unitMap = await getProductUnitMap(
    warehouseId,
    items.flatMap((d) => (d.items || []).map((i) => i.productName))
  );
  return { items: items.map((d) => toPublic(d, unitMap)), total };
}

async function listForCustomer(customerId, { where = {}, skip = 0, take = 50, orderBy } = {}) {
  const finalWhere = { ...where, customerId, isDeleted: false };
  const [items, total] = await Promise.all([
    prisma.dispatchRequest.findMany({
      where: finalWhere,
      skip,
      take,
      orderBy: orderBy || { createdAt: 'desc' },
      include: {
        items: { include: { inventory: true } },
        invoice: { include: { payments: { orderBy: { paidAt: 'desc' }, take: 1 } } },
      },
    }),
    prisma.dispatchRequest.count({ where: finalWhere }),
  ]);
  const warehouseIds = [...new Set(items.map((d) => d.warehouseId).filter(Boolean))];
  const unitMap = new Map();
  for (const wId of warehouseIds) {
    const subMap = await getProductUnitMap(
      wId,
      items.filter((d) => d.warehouseId === wId).flatMap((d) => (d.items || []).map((i) => i.productName))
    );
    for (const [k, v] of subMap.entries()) unitMap.set(k, v);
  }
  return { items: items.map((d) => toPublic(d, unitMap)), total };
}

async function getCustomerDispatchesGrouped(customerId, { tab, page = 1, limit = 50 } = {}) {
  const skip = (Math.max(1, page) - 1) * limit;
  const ongoingStatuses = ['PENDING', 'APPROVED'];
  const pastStatuses = ['DISPATCHED', 'COMPLETED', 'CANCELLED', 'REJECTED'];

  const include = {
    items: { include: { inventory: true } },
    invoice: { include: { payments: { orderBy: { paidAt: 'desc' }, take: 1 } } },
  };

  const buildMergedUnitMap = async (dispatches) => {
    const warehouseIds = [...new Set(dispatches.map((d) => d.warehouseId).filter(Boolean))];
    const unitMap = new Map();
    for (const wId of warehouseIds) {
      const subMap = await getProductUnitMap(
        wId,
        dispatches.filter((d) => d.warehouseId === wId).flatMap((d) => (d.items || []).map((i) => i.productName))
      );
      for (const [k, v] of subMap.entries()) unitMap.set(k, v);
    }
    return unitMap;
  };

  if (tab === 'ongoing') {
    const where = { customerId, isDeleted: false, status: { in: ongoingStatuses } };
    const [items, total] = await Promise.all([
      prisma.dispatchRequest.findMany({ where, skip, take: limit, orderBy: { createdAt: 'desc' }, include }),
      prisma.dispatchRequest.count({ where }),
    ]);
    const unitMap = await buildMergedUnitMap(items);
    return { ongoing: items.map((d) => toPublic(d, unitMap)), total };
  }

  if (tab === 'past') {
    const where = { customerId, isDeleted: false, status: { in: pastStatuses } };
    const [items, total] = await Promise.all([
      prisma.dispatchRequest.findMany({ where, skip, take: limit, orderBy: { createdAt: 'desc' }, include }),
      prisma.dispatchRequest.count({ where }),
    ]);
    const unitMap = await buildMergedUnitMap(items);
    return { past: items.map((d) => toPublic(d, unitMap)), total };
  }

  const [ongoingItems, pastItems] = await Promise.all([
    prisma.dispatchRequest.findMany({
      where: { customerId, isDeleted: false, status: { in: ongoingStatuses } },
      take: limit,
      orderBy: { createdAt: 'desc' },
      include,
    }),
    prisma.dispatchRequest.findMany({
      where: { customerId, isDeleted: false, status: { in: pastStatuses } },
      take: limit,
      orderBy: { createdAt: 'desc' },
      include,
    }),
  ]);

  const unitMap = await buildMergedUnitMap([...ongoingItems, ...pastItems]);

  return {
    ongoing: ongoingItems.map((d) => toPublic(d, unitMap)),
    past: pastItems.map((d) => toPublic(d, unitMap)),
  };
}

module.exports = {
  createByCustomer,
  updateByCustomer,
  cancelByCustomer,
  cancelByWarehouse,
  approve,
  reject,
  bulkApprove,
  bulkReject,
  complete,
  getById,
  list,
  listForCustomer,
  getCustomerDispatchesGrouped,
  bulkApproveAndDispatch,
};