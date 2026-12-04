/**
 * Point the demo Warehouse Admin (and/or Customer) accounts at a real inbox
 * so Emergent Resend actually delivers OTP + welcome + reset emails.
 *
 * Usage:
 *   node prisma/set-demo-email.js --warehouse you@yourbiz.com
 *   node prisma/set-demo-email.js --customer you@yourbiz.com
 *   node prisma/set-demo-email.js --warehouse ... --customer ...
 *
 * Passwords stay the same (Warehouse@123 / Customer@123).
 * Original demo values can be restored with:
 *   node prisma/set-demo-email.js --warehouse warehouse@stockanize.local --customer customer@stockanize.local
 */
require('dotenv').config();
const prisma = require('../src/config/prisma');

function arg(name) {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 && process.argv[i + 1] ? process.argv[i + 1].trim() : null;
}

async function main() {
  const wh = arg('warehouse');
  const cust = arg('customer');
  if (!wh && !cust) {
    console.log('Provide --warehouse and/or --customer with a real inbox.');
    process.exit(1);
  }

  if (wh) {
    // Update both the auth user AND the warehouse contact email (they must match for demo login)
    const oldEmails = ['warehouse@stockanize.local', wh];
    const u = await prisma.user.findFirst({ where: { email: { in: oldEmails }, warehouseId: { not: null } } });
    if (u) await prisma.user.update({ where: { id: u.id }, data: { email: wh } });
    const w = await prisma.warehouse.findFirst({ where: { email: { in: oldEmails } } });
    if (w) await prisma.warehouse.update({ where: { id: w.id }, data: { email: wh } });
    console.log(`✓ Warehouse Admin login email → ${wh}`);
  }
  if (cust) {
    const oldEmails = ['customer@stockanize.local', cust];
    const u = await prisma.user.findFirst({ where: { email: { in: oldEmails }, customerId: { not: null } } });
    if (u) await prisma.user.update({ where: { id: u.id }, data: { email: cust } });
    const c = await prisma.customer.findFirst({ where: { businessEmail: { in: oldEmails } } });
    if (c) await prisma.customer.update({ where: { id: c.id }, data: { businessEmail: cust } });
    console.log(`✓ Customer login email → ${cust}`);
  }

  console.log('\nPasswords unchanged. Log in normally — the OTP will hit the new inbox.');
}

main().catch(e => { console.error(e); process.exit(1); }).finally(() => prisma.$disconnect());
