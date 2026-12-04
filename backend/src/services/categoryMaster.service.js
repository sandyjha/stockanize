const prisma = require('../config/prisma');
const ApiError = require('../utils/ApiError');

async function list(warehouseId) {
  return prisma.categoryMaster.findMany({
    where: { warehouseId, isDeleted: false },
    orderBy: { name: 'asc' },
  });
}

async function create(warehouseId, { name, description }) {
  if (!name?.trim()) throw ApiError.badRequest('Category name is required');
  const cleanName = name.trim();
  const existing = await prisma.categoryMaster.findFirst({
    where: { warehouseId, name: cleanName, isDeleted: false },
  });
  if (existing) throw ApiError.conflict('Category already exists');

  return prisma.categoryMaster.create({
    data: { warehouseId, name: cleanName, description: description?.trim() || null },
  });
}

async function remove(warehouseId, id) {
  const existing = await prisma.categoryMaster.findFirst({
    where: { id, warehouseId, isDeleted: false },
  });
  if (!existing) throw ApiError.notFound('Category not found');
  return prisma.categoryMaster.update({
    where: { id },
    data: { isDeleted: true },
  });
}

module.exports = { list, create, remove };
