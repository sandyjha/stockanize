const prisma = require('../config/prisma');
const ApiError = require('../utils/ApiError');
const { nextInventoryId } = require('../utils/businessIds');
const { sendEmail } = require('./mailer.service');
const { notifyCustomerUsers } = require('./fcm.service');
const { emitSyncEvent } = require('../realtime/socket');

function resolveUnit(inv, unitMap = new Map()) {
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
    (async () => {
      try {
        const customer = await prisma.customer.findUnique({
          where: { id: inv.customerId },
          include: { warehouse: { select: { name: true } } },
        });

        await notifyCustomerUsers({
          customerId: inv.customerId,
          warehouseId,
          type: 'STOCK_ADDED_APPROVAL',
          title: 'New Stock Approval Required',
          body: `${inv.cartonQuantity} ${unitLabel} of ${inv.productName} (Batch: ${inv.batchNumber}) added by ${customer?.warehouse?.name || 'warehouse'}. Tap to review & approve.`,
          referenceId: inv.id,
        });

        if (customer && customer.businessEmail) {
          const subject = `Approval Required: New stock added at ${customer.warehouse?.name || 'your warehouse'}`;
          const html = `
            <div style="font-family:Arial,sans-serif;max-width:640px;margin:0 auto;color:#111">
              <h2>New Stock Pending Your Approval</h2>
              <p>Dear ${customer.contactPerson || customer.businessName},</p>
              <p>New stock has been added to your account at <strong>${customer.warehouse?.name || ''}</strong> and is awaiting your approval before going live.</p>
              <table style="border-collapse:collapse;margin-top:12px">
                <tr><td style="padding:6px 12px;border:1px solid #ddd"><strong>Stock ID</strong></td><td style="padding:6px 12px;border:1px solid #ddd">${inv.businessId}</td></tr>
                <tr><td style="padding:6px 12px;border:1px solid #ddd"><strong>Product</strong></td><td style="padding:6px 12px;border:1px solid #ddd">${inv.productName}</td></tr>
                <tr><td style="padding:6px 12px;border:1px solid #ddd"><strong>Company</strong></td><td style="padding:6px 12px;border:1px solid #ddd">${inv.companyName}</td></tr>
                <tr><td style="padding:6px 12px;border:1px solid #ddd"><strong>Batch #</strong></td><td style="padding:6px 12px;border:1px solid #ddd">${inv.batchNumber}</td></tr>
                <tr><td style="padding:6px 12px;border:1px solid #ddd"><strong>Quantity</strong></td><td style="padding:6px 12px;border:1px solid #ddd">${inv.cartonQuantity} ${unitLabel}</td></tr>
                <tr><td style="padding:6px 12px;border:1px solid #ddd"><strong>In Date</strong></td><td style="padding:6px 12px;border:1px solid #ddd">${new Date(inv.inDate).toDateString()}</td></tr>
              </table>
              <p style="margin-top:16px">Please open your Stockanize Client App to approve or reject this entry.</p>
              <p style="margin-top:16px">Regards,<br/>${customer.warehouse?.name || 'Stockanize'}</p>
            </div>`;
          await sendEmail({
            to: customer.businessEmail,
            subject,
            html,
            text: `Stock ${inv.businessId}: ${inv.productName} (${inv.cartonQuantity} ${unitLabel}) is pending your approval.`,
          });
        }
      } catch (e) {
        console.error('[Inventory] notify failed:', e.message);
      }
    })();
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
  if (data.customerId !== undefined) await assertCustomerBelongs(warehouseId, data.customerId);

  const updated = await prisma.inventory.update({
    where: { id },
    data: { ...data, updatedBy: actor ? actor.id : null },
  });
  const [ongoingMap, unitMap] = await Promise.all([
    getOngoingRequestedMap([id]),
    getProductUnitMap(warehouseId, [updated]),
  ]);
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
  if (existing.approvalStatus !== 'APPROVED') {
    throw ApiError.badRequest(`Cannot adjust stock while status is ${existing.approvalStatus}`);
  }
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
  emitSyncEvent({
    warehouseId: updated.warehouseId,
    customerId,
    entity: 'INVENTORY',
    action: 'APPROVED',
    recordId: updated.id,
  });
  return toPublic(updated);
}

async function rejectByCustomer(customerId, id, rejectionReason, actor) {
  const inv = await prisma.inventory.findFirst({
    where: { id, customerId, isDeleted: false },
  });
  if (!inv) throw ApiError.notFound('Stock entry not found');
  if (inv.approvalStatus !== 'PENDING_APPROVAL') {
    throw ApiError.badRequest(`Stock is already ${inv.approvalStatus}`);
  }

  const rejected = await prisma.inventory.update({
    where: { id },
    data: {
      approvalStatus: 'REJECTED',
      rejectionReason: rejectionReason || 'Rejected by customer',
      rejectedBy: actor ? actor.id : null,
      rejectedAt: new Date(),
      updatedBy: actor ? actor.id : null,
    },
  });
  emitSyncEvent({
    warehouseId: rejected.warehouseId,
    customerId,
    entity: 'INVENTORY',
    action: 'REJECTED',
    recordId: rejected.id,
  });
  return toPublic(rejected);
}

async function listNotificationsForUser(userId) {
  const [items, unreadCount] = await Promise.all([
    prisma.notification.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      take: 50,
    }),
    prisma.notification.count({
      where: { userId, isRead: false },
    }),
  ]);
  return { items, unreadCount };
}

async function markNotificationsRead(userId, notificationId) {
  const where = notificationId ? { id: notificationId, userId } : { userId, isRead: false };
  await prisma.notification.updateMany({
    where,
    data: { isRead: true },
  });
  return { updated: true };
}

module.exports = {
  create,
  update,
  adjust,
  softDelete,
  list,
  getById,
  toPublic,
  listPendingForCustomer,
  approveByCustomer,
  rejectByCustomer,
  listNotificationsForUser,
  markNotificationsRead,
};
