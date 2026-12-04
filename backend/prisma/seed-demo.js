/**
 * Seed demo data: warehouse + admin + customer + product master + inventory + dispatch requests.
 * Idempotent — safe to run multiple times.
 */
require('dotenv').config();
const bcrypt = require('bcryptjs');
const prisma = require('../src/config/prisma');
const config = require('../src/config');
const { nextInventoryId, nextDispatchId } = require('../src/utils/businessIds');

async function main() {
  const wRole = await prisma.role.findUnique({ where: { name: 'WAREHOUSE_ADMIN' } });
  const cRole = await prisma.role.findUnique({ where: { name: 'CUSTOMER' } });
  if (!wRole || !cRole) throw new Error('Roles not seeded — run seed.js first');

  const whEmail = 'warehouse@stockanize.local';
  const whPass = 'Warehouse@123';
  const custEmail = 'customer@stockanize.local';
  const custPass = 'Customer@123';

  // Warehouse
  let warehouse = await prisma.warehouse.findUnique({ where: { email: whEmail } });
  if (!warehouse) {
    warehouse = await prisma.warehouse.create({
      data: {
        name: 'Demo Warehouse', contactPersonName: 'Warehouse Admin',
        email: whEmail, mobile: '9999999999', address: 'Demo Warehouse Address',
        profile: { create: { timezone: 'Asia/Kolkata', currency: 'INR', gstNumber: '29ABCDE1234F1Z5', panNumber: 'ABCDE1234F' } },
      },
    });
    console.log('✓ Created warehouse');
  } else { console.log('✓ Warehouse exists'); }

  const whHash = await bcrypt.hash(whPass, config.bcryptSaltRounds);
  await prisma.user.upsert({
    where: { email: whEmail },
    update: { passwordHash: whHash, warehouseId: warehouse.id, roleId: wRole.id, status: 'ACTIVE', mustChangePassword: false, isDeleted: false, customerId: null, fullName: 'Warehouse Admin' },
    create: { email: whEmail, passwordHash: whHash, fullName: 'Warehouse Admin', roleId: wRole.id, warehouseId: warehouse.id, status: 'ACTIVE', mustChangePassword: false },
  });

  // Customer
  let customer = await prisma.customer.findFirst({ where: { warehouseId: warehouse.id, businessEmail: custEmail } });
  if (!customer) {
    customer = await prisma.customer.create({
      data: {
        warehouseId: warehouse.id, businessName: 'Demo Customer', contactPerson: 'Customer',
        businessEmail: custEmail, businessPhone: '8888888888', address: 'Demo Customer Address',
        perCartonPerDayRate: 10,
        profile: { create: { gstNumber: '27AABCT1234H1Z1', city: 'Mumbai', state: 'Maharashtra', country: 'India' } },
      },
    });
    console.log('✓ Created customer');
  } else { console.log('✓ Customer exists'); }

  const custHash = await bcrypt.hash(custPass, config.bcryptSaltRounds);
  await prisma.user.upsert({
    where: { email: custEmail },
    update: { passwordHash: custHash, customerId: customer.id, warehouseId: warehouse.id, roleId: cRole.id, status: 'ACTIVE', mustChangePassword: false, isDeleted: false, fullName: 'Demo Customer' },
    create: { email: custEmail, passwordHash: custHash, fullName: 'Demo Customer', roleId: cRole.id, customerId: customer.id, warehouseId: warehouse.id, status: 'ACTIVE', mustChangePassword: false },
  });

  // Product master
  const products = [
    { name: 'Alpha Widget',   companyName: 'Acme Corp',    sku: 'ACM-001', category: 'Electronics', unit: 'PCS' },
    { name: 'Beta Gadget',    companyName: 'Beta Ltd',     sku: 'BET-002', category: 'Electronics', unit: 'BOX' },
    { name: 'Gamma Supplies', companyName: 'Gamma FMCG',   sku: 'GAM-003', category: 'FMCG',        unit: 'CTN' },
    { name: 'Delta Parts',    companyName: 'Delta Motors', sku: 'DEL-004', category: 'Auto',        unit: 'PCS' },
  ];
  for (const p of products) {
    const exists = await prisma.productMaster.findFirst({ where: { name: p.name, companyName: p.companyName, isDeleted: false } });
    if (!exists) await prisma.productMaster.create({ data: p });
  }
  console.log('✓ Product master seeded');

  // Inventory (only add if customer has less than 3 items to keep idempotent)
  const invCount = await prisma.inventory.count({ where: { customerId: customer.id, isDeleted: false } });
  if (invCount < 3) {
    const today = new Date();
    const daysAgo = (n) => new Date(today.getFullYear(), today.getMonth(), today.getDate() - n);
    const invSeed = [
      { productName: 'Alpha Widget',   companyName: 'Acme Corp',    batchNumber: 'ALPHA-B01', qty: 50, inDate: daysAgo(10) },
      { productName: 'Beta Gadget',    companyName: 'Beta Ltd',     batchNumber: 'BETA-B02',  qty: 30, inDate: daysAgo(6)  },
      { productName: 'Gamma Supplies', companyName: 'Gamma FMCG',   batchNumber: 'GAMMA-B03', qty: 100, inDate: daysAgo(20) },
    ];
    for (const s of invSeed) {
      const bid = await nextInventoryId(prisma);
      await prisma.inventory.create({
        data: {
          businessId: bid, warehouseId: warehouse.id, customerId: customer.id,
          productName: s.productName, companyName: s.companyName, batchNumber: s.batchNumber,
          cartonQuantity: s.qty, availableQuantity: s.qty, inDate: s.inDate,
        },
      });
    }
    console.log('✓ Inventory seeded');
  } else { console.log('✓ Inventory exists'); }

  // Dispatch requests (only if none exist for this customer)
  const drCount = await prisma.dispatchRequest.count({ where: { customerId: customer.id, isDeleted: false } });
  if (drCount === 0) {
    const invs = await prisma.inventory.findMany({ where: { customerId: customer.id, isDeleted: false }, take: 3 });
    const today = new Date();
    const future = (n) => new Date(today.getFullYear(), today.getMonth(), today.getDate() + n);
    const past = (n) => new Date(today.getFullYear(), today.getMonth(), today.getDate() - n);

    // 1. PENDING request — future dispatch date + customer invoice number (editable/cancellable)
    if (invs[0]) {
      const bid = await nextDispatchId(prisma);
      const d = await prisma.dispatchRequest.create({
        data: {
          businessId: bid, warehouseId: warehouse.id, customerId: customer.id,
          status: 'PENDING', notes: 'Please deliver in the morning',
          customerInvoiceNumber: 'CUST-INV-1001', requestedDispatchDate: future(3),
        },
      });
      await prisma.dispatchRequestItem.create({
        data: { dispatchRequestId: d.id, inventoryId: invs[0].id, productName: invs[0].productName, batchNumber: invs[0].batchNumber, requestedQuantity: 10 },
      });
    }

    // 2. APPROVED — ready to dispatch
    if (invs[1]) {
      const bid = await nextDispatchId(prisma);
      const d = await prisma.dispatchRequest.create({
        data: {
          businessId: bid, warehouseId: warehouse.id, customerId: customer.id,
          status: 'APPROVED', notes: 'Priority order', approvedAt: past(1),
          customerInvoiceNumber: 'CUST-INV-1002', requestedDispatchDate: future(1),
        },
      });
      await prisma.dispatchRequestItem.create({
        data: { dispatchRequestId: d.id, inventoryId: invs[1].id, productName: invs[1].productName, batchNumber: invs[1].batchNumber, requestedQuantity: 5 },
      });
      // Decrement inventory
      await prisma.inventory.update({ where: { id: invs[1].id }, data: { availableQuantity: invs[1].availableQuantity - 5 } });
    }

    // 3. CANCELLED — with note
    if (invs[2]) {
      const bid = await nextDispatchId(prisma);
      const d = await prisma.dispatchRequest.create({
        data: {
          businessId: bid, warehouseId: warehouse.id, customerId: customer.id,
          status: 'CANCELLED', notes: 'Bulk order',
          customerInvoiceNumber: 'CUST-INV-1003', requestedDispatchDate: future(5),
          cancelledAt: past(0), cancelledByRole: 'CUSTOMER', cancellationNote: 'No longer required by end buyer',
        },
      });
      await prisma.dispatchRequestItem.create({
        data: { dispatchRequestId: d.id, inventoryId: invs[2].id, productName: invs[2].productName, batchNumber: invs[2].batchNumber, requestedQuantity: 20 },
      });
    }

    // 4. Another PENDING to demo bulk-dispatch
    if (invs[0]) {
      const bid = await nextDispatchId(prisma);
      const d = await prisma.dispatchRequest.create({
        data: {
          businessId: bid, warehouseId: warehouse.id, customerId: customer.id,
          status: 'PENDING', notes: 'Second batch',
          customerInvoiceNumber: 'CUST-INV-1004', requestedDispatchDate: future(2),
        },
      });
      await prisma.dispatchRequestItem.create({
        data: { dispatchRequestId: d.id, inventoryId: invs[0].id, productName: invs[0].productName, batchNumber: invs[0].batchNumber, requestedQuantity: 8 },
      });
    }
    console.log('✓ Dispatch requests seeded (4: 2 PENDING, 1 APPROVED, 1 CANCELLED)');
  } else { console.log(`✓ Dispatch requests exist (${drCount})`); }

  console.log('\n============================================================');
  console.log('  DEMO CREDENTIALS');
  console.log('============================================================');
  console.log('  Super Admin:     superadmin@stockanize.local / Super@123');
  console.log('  Warehouse Admin: warehouse@stockanize.local  / Warehouse@123');
  console.log('  Customer:        customer@stockanize.local   / Customer@123');
  console.log('============================================================\n');
}

main().catch(e => { console.error(e); process.exit(1); }).finally(() => prisma.$disconnect());
