const prisma = require('../config/prisma');

const customerRepo = {
  create: (data) => prisma.customer.create({ data, include: { profile: true } }),

  findById: (id, warehouseId) =>
    prisma.customer.findFirst({
      where: warehouseId ? { id, warehouseId, isDeleted: false } : { id, isDeleted: false },
      include: {
        profile: true,
        users: {
          where: { isDeleted: false },
          select: { id: true, email: true, status: true, lastLoginAt: true },
        },
      },
    }),

  findByEmailInWarehouse: (warehouseId, email) =>
    prisma.customer.findFirst({
      where: { warehouseId, businessEmail: email.toLowerCase(), isDeleted: false },
    }),

  update: (id, data) =>
    prisma.customer.update({ where: { id }, data, include: { profile: true } }),

  list: async ({ where, skip, take, orderBy }) => {
    const [items, total] = await Promise.all([
      prisma.customer.findMany({
        where,
        skip,
        take,
        orderBy,
        include: {
          profile: true,
          users: {
            where: { isDeleted: false },
            select: { id: true, email: true, status: true, lastLoginAt: true },
          },
        },
      }),
      prisma.customer.count({ where }),
    ]);
    return { items, total };
  },
};

module.exports = { customerRepo };
