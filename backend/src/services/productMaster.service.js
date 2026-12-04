const prisma = require('../config/prisma');
const ApiError = require('../utils/ApiError');

function toPublic(p) {
  if (!p) return null;
  return {
    id: p.id,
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

async function create(data, actor) {
  const existing = await prisma.productMaster.findFirst({
    where: { name: data.name, companyName: data.companyName || null, isDeleted: false },
  });
  if (existing) throw ApiError.conflict('Product already exists in master');
  const p = await prisma.productMaster.create({
    data: {
      name: data.name,
      companyName: data.companyName || null,
      sku: data.sku || null,
      category: data.category || null,
      unit: data.unit || null,
      description: data.description || null,
      createdBy: actor ? actor.id : null,
      updatedBy: actor ? actor.id : null,
    },
  });
  return toPublic(p);
}

async function list({ where = {}, skip = 0, take = 100, orderBy = { createdAt: 'desc' } } = {}) {
  const finalWhere = { ...where, isDeleted: false };
  const [items, total] = await Promise.all([
    prisma.productMaster.findMany({ where: finalWhere, skip, take, orderBy }),
    prisma.productMaster.count({ where: finalWhere }),
  ]);
  return { items: items.map(toPublic), total };
}

async function update(id, data, actor) {
  const existing = await prisma.productMaster.findFirst({ where: { id, isDeleted: false } });
  if (!existing) throw ApiError.notFound('Product not found');
  const updated = await prisma.productMaster.update({
    where: { id },
    data: { ...data, updatedBy: actor ? actor.id : null },
  });
  return toPublic(updated);
}

async function softDelete(id, actor) {
  const p = await prisma.productMaster.findFirst({ where: { id, isDeleted: false } });
  if (!p) throw ApiError.notFound('Product not found');
  await prisma.productMaster.update({
    where: { id },
    data: { isDeleted: true, updatedBy: actor ? actor.id : null },
  });
  return { id, deleted: true };
}

/**
 * Import products from XLSX buffer.
 * Expected columns: name, companyName, sku, category, unit, description
 */
async function importFromExcel(buffer, actor) {
  const XLSX = require('xlsx');
  const wb = XLSX.read(buffer, { type: 'buffer' });
  const sheet = wb.Sheets[wb.SheetNames[0]];
  const rows = XLSX.utils.sheet_to_json(sheet, { defval: '' });

  const results = { total: rows.length, created: 0, skipped: 0, failed: 0, errors: [] };
  for (let i = 0; i < rows.length; i++) {
    const r = rows[i];
    const name = String(r.name || r.Name || r.productName || r['Product Name'] || '').trim();
    const companyName = String(r.companyName || r['Company Name'] || r.company || '').trim() || null;
    if (!name) {
      results.failed++;
      results.errors.push({ row: i + 2, message: 'Missing product name' });
      continue;
    }
    try {
      const existing = await prisma.productMaster.findFirst({ where: { name, companyName, isDeleted: false } });
      if (existing) { results.skipped++; continue; }
      await prisma.productMaster.create({
        data: {
          name,
          companyName,
          sku: String(r.sku || r.SKU || '').trim() || null,
          category: String(r.category || r.Category || '').trim() || null,
          unit: String(r.unit || r.Unit || '').trim() || null,
          description: String(r.description || r.Description || '').trim() || null,
          createdBy: actor ? actor.id : null,
          updatedBy: actor ? actor.id : null,
        },
      });
      results.created++;
    } catch (err) {
      results.failed++;
      results.errors.push({ row: i + 2, message: err.message });
    }
  }
  return results;
}

function generateTemplate() {
  const XLSX = require('xlsx');
  const wb = XLSX.utils.book_new();
  const data = [
    { name: 'Sample Product A', companyName: 'Acme Ltd', sku: 'ACME-001', category: 'Electronics', unit: 'PCS', description: 'Example row' },
    { name: 'Sample Product B', companyName: 'Beta Corp', sku: 'BETA-002', category: 'FMCG', unit: 'BOX', description: '' },
  ];
  const ws = XLSX.utils.json_to_sheet(data);
  XLSX.utils.book_append_sheet(wb, ws, 'Products');
  return XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' });
}

module.exports = { create, list, update, softDelete, importFromExcel, generateTemplate, toPublic };
