/**
 * Seed script — idempotent.
 *  - Creates roles: SUPER_ADMIN, WAREHOUSE_ADMIN, CUSTOMER
 *  - Creates the default Super Admin user (from .env)
 *  - Seeds the global cost_per_customer setting (from .env)
 */
require('dotenv').config();
const bcrypt = require('bcryptjs');
const prisma = require('../src/config/prisma');
const config = require('../src/config');

async function main() {
  console.log('==> Seeding roles...');
  const roles = [
    { name: 'SUPER_ADMIN', description: 'Platform Super Administrator' },
    { name: 'WAREHOUSE_ADMIN', description: 'Warehouse Administrator (tenant admin)' },
    { name: 'CUSTOMER', description: 'Customer (Mobile App User)' },
  ];
  for (const r of roles) {
    await prisma.role.upsert({
      where: { name: r.name },
      update: { description: r.description },
      create: r,
    });
  }
  const superRole = await prisma.role.findUnique({ where: { name: 'SUPER_ADMIN' } });

  console.log('==> Seeding Super Admin user...');
  const email = (config.superAdmin.email || '').toLowerCase();
  const password = config.superAdmin.password;
  const name = config.superAdmin.name;
  if (!email || !password) {
    throw new Error('SUPER_ADMIN_EMAIL and SUPER_ADMIN_PASSWORD must be set in .env');
  }
  const passwordHash = await bcrypt.hash(password, config.bcryptSaltRounds);

  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) {
    await prisma.user.update({
      where: { email },
      data: {
        passwordHash,
        fullName: name,
        roleId: superRole.id,
        status: 'ACTIVE',
        isDeleted: false,
        mustChangePassword: false,
        warehouseId: null,
        customerId: null,
      },
    });
    console.log(`  Updated existing Super Admin: ${email}`);
  } else {
    await prisma.user.create({
      data: {
        email,
        passwordHash,
        fullName: name,
        roleId: superRole.id,
        status: 'ACTIVE',
        mustChangePassword: false,
      },
    });
    console.log(`  Created Super Admin: ${email}`);
  }

  console.log('==> Seeding global platform setting: cost_per_customer...');
  await prisma.platformSetting.upsert({
    where: { key: 'cost_per_customer' },
    update: {},
    create: { key: 'cost_per_customer', value: String(config.billing.defaultCostPerCustomer) },
  });

  console.log('==> Done.');
}

main()
  .catch((e) => {
    console.error('Seed failed:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
