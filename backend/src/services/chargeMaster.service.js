const prisma = require('../config/prisma');
const ApiError = require('../utils/ApiError');
const {
  parseTabularUpload,
  buildTabularBuffer,
  normalizeStatusInput,
} = require('../utils/tabularImportExport');

const CHARGE_IMPORT_COLUMNS = [
  { key: 'name', label: 'name', aliases: ['chargename', 'title'], required: true },
  { key: 'defaultAmount', label: 'defaultAmount', aliases: ['amount', 'rate', 'price', 'defaultamount'], required: false },
  { key: 'description', label: 'description', aliases: ['desc', 'notes'], required: false },
  { key: 'status', label: 'status', aliases: [], required: false },
];

const CHARGE_EXPORT_COLUMNS = [
  { key: 'name', header: 'name' },
  { key: 'defaultAmount', header: 'defaultAmount' },
  { key: 'description', header: 'description' },
  { key: 'status', header: 'status' },
];

async function list(warehouseId, { status } = {}) {
  if (!warehouseId) throw ApiError.forbidden('Warehouse context is required');
  const where = { warehouseId, isDeleted: false };
  if (status === 'ACTIVE' || status === 'DISABLED') where.status = status;
  return prisma.chargeMaster.findMany({
    where,
    orderBy: { createdAt: 'asc' },
  });
}

async function create(warehouseId, data) {
  if (!warehouseId) throw ApiError.forbidden('Warehouse context is required');
  if (!data.name || !data.name.trim()) {
    throw ApiError.badRequest('Charge name is required');
  }
  const cleanName = data.name.trim();
  const amt = data.defaultAmount !== undefined && data.defaultAmount !== '' ? Number(data.defaultAmount) : 0;
  if (Number.isNaN(amt) || amt < 0) {
    throw ApiError.badRequest('Default amount must be a non-negative number');
  }

  const existingActive = await prisma.chargeMaster.findFirst({
    where: { warehouseId, name: cleanName, isDeleted: false },
  });
  if (existingActive) {
    throw ApiError.conflict('Charge preset already exists');
  }

  return prisma.chargeMaster.create({
    data: {
      warehouseId,
      name: cleanName,
      defaultAmount: amt,
      description: data.description ? data.description.trim() : null,
      status: data.status === 'DISABLED' ? 'DISABLED' : 'ACTIVE',
    },
  });
}

async function update(warehouseId, id, data) {
  if (!warehouseId) throw ApiError.forbidden('Warehouse context is required');
  const existing = await prisma.chargeMaster.findFirst({
    where: { id, warehouseId, isDeleted: false },
  });
  if (!existing) throw ApiError.notFound('Charge preset not found');

  const nextName = data.name !== undefined ? data.name.trim() : existing.name;
  if (!nextName) throw ApiError.badRequest('Charge name is required');

  const conflict = await prisma.chargeMaster.findFirst({
    where: { warehouseId, name: nextName, isDeleted: false, id: { not: id } },
  });
  if (conflict) throw ApiError.conflict('Another charge preset with this name already exists');

  const nextAmount =
    data.defaultAmount !== undefined && data.defaultAmount !== ''
      ? Number(data.defaultAmount)
      : Number(existing.defaultAmount);
  if (Number.isNaN(nextAmount) || nextAmount < 0) {
    throw ApiError.badRequest('Default amount must be a non-negative number');
  }

  return prisma.chargeMaster.update({
    where: { id },
    data: {
      name: nextName,
      defaultAmount: nextAmount,
      description: data.description !== undefined ? (data.description ? data.description.trim() : null) : existing.description,
      status: data.status === 'ACTIVE' || data.status === 'DISABLED' ? data.status : existing.status,
    },
  });
}

async function setStatus(warehouseId, id, status) {
  if (!warehouseId) throw ApiError.forbidden('Warehouse context is required');
  const existing = await prisma.chargeMaster.findFirst({
    where: { id, warehouseId, isDeleted: false },
  });
  if (!existing) throw ApiError.notFound('Charge preset not found');
  return prisma.chargeMaster.update({
    where: { id },
    data: { status },
  });
}

async function remove(warehouseId, id) {
  if (!warehouseId) throw ApiError.forbidden('Warehouse context is required');
  const existing = await prisma.chargeMaster.findFirst({
    where: { id, warehouseId, isDeleted: false },
  });
  if (!existing) throw ApiError.notFound('Charge preset not found');

  return prisma.chargeMaster.update({
    where: { id },
    data: { isDeleted: true, status: 'DISABLED' },
  });
}

function generateTemplate(format = 'xlsx') {
  const sample = [
    { name: 'Loading & Unloading', defaultAmount: 500, description: 'Per dispatch handling charge', status: 'ACTIVE' },
    { name: 'Pallet Wrapping', defaultAmount: 250, description: 'Shrink wrap per pallet', status: 'ACTIVE' },
  ];
  return buildTabularBuffer(sample, CHARGE_EXPORT_COLUMNS, { format, sheetName: 'ChargeMaster' });
}

async function exportAll(warehouseId, { format = 'csv', status } = {}) {
  const items = await list(warehouseId, { status });
  const mapped = items.map((c) => ({
    name: c.name,
    defaultAmount: c.defaultAmount != null ? Number(c.defaultAmount) : 0,
    description: c.description || '',
    status: c.status,
  }));
  return buildTabularBuffer(mapped, CHARGE_EXPORT_COLUMNS, { format, sheetName: 'ChargeMaster' });
}

async function importFromFile(warehouseId, buffer, originalName, { dryRun = false } = {}) {
  if (!warehouseId) throw ApiError.forbidden('Warehouse context is required');
  const rows = parseTabularUpload(buffer, originalName, CHARGE_IMPORT_COLUMNS);

  const existingActive = await prisma.chargeMaster.findMany({
    where: { warehouseId, isDeleted: false },
    select: { id: true, name: true },
  });
  const activeSet = new Set(existingActive.map((r) => r.name.trim().toLowerCase()));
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
    const name = String(r.name || '').trim();
    const description = String(r.description || '').trim() || null;

    if (!name) {
      results.failed++;
      results.errors.push({ row: rowNum, field: 'name', message: 'Charge name is required' });
      continue;
    }
    if (name.length > 191) {
      results.failed++;
      results.errors.push({ row: rowNum, field: 'name', message: 'Charge name must be 191 characters or fewer' });
      continue;
    }

    const rawAmt = String(r.defaultAmount ?? '').trim();
    const amount = rawAmt === '' ? 0 : Number(rawAmt);
    if (Number.isNaN(amount) || amount < 0) {
      results.failed++;
      results.errors.push({
        row: rowNum,
        field: 'defaultAmount',
        message: `Invalid amount "${rawAmt}". Must be a non-negative number`,
      });
      continue;
    }

    const statusCheck = normalizeStatusInput(r.status, 'ACTIVE');
    if (!statusCheck.valid) {
      results.failed++;
      results.errors.push({ row: rowNum, field: 'status', message: statusCheck.message });
      continue;
    }

    const key = name.toLowerCase();
    if (seenInFile.has(key)) {
      results.failed++;
      results.errors.push({
        row: rowNum,
        field: 'name',
        message: `Duplicate charge "${name}" in file (first seen at row ${seenInFile.get(key)})`,
      });
      continue;
    }
    seenInFile.set(key, rowNum);

    if (activeSet.has(key)) {
      results.skipped++;
      results.skippedRows.push({ row: rowNum, name, message: 'Charge preset already exists' });
      continue;
    }

    results.valid++;
    if (dryRun) continue;

    try {
      await prisma.chargeMaster.create({
        data: {
          warehouseId,
          name,
          defaultAmount: amount,
          description,
          status: statusCheck.value,
        },
      });
      activeSet.add(key);
      results.created++;
    } catch (err) {
      results.failed++;
      results.errors.push({ row: rowNum, field: 'row', message: err.message });
    }
  }

  return results;
}

module.exports = {
  list,
  create,
  update,
  setStatus,
  remove,
  generateTemplate,
  exportAll,
  importFromFile,
};
