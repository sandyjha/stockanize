const prisma = require('../config/prisma');
const ApiError = require('../utils/ApiError');
const {
  parseTabularUpload,
  buildTabularBuffer,
  normalizeStatusInput,
} = require('../utils/tabularImportExport');

const COMPANY_IMPORT_COLUMNS = [
  { key: 'name', label: 'name', aliases: ['companyname', 'company', 'brand'], required: true },
  { key: 'description', label: 'description', aliases: ['desc', 'notes'], required: false },
  { key: 'status', label: 'status', aliases: [], required: false },
];

const COMPANY_EXPORT_COLUMNS = [
  { key: 'name', header: 'name' },
  { key: 'description', header: 'description' },
  { key: 'status', header: 'status' },
];

async function list(warehouseId, { status } = {}) {
  if (!warehouseId) throw ApiError.forbidden('Warehouse context is required');
  const where = { warehouseId, isDeleted: false };
  if (status === 'ACTIVE' || status === 'DISABLED') where.status = status;
  return prisma.companyMaster.findMany({
    where,
    orderBy: { name: 'asc' },
  });
}

async function create(warehouseId, { name, description, status }) {
  if (!warehouseId) throw ApiError.forbidden('Warehouse context is required');
  if (!name?.trim()) throw ApiError.badRequest('Company name is required');
  const cleanName = name.trim();
  const cleanDesc = description?.trim() || null;
  const cleanStatus = status === 'DISABLED' ? 'DISABLED' : 'ACTIVE';

  const existing = await prisma.companyMaster.findFirst({
    where: { warehouseId, name: cleanName },
  });
  if (existing) {
    if (!existing.isDeleted) throw ApiError.conflict('Company already exists');
    return prisma.companyMaster.update({
      where: { id: existing.id },
      data: { isDeleted: false, status: cleanStatus, name: cleanName, description: cleanDesc },
    });
  }

  return prisma.companyMaster.create({
    data: { warehouseId, name: cleanName, description: cleanDesc, status: cleanStatus },
  });
}

async function update(warehouseId, id, { name, description, status }) {
  if (!warehouseId) throw ApiError.forbidden('Warehouse context is required');
  const existing = await prisma.companyMaster.findFirst({
    where: { id, warehouseId, isDeleted: false },
  });
  if (!existing) throw ApiError.notFound('Company not found');

  const cleanName = name !== undefined ? name?.trim() : existing.name;
  if (!cleanName) throw ApiError.badRequest('Company name is required');
  const cleanDesc = description !== undefined ? (description?.trim() || null) : existing.description;
  const cleanStatus = status === 'ACTIVE' || status === 'DISABLED' ? status : existing.status;

  const conflict = await prisma.companyMaster.findFirst({
    where: { warehouseId, name: cleanName, id: { not: id } },
  });
  if (conflict && !conflict.isDeleted) {
    throw ApiError.conflict('Company already exists');
  }

  return prisma.$transaction(async (tx) => {
    if (conflict && conflict.isDeleted) {
      await tx.companyMaster.delete({ where: { id: conflict.id } });
    }

    const updated = await tx.companyMaster.update({
      where: { id },
      data: { name: cleanName, description: cleanDesc, status: cleanStatus },
    });

    if (existing.name !== cleanName) {
      const affectedProducts = await tx.productMaster.findMany({
        where: { warehouseId, companyName: existing.name },
        select: { id: true, name: true },
      });
      for (const prod of affectedProducts) {
        const prodConflict = await tx.productMaster.findFirst({
          where: { warehouseId, name: prod.name, companyName: cleanName, id: { not: prod.id } },
          select: { id: true, isDeleted: true },
        });
        if (!prodConflict) {
          await tx.productMaster.update({
            where: { id: prod.id },
            data: { companyName: cleanName },
          });
        } else if (prodConflict.isDeleted) {
          await tx.productMaster.delete({ where: { id: prodConflict.id } });
          await tx.productMaster.update({
            where: { id: prod.id },
            data: { companyName: cleanName },
          });
        }
      }
    }

    return updated;
  });
}

async function setStatus(warehouseId, id, status) {
  if (!warehouseId) throw ApiError.forbidden('Warehouse context is required');
  const existing = await prisma.companyMaster.findFirst({
    where: { id, warehouseId, isDeleted: false },
  });
  if (!existing) throw ApiError.notFound('Company not found');
  return prisma.companyMaster.update({
    where: { id },
    data: { status },
  });
}

async function remove(warehouseId, id) {
  if (!warehouseId) throw ApiError.forbidden('Warehouse context is required');
  const existing = await prisma.companyMaster.findFirst({
    where: { id, warehouseId, isDeleted: false },
  });
  if (!existing) throw ApiError.notFound('Company not found');
  return prisma.companyMaster.update({
    where: { id },
    data: { isDeleted: true, status: 'DISABLED' },
  });
}

function generateTemplate(format = 'xlsx') {
  const sample = [
    { name: 'Acme Pharma', description: 'Pharmaceutical manufacturer', status: 'ACTIVE' },
    { name: 'FreshFoods Ltd', description: 'FMCG & packaged goods', status: 'ACTIVE' },
  ];
  return buildTabularBuffer(sample, COMPANY_EXPORT_COLUMNS, { format, sheetName: 'Companies' });
}

async function exportAll(warehouseId, { format = 'csv', status } = {}) {
  const items = await list(warehouseId, { status });
  return buildTabularBuffer(items, COMPANY_EXPORT_COLUMNS, { format, sheetName: 'Companies' });
}

async function importFromFile(warehouseId, buffer, originalName, { dryRun = false } = {}) {
  if (!warehouseId) throw ApiError.forbidden('Warehouse context is required');
  const rows = parseTabularUpload(buffer, originalName, COMPANY_IMPORT_COLUMNS);

  const existingAll = await prisma.companyMaster.findMany({
    where: { warehouseId },
    select: { id: true, name: true, isDeleted: true },
  });
  const dbMap = new Map(existingAll.map((r) => [r.name.trim().toLowerCase(), r]));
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
      results.errors.push({ row: rowNum, field: 'name', message: 'Company name is required' });
      continue;
    }
    if (name.length > 191) {
      results.failed++;
      results.errors.push({ row: rowNum, field: 'name', message: 'Company name must be 191 characters or fewer' });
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
        message: `Duplicate company "${name}" in file (first seen at row ${seenInFile.get(key)})`,
      });
      continue;
    }
    seenInFile.set(key, rowNum);

    const dbMatch = dbMap.get(key);
    if (dbMatch && !dbMatch.isDeleted) {
      results.skipped++;
      results.skippedRows.push({ row: rowNum, name, message: 'Company already exists' });
      continue;
    }

    results.valid++;
    if (dryRun) continue;

    try {
      if (dbMatch && dbMatch.isDeleted) {
        const restored = await prisma.companyMaster.update({
          where: { id: dbMatch.id },
          data: { isDeleted: false, name, description, status: statusCheck.value },
        });
        dbMap.set(key, { ...restored, isDeleted: false });
      } else {
        const created = await prisma.companyMaster.create({
          data: { warehouseId, name, description, status: statusCheck.value },
        });
        dbMap.set(key, { ...created, isDeleted: false });
      }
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
