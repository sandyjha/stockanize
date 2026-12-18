const prisma = require('../config/prisma');
const ApiError = require('../utils/ApiError');
const { nextInventoryId } = require('../utils/businessIds');
const { sendEmail } = require('./mailer.service');
const { notifyCustomerUsers } = require('./fcm.service');
const { emitSyncEvent } = require('../realtime/socket');
const { buildTabularBuffer, parseTabularUpload } = require('../utils/tabularImportExport');
const {
  notifyWarehouseActivity,
  listNotificationsForUser,
  markNotificationsRead,
} = require('./warehouseNotification.service');

const STOCK_IMPORT_COLUMNS = [
  { key: 'customerEmail', label: 'customerEmail', aliases: ['email', 'businessemail', 'clientemail'], required: false },
  { key: 'customerName', label: 'customerName', aliases: ['customer', 'businessname', 'clientname', 'client'], required: false },
  { key: 'productName', label: 'productName', aliases: ['product', 'itemname', 'name'], required: true },
  { key: 'companyName', label: 'companyName', aliases: ['company', 'brand'], required: false },
  { key: 'batchNumber', label: 'batchNumber', aliases: ['batch', 'batchno', 'lotnumber', 'lot'], required: true },
  { key: 'cartonQuantity', label: 'cartonQuantity', aliases: ['quantity', 'qty', 'cartons', 'totalquantity'], required: true },
  { key: 'unit', label: 'unit', aliases: ['uom', 'quantityunit', 'qtyunit'], required: false },
  { key: 'inDate', label: 'inDate', aliases: ['inwarddate', 'date', 'receiveddate'], required: true },
];

const STOCK_TEMPLATE_COLUMNS = [
  { key: 'customerEmail', header: 'customerEmail' },
  { key: 'customerName', header: 'customerName' },
  { key: 'productName', header: 'productName' },
  { key: 'companyName', header: 'companyName' },
  { key: 'batchNumber', header: 'batchNumber' },
  { key: 'cartonQuantity', header: 'cartonQuantity' },
  { key: 'unit', header: 'unit' },
  { key: 'inDate', header: 'inDate' },
];

function parseImportDate(rawVal) {
  const s = String(rawVal || '').trim();
  if (!s) return null;
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) {
    const d = new Date(`${s}T00:00:00.000Z`);
    return Number.isNaN(d.getTime()) ? null : d;
  }
  const dmy = s.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{2,4})$/);
  if (dmy) {
    const day = Number(dmy[1]);
    const month = Number(dmy[2]);
    let year = Number(dmy[3]);
    if (year < 100) year += 2000;
    if (month >= 1 && month <= 12 && day >= 1 && day <= 31) {
      const d = new Date(Date.UTC(year, month - 1, day));
      if (d.getUTCFullYear() === year && d.getUTCMonth() === month - 1 && d.getUTCDate() === day) {
        return d;
      }
    }
    return null;
  }
  if (/^\d+(\.\d+)?$/.test(s)) {
    const serial = Number(s);
    if (serial >= 20000 && serial <= 80000) {
      const utcDays = Math.floor(serial - 25569);
      const d = new Date(utcDays * 86400 * 1000);
      return Number.isNaN(d.getTime()) ? null : d;
    }
    return null;
  }
  const d = new Date(s);
  return Number.isNaN(d.getTime()) ? null : d;
}

const INVENTORY_EXPORT_COLUMNS = [
  { key: 'stockId', header: 'Stock ID' },
  { key: 'batchNumber', header: 'Batch Number' },
  { key: 'productName', header: 'Product Name' },
  { key: 'companyName', header: 'Company Name' },
  { key: 'customerName', header: 'Customer' },
  { key: 'ratePerCartonPerWeek', header: 'Rate / Carton / Week' },
  { key: 'unit', header: 'Unit' },
  { key: 'totalQuantity', header: 'Total Quantity' },
  { key: 'availableQuantity', header: 'Available Quantity' },
  { key: 'ongoingRequestedQuantity', header: 'Pending Dispatch Qty' },
  { key: 'dispatchedQuantity', header: 'Dispatched Quantity' },
  { key: 'approvalStatus', header: 'Approval Status' },
  { key: 'inDate', header: 'In Date' },
];

function resolveUnit(inv, unitMap = new Map()) {
  if (inv?.unit && String(inv.unit).trim()) {
    return String(inv.unit).trim();
  }
  const nameKey = (inv.productName || '').trim().toLowerCase();
  const compKey = (inv.companyName || '').trim().toLowerCase();
  return (
    unitMap.get(`${nameKey}::${compKey}`) ||
    unitMap.get(nameKey) ||
    'CTN'
  );
}

async function getProductUnitMap(warehouseId, items) {
  const map = new Map();
  if (!warehouseId || !items || items.length === 0) return map;

  const productNames = [...new Set(items.map((i) => i.productName).filter(Boolean))];
  if (productNames.length === 0) return map;

  const masters = await prisma.productMaster.findMany({
    where: {
      warehouseId,
      isDeleted: false,
      name: { in: productNames },
    },
    select: { name: true, companyName: true, unit: true },
  });

  for (const pm of masters) {
    if (!pm.unit) continue;
    const nameKey = (pm.name || '').trim().toLowerCase();
    const compKey = (pm.companyName || '').trim().toLowerCase();
    if (compKey) {
      map.set(`${nameKey}::${compKey}`, pm.unit);
    }
    if (!map.has(nameKey)) {
      map.set(nameKey, pm.unit);
    }
  }
  return map;
}

function toPublic(inv, customerMap = new Map(), ongoingMap = new Map(), unitMap = new Map()) {
  if (!inv) return null;
  const cust = inv.customer || (inv.customerId ? customerMap.get(inv.customerId) : null);
  const ongoingRequestedQuantity = ongoingMap.get(inv.id) || 0;
  const dispatchedQuantity = Math.max(
    0,
    (inv.cartonQuantity || 0) - (inv.availableQuantity || 0) - ongoingRequestedQuantity
  );

  return {
    id: inv.id,
    businessId: inv.businessId,
    inventoryId: inv.businessId,
    warehouseId: inv.warehouseId,
    customerId: inv.customerId,
    warehouseName: inv.warehouse?.name || undefined,
    customerName: cust?.businessName || undefined,
    perCartonPerDayRate:
      cust?.perCartonPerDayRate != null ? Number(cust.perCartonPerDayRate) : null,
    productName: inv.productName,
    companyName: inv.companyName,
    batchNumber: inv.batchNumber,
    unit: resolveUnit(inv, unitMap),
    cartonQuantity: inv.cartonQuantity,
    availableQuantity: inv.availableQuantity,
    ongoingRequestedQuantity,
    dispatchedQuantity,
    inDate: inv.inDate,
    approvalStatus: inv.approvalStatus,
    approvedBy: inv.approvedBy,
    approvedAt: inv.approvedAt,
    rejectedBy: inv.rejectedBy,
    rejectedAt: inv.rejectedAt,
    rejectionReason: inv.rejectionReason,
    createdAt: inv.createdAt,
    updatedAt: inv.updatedAt,
  };
}

async function getOngoingRequestedMap(inventoryIds) {
  const map = new Map();
  if (!inventoryIds || inventoryIds.length === 0) return map;

  const grouped = await prisma.dispatchRequestItem.groupBy({
    by: ['inventoryId'],
    where: {
      inventoryId: { in: inventoryIds },
      dispatchRequest: {
        isDeleted: false,
        status: 'PENDING',
      },
    },
    _sum: {
      requestedQuantity: true,
    },
  });

  for (const row of grouped) {
    map.set(row.inventoryId, Number(row._sum.requestedQuantity || 0));
  }
  return map;
}

async function assertCustomerBelongs(warehouseId, customerId) {
  if (!customerId) return;
  const c = await prisma.customer.findFirst({
    where: { id: customerId, warehouseId, isDeleted: false },
  });
  if (!c) throw ApiError.badRequest('Invalid customerId (does not belong to this warehouse)');
}

async function notifyPendingStockCustomer(inv, unitLabel, { isUpdated = false } = {}) {
  if (isUpdated) {
    await prisma.notification.deleteMany({
      where: { referenceId: inv.id, type: 'STOCK_ADDED_APPROVAL' },
    });
  }

  if (!inv.customerId) {
    if (isUpdated) {
      emitSyncEvent({
        warehouseId: inv.warehouseId,
        entity: 'NOTIFICATION',
        action: 'UPDATED',
        recordId: inv.id,
      });
    }
    return;
  }

  const customer = await prisma.customer.findUnique({
    where: { id: inv.customerId },
    include: { warehouse: { select: { name: true } } },
  });
  const whName = customer?.warehouse?.name || 'warehouse';

  await notifyCustomerUsers({
    customerId: inv.customerId,
    warehouseId: inv.warehouseId,
    type: 'STOCK_ADDED_APPROVAL',
    title: isUpdated ? 'Stock Updated — Approval Required' : 'New Stock Approval Required',
    body: isUpdated
      ? `${inv.cartonQuantity} ${unitLabel} of ${inv.productName} (Batch: ${inv.batchNumber}) was updated by ${whName}. Please review & approve the updated details.`
      : `${inv.cartonQuantity} ${unitLabel} of ${inv.productName} (Batch: ${inv.batchNumber}) added by ${whName}. Tap to review & approve.`,
    referenceId: inv.id,
  });

  emitSyncEvent({
    warehouseId: inv.warehouseId,
    customerId: inv.customerId,
    entity: 'NOTIFICATION',
    action: isUpdated ? 'UPDATED' : 'CREATED',
    recordId: inv.id,
  });

  if (customer && customer.businessEmail) {
    const subject = isUpdated
      ? `Updated Stock Approval Required at ${whName}`
      : `Approval Required: New stock added at ${customer.warehouse?.name || 'your warehouse'}`;
    const heading = isUpdated ? 'Stock Entry Updated — Pending Your Approval' : 'New Stock Pending Your Approval';
    const intro = isUpdated
      ? `Your pending stock entry at <strong>${whName}</strong> was updated and replaces any previous approval request. Please review the updated details below before approving.`
      : `New stock has been added to your account at <strong>${customer.warehouse?.name || ''}</strong> and is awaiting your approval before going live.`;
    const html = `
      <div style="font-family:Arial,sans-serif;max-width:640px;margin:0 auto;color:#111">
        <h2>${heading}</h2>
        <p>Dear ${customer.contactPerson || customer.businessName},</p>
        <p>${intro}</p>
        <table style="border-collapse:collapse;margin-top:12px">
          <tr><td style="padding:6px 12px;border:1px solid #ddd"><strong>Stock ID</strong></td><td style="padding:6px 12px;border:1px solid #ddd">${inv.businessId}</td></tr>
          <tr><td style="padding:6px 12px;border:1px solid #ddd"><strong>Product</strong></td><td style="padding:6px 12px;border:1px solid #ddd">${inv.productName}</td></tr>
          <tr><td style="padding:6px 12px;border:1px solid #ddd"><strong>Company</strong></td><td style="padding:6px 12px;border:1px solid #ddd">${inv.companyName}</td></tr>
          <tr><td style="padding:6px 12px;border:1px solid #ddd"><strong>Batch #</strong></td><td style="padding:6px 12px;border:1px solid #ddd">${inv.batchNumber}</td></tr>
          <tr><td style="padding:6px 12px;border:1px solid #ddd"><strong>Quantity</strong></td><td style="padding:6px 12px;border:1px solid #ddd">${inv.cartonQuantity} ${unitLabel}</td></tr>
          <tr><td style="padding:6px 12px;border:1px solid #ddd"><strong>In Date</strong></td><td style="padding:6px 12px;border:1px solid #ddd">${new Date(inv.inDate).toDateString()}</td></tr>
        </table>
        <p style="margin-top:16px">Please open your Stockanize Client App to approve or reject this entry.</p>
        <p style="margin-top:16px">Regards,<br/>${whName}</p>
      </div>`;
    sendEmail({
      to: customer.businessEmail,
      subject,
      html,
      text: `Stock ${inv.businessId}${isUpdated ? ' (Updated)' : ''}: ${inv.productName} (${inv.cartonQuantity} ${unitLabel}) is pending your approval.`,
    }).catch((e) => console.error('[Inventory] customer email failed:', e.message));
  }
}

async function create(warehouseId, data, actor) {
  await assertCustomerBelongs(warehouseId, data.customerId);
  const inv = await prisma.$transaction(async (tx) => {
    const businessId = await nextInventoryId(tx);
    const created = await tx.inventory.create({
      data: {
        businessId,
        warehouseId,
        customerId: data.customerId || null,
        productName: data.productName,
        companyName: data.companyName,
        batchNumber: data.batchNumber,
        unit: data.unit ? String(data.unit).trim() : null,
        cartonQuantity: data.cartonQuantity,
        availableQuantity: 0,
        approvalStatus: 'PENDING_APPROVAL',
        inDate: data.inDate,
        createdBy: actor ? actor.id : null,
        updatedBy: actor ? actor.id : null,
      },
    });
    await tx.inventoryTransaction.create({
      data: {
        inventoryId: created.id,
        type: 'INITIAL',
        quantity: data.cartonQuantity,
        reason: 'Initial stock (Pending customer approval)',
        performedBy: actor ? actor.id : null,
      },
    });
    return created;
  });

  const unitMap = await getProductUnitMap(warehouseId, [inv]);
  const unitLabel = resolveUnit(inv, unitMap);

  if (inv.customerId) {
    try {
      await notifyPendingStockCustomer(inv, unitLabel, { isUpdated: false });
    } catch (e) {
      console.error('[Inventory] notify failed:', e.message);
    }
  }
  emitSyncEvent({
    warehouseId,
    customerId: inv.customerId,
    entity: 'INVENTORY',
    action: 'CREATED',
    recordId: inv.id,
  });
  return toPublic(inv, new Map(), new Map(), unitMap);
}

async function update(warehouseId, id, data, actor) {
  const existing = await prisma.inventory.findFirst({
    where: { id, warehouseId, isDeleted: false },
  });
  if (!existing) throw ApiError.notFound('Inventory not found');
  if (existing.approvalStatus !== 'PENDING_APPROVAL') {
    throw ApiError.badRequest(
      `Only pending approval stock can be edited (current status: ${existing.approvalStatus})`
    );
  }
  if (data.customerId !== undefined) await assertCustomerBelongs(warehouseId, data.customerId);

  const actorId = actor ? actor.id : null;
  const updateData = { updatedBy: actorId };
  if (data.productName !== undefined) updateData.productName = data.productName;
  if (data.companyName !== undefined) updateData.companyName = data.companyName;
  if (data.batchNumber !== undefined) updateData.batchNumber = data.batchNumber;
  if (data.unit !== undefined) updateData.unit = data.unit ? String(data.unit).trim() : null;
  if (data.inDate !== undefined) updateData.inDate = data.inDate;
  if (data.customerId !== undefined) updateData.customerId = data.customerId || null;
  if (data.cartonQuantity !== undefined) {
    updateData.cartonQuantity = data.cartonQuantity;
    updateData.availableQuantity = 0;
  }

  const updated = await prisma.$transaction(async (tx) => {
    const upd = await tx.inventory.update({
      where: { id },
      data: updateData,
    });
    if (data.cartonQuantity !== undefined && data.cartonQuantity !== existing.cartonQuantity) {
      await tx.inventoryTransaction.updateMany({
        where: { inventoryId: id, type: 'INITIAL' },
        data: { quantity: data.cartonQuantity, reason: 'Initial stock updated (Pending customer approval)' },
      });
    }
    return upd;
  });

  const [ongoingMap, unitMap] = await Promise.all([
    getOngoingRequestedMap([id]),
    getProductUnitMap(warehouseId, [updated]),
  ]);
  const unitLabel = resolveUnit(updated, unitMap);

  try {
    await notifyPendingStockCustomer(updated, unitLabel, { isUpdated: true });
  } catch (e) {
    console.error('[Inventory] update notify failed:', e.message);
  }

  emitSyncEvent({
    warehouseId,
    customerId: updated.customerId,
    entity: 'INVENTORY',
    action: 'UPDATED',
    recordId: updated.id,
  });
  return toPublic(updated, new Map(), ongoingMap, unitMap);
}

async function adjust(warehouseId, id, quantity, type, reason, actor) {
  const existing = await prisma.inventory.findFirst({
    where: { id, warehouseId, isDeleted: false },
  });

  if (!existing) throw ApiError.notFound('Inventory not found');
  throw ApiError.badRequest(
    existing.approvalStatus === 'APPROVED'
      ? 'Approved stock cannot be changed once approved by customer'
      : `Cannot adjust stock while status is ${existing.approvalStatus}`
  );
  if (quantity <= 0) throw ApiError.badRequest('Quantity must be greater than 0');

  const newQty =
    type === 'INCREASE'
      ? existing.availableQuantity + quantity
      : existing.availableQuantity - quantity;

  if (newQty < 0) throw ApiError.badRequest('Insufficient available quantity');

  const newCartonQuantity =
    type === 'INCREASE'
      ? existing.cartonQuantity + quantity
      : existing.cartonQuantity - quantity;

  if (newCartonQuantity < 0) throw ApiError.badRequest('Insufficient total quantity');

  const updated = await prisma.$transaction(async (tx) => {
    const upd = await tx.inventory.update({
      where: { id },
      data: {
        cartonQuantity: newCartonQuantity,
        availableQuantity: newQty,
        updatedBy: actor ? actor.id : null,
      },
    });

    await tx.inventoryTransaction.create({
      data: {
        inventoryId: id,
        type,
        quantity,
        reason: reason || null,
        performedBy: actor ? actor.id : null,
      },
    });

    return upd;
  });

  const [ongoingMap, unitMap] = await Promise.all([
    getOngoingRequestedMap([id]),
    getProductUnitMap(warehouseId, [updated]),
  ]);
  emitSyncEvent({
    warehouseId,
    customerId: updated.customerId,
    entity: 'INVENTORY',
    action: 'ADJUSTED',
    recordId: updated.id,
  });
  return toPublic(updated, new Map(), ongoingMap, unitMap);
}

async function softDelete(warehouseId, id, actor) {
  const existing = await prisma.inventory.findFirst({ where: { id, warehouseId, isDeleted: false } });
  if (!existing) throw ApiError.notFound('Inventory not found');
  if (existing.approvalStatus === 'APPROVED') {
    throw ApiError.badRequest('Approved stock cannot be deleted once approved by customer');
  }
  await prisma.inventory.update({
    where: { id },
    data: {
      isDeleted: true,
      deletedAt: new Date(),
      updatedBy: actor ? actor.id : null,
    },
  });
  emitSyncEvent({
    warehouseId,
    customerId: existing.customerId,
    entity: 'INVENTORY',
    action: 'DELETED',
    recordId: id,
  });
  return { id, deleted: true };
}

async function list(warehouseId, { where, skip, take, orderBy }) {
  const finalWhere = { ...where, warehouseId, isDeleted: false };
  const [items, total] = await Promise.all([
    prisma.inventory.findMany({ where: finalWhere, skip, take, orderBy }),
    prisma.inventory.count({ where: finalWhere }),
  ]);

  const customerIds = [...new Set(items.map((i) => i.customerId).filter(Boolean))];
  const inventoryIds = items.map((i) => i.id);

  const [customers, ongoingMap, unitMap] = await Promise.all([
    customerIds.length > 0
      ? prisma.customer.findMany({
          where: { id: { in: customerIds } },
          select: { id: true, businessName: true, perCartonPerDayRate: true },
        })
      : Promise.resolve([]),
    getOngoingRequestedMap(inventoryIds),
    getProductUnitMap(warehouseId, items),
  ]);

  const customerMap = new Map();
  for (const c of customers) customerMap.set(c.id, c);

  return {
    items: items.map((i) => toPublic(i, customerMap, ongoingMap, unitMap)),
    total,
  };
}

async function getById(warehouseId, id) {
  const inv = await prisma.inventory.findFirst({
    where: { id, warehouseId, isDeleted: false },
    include: { transactions: { orderBy: { createdAt: 'desc' } } },
  });
  if (!inv) throw ApiError.notFound('Inventory not found');

  const uuidRegex = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i;
  const dispatchIds = [
    ...new Set(
      inv.transactions
        .map((t) => (t.referenceId ? t.referenceId : (t.reason?.match(uuidRegex) || [])[0]))
        .filter(Boolean)
    ),
  ];

  let dispatchMap = {};
  if (dispatchIds.length > 0) {
    const dispatches = await prisma.dispatchRequest.findMany({
      where: { id: { in: dispatchIds } },
      select: { id: true, businessId: true },
    });
    dispatchMap = Object.fromEntries(dispatches.map((d) => [d.id, d.businessId]));
  }

  const enrichedTransactions = inv.transactions.map((t) => {
    const matchedUuid = t.referenceId || (t.reason?.match(uuidRegex) || [])[0];
    const bId = matchedUuid ? dispatchMap[matchedUuid] : null;
    let reason = t.reason;
    if (bId && reason) {
      reason = reason.replace(uuidRegex, bId);
    }
    return {
      ...t,
      dispatchBusinessId: bId || null,
      reason,
    };
  });

  const [ongoingMap, unitMap] = await Promise.all([
    getOngoingRequestedMap([id]),
    getProductUnitMap(warehouseId, [inv]),
  ]);
  return { ...toPublic(inv, new Map(), ongoingMap, unitMap), transactions: enrichedTransactions };
}

// ================= CLIENT APPROVAL WORKFLOW =================

async function listPendingForCustomer(customerId) {
  const items = await prisma.inventory.findMany({
    where: {
      customerId,
      approvalStatus: 'PENDING_APPROVAL',
      isDeleted: false,
    },
    include: {
      warehouse: { select: { id: true, name: true } },
    },
    orderBy: { createdAt: 'desc' },
  });
  const ongoingMap = await getOngoingRequestedMap(items.map((i) => i.id));
  const warehouseIds = [...new Set(items.map((i) => i.warehouseId).filter(Boolean))];
  const unitMap = new Map();
  for (const wId of warehouseIds) {
    const wItems = items.filter((i) => i.warehouseId === wId);
    const subMap = await getProductUnitMap(wId, wItems);
    for (const [k, v] of subMap.entries()) unitMap.set(k, v);
  }
  return items.map((i) => toPublic(i, new Map(), ongoingMap, unitMap));
}

async function approveByCustomer(customerId, id, actor) {
  const updated = await prisma.$transaction(async (tx) => {
    const inv = await tx.inventory.findFirst({
      where: { id, customerId, isDeleted: false },
    });
    if (!inv) throw ApiError.notFound('Stock entry not found');
    if (inv.approvalStatus !== 'PENDING_APPROVAL') {
      throw ApiError.badRequest(`Stock is already ${inv.approvalStatus}`);
    }

    const approved = await tx.inventory.update({
      where: { id },
      data: {
        approvalStatus: 'APPROVED',
        availableQuantity: inv.cartonQuantity,
        approvedBy: actor ? actor.id : null,
        approvedAt: new Date(),
        updatedBy: actor ? actor.id : null,
      },
    });

    await tx.inventoryTransaction.create({
      data: {
        inventoryId: inv.id,
        type: 'INCREASE',
        quantity: inv.cartonQuantity,
        reason: 'Stock approved by customer',
        performedBy: actor ? actor.id : null,
      },
    });

    return approved;
  });
  const unitMap = await getProductUnitMap(updated.warehouseId, [updated]);
  const unitLabel = resolveUnit(updated, unitMap);
  const cust = await prisma.customer.findUnique({
    where: { id: customerId },
    select: { businessName: true },
  });
  const custLabel = cust?.businessName || 'Customer';
  await notifyWarehouseActivity({
    warehouseId: updated.warehouseId,
    customerId,
    type: 'STOCK_APPROVED',
    title: 'Stock Approved by Customer',
    body: `${custLabel} approved ${updated.cartonQuantity} ${unitLabel} of ${updated.productName} (${updated.businessId || updated.batchNumber}).`,
    referenceId: updated.id,
    emailSubject: `Stock Approved: ${updated.productName} (${updated.businessId || updated.batchNumber})`,
    detailsRows: [
      ['Stock ID', updated.businessId || updated.id],
      ['Product', updated.productName],
      ['Company', updated.companyName],
      ['Batch #', updated.batchNumber],
      ['Quantity', `${updated.cartonQuantity} ${unitLabel}`],
      ['Status', 'APPROVED'],
    ],
    actionPath: '/warehouse/inventory',
  });
  emitSyncEvent({
    warehouseId: updated.warehouseId,
    customerId,
    entity: 'INVENTORY',
    action: 'APPROVED',
    recordId: updated.id,
  });
  return toPublic(updated, new Map(), new Map(), unitMap);
}

async function rejectByCustomer(customerId, id, rejectionReason, actor) {
  const inv = await prisma.inventory.findFirst({
    where: { id, customerId, isDeleted: false },
  });
  if (!inv) throw ApiError.notFound('Stock entry not found');
  if (inv.approvalStatus !== 'PENDING_APPROVAL') {
    throw ApiError.badRequest(`Stock is already ${inv.approvalStatus}`);
  }

  const finalReason = rejectionReason || 'Rejected by customer';
  const rejected = await prisma.inventory.update({
    where: { id },
    data: {
      approvalStatus: 'REJECTED',
      rejectionReason: finalReason,
      rejectedBy: actor ? actor.id : null,
      rejectedAt: new Date(),
      updatedBy: actor ? actor.id : null,
    },
  });
  const unitMap = await getProductUnitMap(rejected.warehouseId, [rejected]);
  const unitLabel = resolveUnit(rejected, unitMap);
  const cust = await prisma.customer.findUnique({
    where: { id: customerId },
    select: { businessName: true },
  });
  const custLabel = cust?.businessName || 'Customer';
  await notifyWarehouseActivity({
    warehouseId: rejected.warehouseId,
    customerId,
    type: 'STOCK_REJECTED',
    title: 'Stock Rejected by Customer',
    body: `${custLabel} rejected ${rejected.productName} (${rejected.businessId || rejected.batchNumber}): ${finalReason}`,
    referenceId: rejected.id,
    emailSubject: `Stock Rejected: ${rejected.productName} (${rejected.businessId || rejected.batchNumber})`,
    detailsRows: [
      ['Stock ID', rejected.businessId || rejected.id],
      ['Product', rejected.productName],
      ['Company', rejected.companyName],
      ['Batch #', rejected.batchNumber],
      ['Quantity', `${rejected.cartonQuantity} ${unitLabel}`],
      ['Status', 'REJECTED'],
      ['Reason', finalReason],
    ],
    actionPath: '/warehouse/inventory',
  });
  emitSyncEvent({
    warehouseId: rejected.warehouseId,
    customerId,
    entity: 'INVENTORY',
    action: 'REJECTED',
    recordId: rejected.id,
  });
  return toPublic(rejected, new Map(), new Map(), unitMap);
}

async function exportAll(warehouseId, { format = 'csv', where = {}, orderBy = { createdAt: 'desc' } } = {}) {
  const { items } = await list(warehouseId, { where, skip: 0, take: 5000, orderBy });
  const rows = items.map((i) => ({
    stockId: i.businessId || i.id,
    batchNumber: i.batchNumber || '',
    productName: i.productName || '',
    companyName: i.companyName || '',
    customerName: i.customerName || '',
    ratePerCartonPerWeek: i.perCartonPerDayRate != null ? Number(i.perCartonPerDayRate) : '',
    unit: i.unit || 'CTN',
    totalQuantity: i.cartonQuantity ?? 0,
    availableQuantity: i.availableQuantity ?? 0,
    ongoingRequestedQuantity: i.ongoingRequestedQuantity ?? 0,
    dispatchedQuantity: i.dispatchedQuantity ?? 0,
    approvalStatus: i.approvalStatus || 'APPROVED',
    inDate: i.inDate ? new Date(i.inDate).toISOString().slice(0, 10) : '',
  }));
  return buildTabularBuffer(rows, INVENTORY_EXPORT_COLUMNS, { format, sheetName: 'StockReport' });
}

function generateTemplate(format = 'xlsx') {
  const sample = [
    {
      customerEmail: 'customer@example.com',
      customerName: 'Sunrise Pharma Distributors',
      productName: 'Paracetamol 500mg',
      companyName: 'Acme Pharma',
      batchNumber: 'BATCH-2026-01',
      cartonQuantity: 50,
      unit: 'Cartons',
      inDate: new Date().toISOString().slice(0, 10),
    },
  ];
  return buildTabularBuffer(sample, STOCK_TEMPLATE_COLUMNS, { format, sheetName: 'StockTemplate' });
}

async function importFromFile(warehouseId, buffer, originalName, actor, { dryRun = false } = {}) {
  if (!warehouseId) throw ApiError.forbidden('Warehouse context is required');
  const rows = parseTabularUpload(buffer, originalName, STOCK_IMPORT_COLUMNS);

  const hasCustomerCol = rows.some((r) => r.customerEmail !== undefined || r.customerName !== undefined);
  if (!hasCustomerCol) {
    throw ApiError.badRequest(
      'Missing required column: customerEmail or customerName. Please download and use the sample template.',
      [{ field: 'customerEmail', message: 'Missing required column "customerEmail" or "customerName"' }]
    );
  }

  const [customers, products] = await Promise.all([
    prisma.customer.findMany({
      where: { warehouseId, isDeleted: false },
      select: { id: true, businessEmail: true, businessName: true, status: true },
    }),
    prisma.productMaster.findMany({
      where: { warehouseId, isDeleted: false },
      select: { id: true, name: true, companyName: true, unit: true },
    }),
  ]);

  const customerByEmail = new Map();
  const customersByName = new Map();
  for (const c of customers) {
    if (c.businessEmail) customerByEmail.set(c.businessEmail.trim().toLowerCase(), c);
    if (c.businessName) {
      const k = c.businessName.trim().toLowerCase();
      if (!customersByName.has(k)) customersByName.set(k, []);
      customersByName.get(k).push(c);
    }
  }

  const productsByName = new Map();
  for (const p of products) {
    const k = p.name.trim().toLowerCase();
    if (!productsByName.has(k)) productsByName.set(k, []);
    productsByName.get(k).push(p);
  }

  const seenInFile = new Map();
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
    const rawEmail = String(r.customerEmail || '').trim().toLowerCase();
    const rawCustName = String(r.customerName || '').trim();
    const productName = String(r.productName || '').trim();
    let companyName = String(r.companyName || '').trim();
    const batchNumber = String(r.batchNumber || '').trim();
    const rawQty = String(r.cartonQuantity ?? '').trim();
    const rawUnit = String(r.unit || '').trim();
    const rawDate = String(r.inDate || '').trim();

    let customer = null;
    if (rawEmail) {
      customer = customerByEmail.get(rawEmail) || null;
      if (!customer) {
        results.failed++;
        results.errors.push({
          row: rowNum,
          field: 'customerEmail',
          message: `Customer with email "${rawEmail}" not found in this warehouse`,
        });
        continue;
      }
    } else if (rawCustName) {
      const matches = customersByName.get(rawCustName.toLowerCase()) || [];
      if (matches.length === 0) {
        results.failed++;
        results.errors.push({
          row: rowNum,
          field: 'customerName',
          message: `Customer "${rawCustName}" not found in this warehouse`,
        });
        continue;
      }
      if (matches.length > 1) {
        results.failed++;
        results.errors.push({
          row: rowNum,
          field: 'customerName',
          message: `Multiple customers named "${rawCustName}" exist. Please specify customerEmail`,
        });
        continue;
      }
      customer = matches[0];
    } else {
      results.failed++;
      results.errors.push({
        row: rowNum,
        field: 'customerEmail',
        message: 'Customer email or customer name is required',
      });
      continue;
    }

    if (!productName) {
      results.failed++;
      results.errors.push({ row: rowNum, field: 'productName', message: 'Product name is required' });
      continue;
    }
    if (productName.length > 200) {
      results.failed++;
      results.errors.push({ row: rowNum, field: 'productName', message: 'Product name must be 200 characters or fewer' });
      continue;
    }

    if (!companyName) {
      const prodMatches = productsByName.get(productName.toLowerCase()) || [];
      const withComp = prodMatches.filter((p) => p.companyName && p.companyName.trim());
      if (withComp.length === 1) {
        companyName = withComp[0].companyName.trim();
      }
    }
    if (!companyName) {
      results.failed++;
      results.errors.push({
        row: rowNum,
        field: 'companyName',
        message: 'Company name is required (or match a Product Master entry with a company)',
      });
      continue;
    }
    if (companyName.length > 200) {
      results.failed++;
      results.errors.push({ row: rowNum, field: 'companyName', message: 'Company name must be 200 characters or fewer' });
      continue;
    }

    if (!batchNumber) {
      results.failed++;
      results.errors.push({ row: rowNum, field: 'batchNumber', message: 'Batch number is required' });
      continue;
    }
    if (batchNumber.length > 100) {
      results.failed++;
      results.errors.push({ row: rowNum, field: 'batchNumber', message: 'Batch number must be 100 characters or fewer' });
      continue;
    }

    const qty = Number(rawQty);
    if (rawQty === '' || !Number.isInteger(qty) || qty < 1) {
      results.failed++;
      results.errors.push({
        row: rowNum,
        field: 'cartonQuantity',
        message: `Invalid quantity "${rawQty}". Must be a whole number >= 1`,
      });
      continue;
    }

    if (rawUnit && rawUnit.length > 50) {
      results.failed++;
      results.errors.push({
        row: rowNum,
        field: 'unit',
        message: 'Unit must be 50 characters or fewer',
      });
      continue;
    }

    const parsedDate = parseImportDate(rawDate);
    if (!parsedDate) {
      results.failed++;
      results.errors.push({
        row: rowNum,
        field: 'inDate',
        message: rawDate ? `Invalid date "${rawDate}". Use YYYY-MM-DD format` : 'Inward date is required',
      });
      continue;
    }

    const dupKey = `${customer.id}::${productName.toLowerCase()}::${companyName.toLowerCase()}::${batchNumber.toLowerCase()}`;
    if (seenInFile.has(dupKey)) {
      results.failed++;
      results.errors.push({
        row: rowNum,
        field: 'batchNumber',
        message: `Duplicate stock batch "${batchNumber}" for ${productName} in file (first seen at row ${seenInFile.get(dupKey)})`,
      });
      continue;
    }
    seenInFile.set(dupKey, rowNum);

    results.valid++;
    if (dryRun) continue;

    const prodMatches = productsByName.get(productName.toLowerCase()) || [];
    const exactProd = prodMatches.find(
      (p) => (p.companyName || '').trim().toLowerCase() === companyName.toLowerCase()
    );
    const resolvedUnit = rawUnit || exactProd?.unit || prodMatches.find((p) => p.unit)?.unit || 'Cartons';

    try {
      await create(
        warehouseId,
        {
          customerId: customer.id,
          productName,
          companyName,
          batchNumber,
          unit: resolvedUnit,
          cartonQuantity: qty,
          inDate: parsedDate,
        },
        actor
      );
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
  adjust,
  softDelete,
  list,
  exportAll,
  generateTemplate,
  importFromFile,
  getById,
  toPublic,
  listPendingForCustomer,
  approveByCustomer,
  rejectByCustomer,
  listNotificationsForUser,
  markNotificationsRead,
};
