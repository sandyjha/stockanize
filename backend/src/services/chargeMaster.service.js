const prisma = require('../config/prisma');
const ApiError = require('../utils/ApiError');

async function list(warehouseId) {
  return prisma.chargeMaster.findMany({
    where: { warehouseId, isDeleted: false },
    orderBy: { createdAt: 'asc' },
  });
}

async function create(warehouseId, data) {
  if (!data.name || !data.name.trim()) {
    throw ApiError.badRequest('Charge name is required');
  }
  return prisma.chargeMaster.create({
    data: {
      warehouseId,
      name: data.name.trim(),
      defaultAmount: data.defaultAmount !== undefined && data.defaultAmount !== '' ? Number(data.defaultAmount) : 0,
      description: data.description ? data.description.trim() : null,
    },
  });
}

async function update(warehouseId, id, data) {
  const existing = await prisma.chargeMaster.findFirst({
    where: { id, warehouseId, isDeleted: false },
  });
  if (!existing) throw ApiError.notFound('Charge preset not found');

  return prisma.chargeMaster.update({
    where: { id },
    data: {
      name: data.name !== undefined ? data.name.trim() : existing.name,
      defaultAmount: data.defaultAmount !== undefined && data.defaultAmount !== '' ? Number(data.defaultAmount) : existing.defaultAmount,
      description: data.description !== undefined ? (data.description ? data.description.trim() : null) : existing.description,
    },
  });
}

async function remove(warehouseId, id) {
  const existing = await prisma.chargeMaster.findFirst({
    where: { id, warehouseId, isDeleted: false },
  });
  if (!existing) throw ApiError.notFound('Charge preset not found');

  return prisma.chargeMaster.update({
    where: { id },
    data: { isDeleted: true },
  });
}

module.exports = { list, create, update, remove };
