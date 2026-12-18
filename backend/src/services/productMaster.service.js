const prisma = require('../config/prisma');
const ApiError = require('../utils/ApiError');
const {
  parseTabularUpload,
  buildTabularBuffer,
  normalizeStatusInput,
} = require('../utils/tabularImportExport');

const PRODUCT_IMPORT_COLUMNS = [
  { key: 'name', label: 'name', aliases: ['productname', 'product', 'itemname'], required: true },
  { key: 'companyName', label: 'companyName', aliases: ['company', 'brand', 'companyname'], required: false },
  { key: 'sku', label: 'sku', aliases: ['itemcode', 'skucode'], required: false },
  { key: 'category', label: 'category', aliases: ['categoryname'], required: false },
  { key: 'description', label: 'description', aliases: ['notes', 'desc'], required: false },
  { key: 'status', label: 'status', aliases: [], required: false },
];

const PRODUCT_EXPORT_COLUMNS = [
  { key: 'name', header: 'name' },
  { key: 'companyName', header: 'companyName' },
  { key: 'sku', header: 'sku' },
  { key: 'category', header: 'category' },
  { key: 'description', header: 'description' },
  { key: 'status', header: 'status' },
];

function toPublic(p) {
  if (!p) return null;
  return {
    id: p.id,
    warehouseId: p.warehouseId,
    name: p.name,
    companyName: p.companyName,
    sku: p.sku,
    category: p.category,
    unit: p.unit,
    description: p.description,
    status: p.status,
    createdAt: p.createdAt,
    updatedAt: p.updatedAt,
  };
}

async function create(warehouseId, data, actor) {
  if (!warehouseId) throw ApiError.forbidden('Warehouse context is required');
  const cleanName = String(data.name || '').trim();
  if (!cleanName) throw ApiError.badRequest('Product name is required');
  const cleanCompany = data.companyName ? String(data.companyName).trim() : null;

  const existing = await prisma.productMaster.findFirst({
    where: { warehouseId, name: cleanName, companyName: cleanCompany },
  });
  if (existing) {
    if (!existing.isDeleted) {
      throw ApiError.conflict('Product already exists in master');
    }
    const restored = await prisma.productMaster.update({
      where: { id: existing.id },
      data: {
        isDeleted: false,
        status: data.status === 'DISABLED' ? 'DISABLED' : 'ACTIVE',
        sku: data.sku ? String(data.sku).trim() : null,
        category: data.category ? String(data.category).trim() : null,
        unit: data.unit ? String(data.unit).trim() : null,
        description: data.description ? String(data.description).trim() : null,
        updatedBy: actor ? actor.id : null,
      },
    });
    return toPublic(restored);
  }

  const p = await prisma.productMaster.create({
    data: {
      warehouseId,
      name: cleanName,
      companyName: cleanCompany,
      sku: data.sku ? String(data.sku).trim() : null,
      category: data.category ? String(data.category).trim() : null,
      unit: data.unit ? String(data.unit).trim() : null,
      description: data.description ? String(data.description).trim() : null,
      status: data.status === 'DISABLED' ? 'DISABLED' : 'ACTIVE',
      createdBy: actor ? actor.id : null,
      updatedBy: actor ? actor.id : null,
    },
  });
  return toPublic(p);
}

async function list({ warehouseId, where = {}, skip = 0, take = 100, orderBy = { createdAt: 'desc' } } = {}) {
  if (!warehouseId) throw ApiError.forbidden('Warehouse context is required');
  const finalWhere = { ...where, warehouseId, isDeleted: false };
  const [items, total] = await Promise.all([
    prisma.productMaster.findMany({ where: finalWhere, skip, take, orderBy }),
    prisma.productMaster.count({ where: finalWhere }),
  ]);
  return { items: items.map(toPublic), total };
}

async function update(warehouseId, id, data, actor) {
  if (!warehouseId) throw ApiError.forbidden('Warehouse context is required');
  const existing = await prisma.productMaster.findFirst({
    where: { id, warehouseId, isDeleted: false },
  });
  if (!existing) throw ApiError.notFound('Product not found');

  const nextName = data.name !== undefined ? String(data.name).trim() : existing.name;
  if (!nextName) throw ApiError.badRequest('Product name is required');
  const nextCompany =
    data.companyName !== undefined
      ? (data.companyName ? String(data.companyName).trim() : null)
      : existing.companyName;

  const conflict = await prisma.productMaster.findFirst({
    where: {
      warehouseId,
      name: nextName,
      companyName: nextCompany,
      id: { not: id },
    },
  });
  if (conflict && !conflict.isDeleted) {
    throw ApiError.conflict('Another product with this name and company already exists');
  }

  const updated = await prisma.$transaction(async (tx) => {
    if (conflict && conflict.isDeleted) {
      await tx.productMaster.delete({ where: { id: conflict.id } });
    }
    return tx.productMaster.update({
      where: { id },
      data: {
        name: nextName,
        companyName: nextCompany,
        sku: data.sku !== undefined ? (data.sku ? String(data.sku).trim() : null) : existing.sku,
        category: data.category !== undefined ? (data.category ? String(data.category).trim() : null) : existing.category,
        unit: data.unit !== undefined ? (data.unit ? String(data.unit).trim() : null) : existing.unit,
        description: data.description !== undefined ? (data.description ? String(data.description).trim() : null) : existing.description,
        status: data.status === 'ACTIVE' || data.status === 'DISABLED' ? data.status : existing.status,
        updatedBy: actor ? actor.id : null,
      },
    });
  });
  return toPublic(updated);
}

async function setStatus(warehouseId, id, status, actor) {
  if (!warehouseId) throw ApiError.forbidden('Warehouse context is required');
  const existing = await prisma.productMaster.findFirst({
    where: { id, warehouseId, isDeleted: false },
  });
  if (!existing) throw ApiError.notFound('Product not found');
  const updated = await prisma.productMaster.update({
    where: { id },
    data: { status, updatedBy: actor ? actor.id : null },
  });
  return toPublic(updated);
}

async function softDelete(warehouseId, id, actor) {
  if (!warehouseId) throw ApiError.forbidden('Warehouse context is required');
  const p = await prisma.productMaster.findFirst({
    where: { id, warehouseId, isDeleted: false },
  });
  if (!p) throw ApiError.notFound('Product not found');
  await prisma.productMaster.update({
    where: { id },
    data: { isDeleted: true, status: 'DISABLED', updatedBy: actor ? actor.id : null },
  });
  return { id, deleted: true };
}

async function importFromFile(warehouseId, buffer, originalName, actor, { dryRun = false } = {}) {
  if (!warehouseId) throw ApiError.forbidden('Warehouse context is required');
  const rows = parseTabularUpload(buffer, originalName, PRODUCT_IMPORT_COLUMNS);

  const existingAll = await prisma.productMaster.findMany({
    where: { warehouseId },
    select: { id: true, name: true, companyName: true, isDeleted: true },
  });
  const dbMap = new Map();
  for (const row of existingAll) {
    const key = `${row.name.trim().toLowerCase()}::${(row.companyName || '').trim().toLowerCase()}`;
    dbMap.set(key, row);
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
    const name = String(r.name || '').trim();
    const companyName = String(r.companyName || '').trim() || null;
    const sku = String(r.sku || '').trim() || null;
    const category = String(r.category || '').trim() || null;
    const unit = String(r.unit || '').trim() || null;
    const description = String(r.description || '').trim() || null;

    if (!name) {
      results.failed++;
      results.errors.push({ row: rowNum, field: 'name', message: 'Product name is required' });
      continue;
    }
    if (name.length > 200) {
      results.failed++;
      results.errors.push({ row: rowNum, field: 'name', message: 'Product name must be 200 characters or fewer' });
      continue;
    }
    if (companyName && companyName.length > 200) {
      results.failed++;
      results.errors.push({ row: rowNum, field: 'companyName', message: 'Company name must be 200 characters or fewer' });
      continue;
    }

    const statusCheck = normalizeStatusInput(r.status, 'ACTIVE');
    if (!statusCheck.valid) {
      results.failed++;
      results.errors.push({ row: rowNum, field: 'status', message: statusCheck.message });
      continue;
    }

    const dupKey = `${name.toLowerCase()}::${(companyName || '').toLowerCase()}`;
    if (seenInFile.has(dupKey)) {
      results.failed++;
      results.errors.push({
        row: rowNum,
        field: 'name',
        message: `Duplicate product "${name}"${companyName ? ` (${companyName})` : ''} in file (first seen at row ${seenInFile.get(dupKey)})`,
      });
      continue;
    }
    seenInFile.set(dupKey, rowNum);

    const dbMatch = dbMap.get(dupKey);
    if (dbMatch && !dbMatch.isDeleted) {
      results.skipped++;
      results.skippedRows.push({
        row: rowNum,
        name,
        message: `Already exists${companyName ? ` for ${companyName}` : ''}`,
      });
      continue;
    }

    results.valid++;
    if (dryRun) continue;

    try {
      if (dbMatch && dbMatch.isDeleted) {
        const restored = await prisma.productMaster.update({
          where: { id: dbMatch.id },
          data: {
            isDeleted: false,
            status: statusCheck.value,
            sku,
            category,
            unit: unit ? unit.toUpperCase() : null,
            description,
            updatedBy: actor ? actor.id : null,
          },
        });
        dbMap.set(dupKey, { ...restored, isDeleted: false });
      } else {
        const created = await prisma.productMaster.create({
          data: {
            warehouseId,
            name,
            companyName,
            sku,
            category,
            unit: unit ? unit.toUpperCase() : null,
            description,
            status: statusCheck.value,
            createdBy: actor ? actor.id : null,
            updatedBy: actor ? actor.id : null,
          },
        });
        dbMap.set(dupKey, { ...created, isDeleted: false });
      }
      results.created++;
    } catch (err) {
      results.failed++;
      results.errors.push({ row: rowNum, field: 'row', message: err.message });
    }
  }

  return results;
}

function generateTemplate(format = 'xlsx') {
  const sample = [
    { name: 'Sample Product A', companyName: 'Acme Ltd', sku: 'ACME-001', category: 'Electronics', description: 'Example product', status: 'ACTIVE' },
    { name: 'Sample Product B', companyName: 'Beta Corp', sku: 'BETA-002', category: 'FMCG', description: '', status: 'ACTIVE' },
  ];
  return buildTabularBuffer(sample, PRODUCT_EXPORT_COLUMNS, { format, sheetName: 'Products' });
}

async function exportAll(warehouseId, { format = 'csv', search = '', status = '' } = {}) {
  if (!warehouseId) throw ApiError.forbidden('Warehouse context is required');
  const where = { warehouseId, isDeleted: false };
  if (status) where.status = status;
  if (search) {
    where.OR = [
      { name: { contains: search } },
      { companyName: { contains: search } },
      { sku: { contains: search } },
    ];
  }
  const items = await prisma.productMaster.findMany({ where, orderBy: { createdAt: 'desc' } });
  return buildTabularBuffer(items, PRODUCT_EXPORT_COLUMNS, { format, sheetName: 'Products' });
}

module.exports = {
  create,
  list,
  update,
  setStatus,
  softDelete,
  importFromFile,
  generateTemplate,
  exportAll,
  toPublic,
};
