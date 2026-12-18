const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '../.env') });
process.env.JWT_ACCESS_SECRET = process.env.JWT_ACCESS_SECRET || 'test-access-secret';
process.env.JWT_REFRESH_SECRET = process.env.JWT_REFRESH_SECRET || 'test-refresh-secret';
process.env.JWT_RESET_SECRET = process.env.JWT_RESET_SECRET || 'test-reset-secret';

const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const app = require('../src/app');
const prisma = require('../src/config/prisma');
const { signAccessToken } = require('../src/utils/jwt');
const inventoryService = require('../src/services/inventory.service');
const dispatchService = require('../src/services/dispatch.service');
const warehouseService = require('../src/services/warehouse.service');
const platformBillingService = require('../src/services/platformBilling.service');

async function reqJson(baseUrl, method, urlPath, token, body) {
  const res = await fetch(`${baseUrl}${urlPath}`, {
    method,
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
  return { status: res.status, json: await res.json() };
}

test('Invoice payment date, mode, and reference exposed across warehouse, mobile customer, dispatch, admin detail, and platform billing', async () => {
  const suffix = `paytest-${Date.now()}`;
  let warehouseId = null;
  let adminUserId = null;
  let customerId = null;
  let customerUserId = null;
  let superAdminUserId = null;
  let server = null;

  try {
    const [whRole, custRole, saRole] = await Promise.all([
      prisma.role.findUnique({ where: { name: 'WAREHOUSE_ADMIN' } }),
      prisma.role.findUnique({ where: { name: 'CUSTOMER' } }),
      prisma.role.findUnique({ where: { name: 'SUPER_ADMIN' } }),
    ]);

    const warehouse = await prisma.warehouse.create({
      data: {
        name: `Pay Test WH ${suffix}`,
        contactPersonName: 'Pay Admin',
        email: `wh-${suffix}@stockanize.test`,
        mobile: '9999997771',
        address: 'Addr',
        freeTrialEnabled: true,
        trialStartDate: new Date(),
        trialEndDate: new Date(Date.now() + 30 * 86400000),
      },
    });
    warehouseId = warehouse.id;

    const adminUser = await prisma.user.create({
      data: {
        email: `wh-${suffix}@stockanize.test`,
        passwordHash: 'hash',
        fullName: 'Pay Admin',
        roleId: whRole.id,
        warehouseId,
      },
    });
    adminUserId = adminUser.id;

    const superAdmin = await prisma.user.create({
      data: {
        email: `sa-${suffix}@stockanize.test`,
        passwordHash: 'hash',
        fullName: 'SA',
        roleId: saRole.id,
      },
    });
    superAdminUserId = superAdmin.id;

    const customer = await prisma.customer.create({
      data: {
        warehouseId,
        businessName: `Pay Cust ${suffix}`,
        contactPerson: 'Cust',
        businessEmail: `cust-${suffix}@stockanize.test`,
        businessPhone: '9999997772',
        address: 'Cust Addr',
        perCartonPerDayRate: 20,
      },
    });
    customerId = customer.id;

    const customerUser = await prisma.user.create({
      data: {
        email: `cust-${suffix}@stockanize.test`,
        passwordHash: 'hash',
        fullName: 'Cust',
        roleId: custRole.id,
        warehouseId,
        customerId,
      },
    });
    customerUserId = customerUser.id;

    const inv = await inventoryService.create(
      warehouseId,
      {
        customerId,
        productName: 'Pay Item',
        companyName: 'Pay Co',
        batchNumber: 'BATCH-PAY',
        unit: 'Cartons',
        cartonQuantity: 10,
        inDate: new Date(Date.now() - 5 * 86400000),
      },
      { id: adminUserId }
    );
    await inventoryService.approveByCustomer(customerId, inv.id, { id: customerUserId });

    const dr = await dispatchService.createByCustomer(customerId, warehouseId, {
      items: [{ inventoryId: inv.id, requestedQuantity: 5 }],
      requestedDispatchDate: new Date(Date.now() + 86400000),
    });
    await dispatchService.approve(warehouseId, dr.id, { id: adminUserId });
    const completed = await dispatchService.complete(warehouseId, dr.id, { id: adminUserId }, {});
    const invoiceId = completed.invoiceId || completed.invoice?.id;
    assert.ok(invoiceId, 'Invoice must be created on dispatch completion');

    server = http.createServer(app);
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
    const { port } = server.address();
    const baseUrl = `http://127.0.0.1:${port}/api`;

    const whToken = signAccessToken({ sub: adminUserId, email: adminUser.email, role: 'WAREHOUSE_ADMIN', warehouseId });
    const custToken = signAccessToken({ sub: customerUserId, email: customerUser.email, role: 'CUSTOMER', warehouseId, customerId });

    const paidDateIso = '2026-12-18T10:30:00.000Z';
    const markRes = await reqJson(baseUrl, 'POST', `/invoices/${invoiceId}/mark-paid`, whToken, {
      method: 'UPI',
      paymentReference: 'UTR-998877',
      paidAt: paidDateIso,
    });
    assert.equal(markRes.status, 200);
    assert.equal(markRes.json.data.paymentMethod, 'UPI');
    assert.equal(markRes.json.data.paymentReference, 'UTR-998877');
    assert.equal(new Date(markRes.json.data.paidAt).toISOString(), paidDateIso);

    // Warehouse list & detail
    const whListRes = await reqJson(baseUrl, 'GET', '/invoices?limit=20', whToken);
    assert.equal(whListRes.status, 200);
    const whRow = whListRes.json.data.find((x) => x.id === invoiceId);
    assert.ok(whRow);
    assert.equal(whRow.paymentMethod, 'UPI');
    assert.equal(whRow.paymentReference, 'UTR-998877');
    assert.equal(new Date(whRow.paidAt).toISOString(), paidDateIso);
    assert.equal(whRow.payments.length, 1);

    // Mobile customer list & detail
    const custListRes = await reqJson(baseUrl, 'GET', '/customer/invoices?limit=20', custToken);
    assert.equal(custListRes.status, 200);
    const custRow = custListRes.json.data.find((x) => x.id === invoiceId);
    assert.ok(custRow);
    assert.equal(custRow.paymentMethod, 'UPI');
    assert.equal(custRow.paymentReference, 'UTR-998877');
    assert.equal(custRow.paymentDetails.method, 'UPI');

    const custDetailRes = await reqJson(baseUrl, 'GET', `/customer/invoices/${invoiceId}`, custToken);
    assert.equal(custDetailRes.status, 200);
    assert.equal(custDetailRes.json.data.paymentMethod, 'UPI');
    assert.equal(custDetailRes.json.data.paymentReference, 'UTR-998877');

    // Dispatch endpoints (warehouse & mobile customer history) carry invoice payment info
    const drDetail = await reqJson(baseUrl, 'GET', `/dispatch-requests/${dr.id}`, whToken);
    assert.equal(drDetail.status, 200);
    assert.equal(drDetail.json.data.invoice.paymentMethod, 'UPI');
    assert.equal(drDetail.json.data.invoice.paymentReference, 'UTR-998877');

    const custHist = await reqJson(baseUrl, 'GET', '/customer/dispatch-history', custToken);
    assert.equal(custHist.status, 200);
    const histDr = custHist.json.data.past.find((x) => x.id === dr.id);
    assert.ok(histDr);
    assert.equal(histDr.invoice.paymentMethod, 'UPI');

    // Admin Warehouse Detail includes customerInvoices with payment details
    const whAdminDetail = await warehouseService.getById(warehouseId);
    assert.equal(whAdminDetail.customerInvoices.length, 1);
    assert.equal(whAdminDetail.customerInvoices[0].paymentMethod, 'UPI');
    assert.equal(whAdminDetail.customerInvoices[0].paymentReference, 'UTR-998877');

    // Admin Platform Billing captures & parses payment method & reference
    const pi = await platformBillingService.generateMonthlyInvoice(warehouseId, 12, 2026, { id: superAdminUserId });
    const piPaid = await platformBillingService.markPaid(
      pi.id,
      { id: superAdminUserId },
      { method: 'CHEQUE', reference: 'CHQ-4455', notes: 'Cleared' }
    );
    assert.equal(piPaid.paymentMethod, 'CHEQUE');
    assert.equal(piPaid.paymentReference, 'CHQ-4455');
    assert.ok(piPaid.paidAt);
  } finally {
    if (server) await new Promise((resolve) => server.close(resolve));
    if (warehouseId) {
      await prisma.emailLog.deleteMany({ where: { toEmail: { contains: suffix } } }).catch(() => {});
      await prisma.notification.deleteMany({ where: { warehouseId } }).catch(() => {});
      await prisma.platformInvoice.deleteMany({ where: { warehouseId } }).catch(() => {});
      await prisma.invoice.deleteMany({ where: { warehouseId } }).catch(() => {});
      await prisma.dispatchRequest.deleteMany({ where: { warehouseId } }).catch(() => {});
      await prisma.inventory.deleteMany({ where: { warehouseId } }).catch(() => {});
      if (customerUserId) await prisma.user.deleteMany({ where: { id: customerUserId } }).catch(() => {});
      if (customerId) await prisma.customer.deleteMany({ where: { id: customerId } }).catch(() => {});
      if (adminUserId) await prisma.user.deleteMany({ where: { id: adminUserId } }).catch(() => {});
      if (superAdminUserId) await prisma.user.deleteMany({ where: { id: superAdminUserId } }).catch(() => {});
      await prisma.warehouse.deleteMany({ where: { id: warehouseId } }).catch(() => {});
    }
    await prisma.$disconnect();
  }
});
