const prisma = require('../config/prisma');

const warehouseRepo = {
  create: (data) => prisma.warehouse.create({ data }),

  findById: (id, { includeDeleted = false } = {}) =>
    prisma.warehouse.findFirst({
      where: includeDeleted ? { id } : { id, isDeleted: false },
      include: {
        profile: true,
        admins: { where: { isDeleted: false, customerId: null }, include: { role: true } },
        _count: { select: { customers: { where: { isDeleted: false } } } },
      },
    }),

  findByEmail: (email) =>
    prisma.warehouse.findFirst({ where: { email: email.toLowerCase(), isDeleted: false } }),

  update: (id, data) => prisma.warehouse.update({ where: { id }, data, include: { profile: true } }),

  list: async ({ where, skip, take, orderBy }) => {
    const [items, total] = await Promise.all([
      prisma.warehouse.findMany({
        where,
        skip,
        take,
        orderBy,
        include: { profile: true, _count: { select: { customers: { where: { isDeleted: false } } } } },
      }),
      prisma.warehouse.count({ where }),
    ]);
    return { items, total };
  },

  softDelete: (id, deletedBy) =>
    prisma.warehouse.update({
      where: { id },
      data: {
        isDeleted: true,
        deletedAt: new Date(),
        status: 'DISABLED',
        updatedBy: deletedBy,
      },
    }),

  countActiveCustomers: (warehouseId) =>
    prisma.customer.count({
      where: { warehouseId, isDeleted: false, status: 'ACTIVE' },
    }),
};

module.exports = { warehouseRepo };
