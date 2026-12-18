const test = require('node:test');
const assert = require('node:assert/strict');
const prisma = require('../src/config/prisma');
const inventoryService = require('../src/services/inventory.service');
const dispatchService = require('../src/services/dispatch.service');
const {
  listNotificationsForUser,
  markNotificationsRead,
} = require('../src/services/warehouseNotification.service');

test('UI Enhancement Suite: Pending-only edit + notification refresh, warehouse activity bell/email, bulk dispatch approve/reject', async () => {
  const suffix = `uitest-${Date.now()}`;
  let warehouseId = null;
  let adminUserId = null;
  let customerId = null;
  let customerUserId = null;
  const createdEmailSubjects = [];

  try {
    const [whRole, custRole] = await Promise.all([
      prisma.role.findUnique({ where: { name: 'WAREHOUSE_ADMIN' } }),
      prisma.role.findUnique({ where: { name: 'CUSTOMER' } }),
    ]);
    assert.ok(whRole && custRole, 'Required roles must exist');

    const whEmail = `wh-${suffix}@stockanize.test`;
    const custEmail = `cust-${suffix}@stockanize.test`;

    const warehouse = await prisma.warehouse.create({
      data: {
        name: `Test Warehouse ${suffix}`,
        contactPersonName: 'Test Admin',
        email: whEmail,
        mobile: '9999999991',
        address: 'Test Address',
        freeTrialEnabled: true,
        trialStartDate: new Date(),
        trialEndDate: new Date(Date.now() + 30 * 86400000),
      },
    });
    warehouseId = warehouse.id;

    const adminUser = await prisma.user.create({
      data: {
        email: whEmail,
        passwordHash: 'hash',
        fullName: 'Test Admin',
        roleId: whRole.id,
        warehouseId,
      },
    });
    adminUserId = adminUser.id;

    const customer = await prisma.customer.create({
      data: {
        warehouseId,
        businessName: `Test Customer ${suffix}`,
        contactPerson: 'Cust Person',
        businessEmail: custEmail,
        businessPhone: '9999999992',
        address: 'Cust Address',
        perCartonPerDayRate: 25,
      },
    });
    customerId = customer.id;

    const customerUser = await prisma.user.create({
      data: {
        email: custEmail,
        passwordHash: 'hash',
        fullName: 'Cust Person',
        roleId: custRole.id,
        warehouseId,
        customerId,
      },
    });
    customerUserId = customerUser.id;

    // 1. Create pending stock -> customer gets 1 STOCK_ADDED_APPROVAL notification
    const pendingStock = await inventoryService.create(
      warehouseId,
      {
        customerId,
        productName: 'Alpha Product',
        companyName: 'Alpha Co',
        batchNumber: 'BATCH-1',
        unit: 'Cartons',
        cartonQuantity: 20,
        inDate: new Date('2026-12-01T00:00:00.000Z'),
      },
      { id: adminUserId }
    );
    const oldNotifs = await prisma.notification.findMany({
      where: { userId: customerUserId, referenceId: pendingStock.id, type: 'STOCK_ADDED_APPROVAL' },
    });
    assert.equal(oldNotifs.length, 1);
    const oldNotifId = oldNotifs[0].id;

    // 2. Edit pending stock -> old notification invalidated/removed, new one created
    const editedStock = await inventoryService.update(
      warehouseId,
      pendingStock.id,
      {
        productName: 'Alpha Product V2',
        batchNumber: 'BATCH-2',
        cartonQuantity: 35,
        unit: 'Boxes',
      },
      { id: adminUserId }
    );
    assert.equal(editedStock.productName, 'Alpha Product V2');
    assert.equal(editedStock.cartonQuantity, 35);
    assert.equal(editedStock.availableQuantity, 0);

    const afterEditNotifs = await prisma.notification.findMany({
      where: { userId: customerUserId, referenceId: pendingStock.id, type: 'STOCK_ADDED_APPROVAL' },
    });
    assert.equal(afterEditNotifs.length, 1, 'Only the refreshed approval notification should remain');
    assert.notEqual(afterEditNotifs[0].id, oldNotifId, 'Old notification must no longer exist');
    assert.match(afterEditNotifs[0].body, /35 Boxes of Alpha Product V2/);

    // 3. Customer approves stock -> warehouse admin gets STOCK_APPROVED bell notif & email queued to warehouse.email; edit & adjust are now blocked
    await inventoryService.approveByCustomer(customerId, pendingStock.id, { id: customerUserId });
    await assert.rejects(
      () => inventoryService.update(warehouseId, pendingStock.id, { batchNumber: 'BAD' }, { id: adminUserId }),
      /Only pending approval stock can be edited/
    );
    await assert.rejects(
      () => inventoryService.adjust(warehouseId, pendingStock.id, 5, 'INCREASE', 'Test', { id: adminUserId }),
      /Approved stock cannot be changed once approved by customer/
    );
    await assert.rejects(
      () => inventoryService.adjust(warehouseId, pendingStock.id, 5, 'DECREASE', 'Test', { id: adminUserId }),
      /Approved stock cannot be changed once approved by customer/
    );
    await assert.rejects(
      () => inventoryService.softDelete(warehouseId, pendingStock.id, { id: adminUserId }),
      /Approved stock cannot be deleted once approved by customer/
    );

    // 4. Second stock batch rejected by customer -> warehouse gets STOCK_REJECTED; edit is also blocked when REJECTED
    const stockForReject = await inventoryService.create(
      warehouseId,
      {
        customerId,
        productName: 'Beta Product',
        companyName: 'Beta Co',
        batchNumber: 'BATCH-REJ',
        unit: 'Cartons',
        cartonQuantity: 10,
        inDate: new Date('2026-12-02T00:00:00.000Z'),
      },
      { id: adminUserId }
    );
    await inventoryService.rejectByCustomer(customerId, stockForReject.id, 'Damaged boxes', { id: customerUserId });
    await assert.rejects(
      () => inventoryService.update(warehouseId, stockForReject.id, { batchNumber: 'BAD2' }, { id: adminUserId }),
      /Only pending approval stock can be edited/
    );

    // 5. Customer dispatch create, update, cancel -> warehouse gets DISPATCH_CREATED, DISPATCH_UPDATED, DISPATCH_CANCELLED
    const futureDate = new Date(Date.now() + 7 * 86400000);
    const dr1 = await dispatchService.createByCustomer(customerId, warehouseId, {
      items: [{ inventoryId: pendingStock.id, requestedQuantity: 5 }],
      requestedDispatchDate: futureDate,
      notes: 'Initial note',
    });
    await dispatchService.updateByCustomer(customerId, warehouseId, dr1.id, {
      notes: 'Updated note',
    });
    await dispatchService.cancelByCustomer(customerId, warehouseId, dr1.id, 'Changed plan');

    // Wait briefly for fire-and-forget email logs to hit email_logs
    await new Promise((r) => setTimeout(r, 300));

    const whNotifs = await listNotificationsForUser(adminUserId);
    const types = whNotifs.items.map((n) => n.type);
    assert.ok(types.includes('STOCK_APPROVED'), 'Should include STOCK_APPROVED');
    assert.ok(types.includes('STOCK_REJECTED'), 'Should include STOCK_REJECTED');
    assert.ok(types.includes('DISPATCH_CREATED'), 'Should include DISPATCH_CREATED');
    assert.ok(types.includes('DISPATCH_UPDATED'), 'Should include DISPATCH_UPDATED');
    assert.ok(types.includes('DISPATCH_CANCELLED'), 'Should include DISPATCH_CANCELLED');
    assert.equal(whNotifs.unreadCount, 5);

    await markNotificationsRead(adminUserId, whNotifs.items[0].id);
    const afterOneRead = await listNotificationsForUser(adminUserId);
    assert.equal(afterOneRead.unreadCount, 4);
    await markNotificationsRead(adminUserId);
    const afterAllRead = await listNotificationsForUser(adminUserId);
    assert.equal(afterAllRead.unreadCount, 0);

    const emailLogs = await prisma.emailLog.findMany({
      where: { toEmail: whEmail },
    });
    emailLogs.forEach((l) => createdEmailSubjects.push(l.id));
    assert.equal(emailLogs.length, 5, 'All 5 customer activities must log email alerts to active warehouse.email');

    // 6. Bulk approve & bulk reject dispatch requests (partial success + detailed failures)
    const drBulk1 = await dispatchService.createByCustomer(customerId, warehouseId, {
      items: [{ inventoryId: pendingStock.id, requestedQuantity: 4 }],
      requestedDispatchDate: futureDate,
    });
    const drBulk2 = await dispatchService.createByCustomer(customerId, warehouseId, {
      items: [{ inventoryId: pendingStock.id, requestedQuantity: 3 }],
      requestedDispatchDate: futureDate,
    });

    // Include one valid pending (drBulk1) and one already cancelled (dr1) in bulkApprove
    const approveRes = await dispatchService.bulkApprove(
      warehouseId,
      [drBulk1.id, dr1.id],
      { id: adminUserId }
    );
    assert.equal(approveRes.succeededCount, 1);
    assert.equal(approveRes.failedCount, 1);
    assert.equal(approveRes.failed[0].id, dr1.id);
    assert.match(approveRes.failed[0].reason, /Cannot approve dispatch in CANCELLED status/);

    // Bulk reject drBulk2 (valid pending) and drBulk1 (now APPROVED -> fails)
    const rejectRes = await dispatchService.bulkReject(
      warehouseId,
      [drBulk2.id, drBulk1.id],
      { id: adminUserId },
      'Bulk rejected for test'
    );
    assert.equal(rejectRes.succeededCount, 1);
    assert.equal(rejectRes.failedCount, 1);
    assert.equal(rejectRes.failed[0].id, drBulk1.id);
    assert.match(rejectRes.failed[0].reason, /Only PENDING requests can be rejected/);
  } finally {
    if (createdEmailSubjects.length) {
      await prisma.emailLog.deleteMany({ where: { id: { in: createdEmailSubjects } } }).catch(() => {});
    }
    if (warehouseId) {
      await prisma.emailLog.deleteMany({ where: { toEmail: { contains: suffix } } }).catch(() => {});
      await prisma.notification.deleteMany({ where: { warehouseId } }).catch(() => {});
      await prisma.dispatchRequest.deleteMany({ where: { warehouseId } }).catch(() => {});
      await prisma.inventory.deleteMany({ where: { warehouseId } }).catch(() => {});
      if (customerUserId) await prisma.user.deleteMany({ where: { id: customerUserId } }).catch(() => {});
      if (customerId) await prisma.customer.deleteMany({ where: { id: customerId } }).catch(() => {});
      if (adminUserId) await prisma.user.deleteMany({ where: { id: adminUserId } }).catch(() => {});
      await prisma.warehouse.deleteMany({ where: { id: warehouseId } }).catch(() => {});
    }
    await prisma.$disconnect();
  }
});
