const prisma = require('../config/prisma');
const ApiError = require('../utils/ApiError');

async function list(warehouseId) {
  return prisma.companyMaster.findMany({
    where: { warehouseId, isDeleted: false },
    orderBy: { name: 'asc' },
  });
}

async function create(warehouseId, { name, description }) {
  if (!name?.trim()) throw ApiError.badRequest('Company name is required');
  const cleanName = name.trim();
  const existing = await prisma.companyMaster.findFirst({
    where: { warehouseId, name: cleanName, isDeleted: false },
  });
  if (existing) throw ApiError.conflict('Company already exists');

  return prisma.companyMaster.create({
    data: { warehouseId, name: cleanName, description: description?.trim() || null },
  });
}

async function remove(warehouseId, id) {
  const existing = await prisma.companyMaster.findFirst({
    where: { id, warehouseId, isDeleted: false },
  });
  if (!existing) throw ApiError.notFound('Company not found');
  return prisma.companyMaster.update({
    where: { id },
    data: { isDeleted: true },
  });
}

module.exports = { list, create, remove };
