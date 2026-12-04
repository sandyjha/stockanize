const prisma = require('../config/prisma');

/**
 * Concurrency-safe human-readable business IDs.
 *  - STK-000001 (inventory)
 *  - DSP-000001 (dispatch)
 *  - INV-2026-000001 (invoice, year-scoped)
 * Uses BusinessIdCounter atomic upsert increment.
 */
async function nextValue(tx, key) {
  // MariaDB upsert with atomic increment
  await tx.$queryRawUnsafe(
    `INSERT INTO business_id_counters (\`key\`, \`value\`, updated_at)
       VALUES (?, 1, NOW())
     ON DUPLICATE KEY UPDATE
       \`value\` = \`value\` + 1,
       updated_at = NOW()`,
    key
  );

  // Get the current counter value
  const row = await tx.$queryRawUnsafe(
    `SELECT \`value\`
       FROM business_id_counters
      WHERE \`key\` = ?`,
    key
  );

  return Number(row[0].value);
}

async function nextInventoryId(tx = prisma) {
  const n = await nextValue(tx, 'inventory');
  return `STK-${String(n).padStart(6, '0')}`;
}

async function nextDispatchId(tx = prisma) {
  const n = await nextValue(tx, 'dispatch');
  return `DSP-${String(n).padStart(6, '0')}`;
}

async function nextInvoiceNumber(tx = prisma) {
  const year = new Date().getUTCFullYear();
  const n = await nextValue(tx, `invoice_${year}`);
  return `INV-${year}-${String(n).padStart(6, '0')}`;
}

function diffDaysStorage(fromDate, toDate) {
  // Storage days inclusive: same-day = 1
  const from = new Date(fromDate);
  const to = new Date(toDate);
  const msPerDay = 1000 * 60 * 60 * 24;

  const days = Math.floor(
    (to.setHours(0, 0, 0, 0) -
      new Date(from).setHours(0, 0, 0, 0)) / msPerDay
  );

  return Math.max(1, days === 0 ? 1 : days);
}

function billableWeeksFromDays(days) {
  return Math.max(1, Math.ceil(days / 7));
}

module.exports = {
  nextInventoryId,
  nextDispatchId,
  nextInvoiceNumber,
  diffDaysStorage,
  billableWeeksFromDays,
};