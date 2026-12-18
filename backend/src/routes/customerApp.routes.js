const express = require('express');
const asyncHandler = require('../utils/asyncHandler');
const validate = require('../middlewares/validate');
const { requireAuth, requireRole } = require('../middlewares/auth');
const prisma = require('../config/prisma');
const authService = require('../services/auth.service');
const { updateProfileSchema } = require('../validators/profile.validator');
const dispatchCtrl = require('../controllers/dispatch.controller');
const invoiceCtrl = require('../controllers/invoice.controller');
const { createDispatchSchema, updateDispatchSchema, listQuerySchema: dispatchListSchema } = require('../validators/dispatch.validator');
const { listQuerySchema: invListSchema } = require('../validators/invoice.validator');
const { z } = require('zod');
const { parsePagination } = require('../utils/pagination');
const { paginated, ok } = require('../utils/apiResponse');
const ApiError = require('../utils/ApiError');
const dispatchService = require('../services/dispatch.service');

const router = express.Router();
router.use(requireAuth, requireRole('CUSTOMER'));

/**
- @openapi
- tags:
-   - name: Customer (Mobile)
-     description: Endpoints consumed by the Customer mobile app
 */

const inventoryQuery = z.object({
  page: z.coerce.number().int().min(1).default(1).optional(),
  limit: z.coerce.number().int().min(1).max(100).default(20).optional(),
  search: z.string().optional(),
  sortBy: z.enum(['createdAt', 'updatedAt', 'productName', 'inDate', 'availableQuantity']).default('updatedAt').optional(),
  sortOrder: z.enum(['asc', 'desc']).default('desc').optional(),
});

router.get(
  '/profile',
  asyncHandler(async (req, res) => {
    const profile = await authService.getProfile(req.user.id);
    return ok(res, profile);
  })
);

router.patch(
  '/profile',
  validate({ body: updateProfileSchema }),
  asyncHandler(async (req, res) => {
    const profile = await authService.updateProfileData(
      req.user.id,
      req.user.customerId,
      req.body,
      req.user.id
    );
    return ok(res, profile, 'Profile updated');
  })
);

/**
- @openapi
- /api/customer/inventory:
-   get:
-     tags: [Customer (Mobile)]
-     summary: List approved inventory for this customer with full stock breakdown & panel unit
-     security: [{ bearerAuth: [] }]
-     responses: { 200: { description: OK } }
 */
router.get(
  '/inventory',
  validate({ query: inventoryQuery }),
  asyncHandler(async (req, res) => {
    if (!req.user.customerId || !req.user.warehouseId) {
      throw ApiError.forbidden('Customer context missing');
    }
    const { page, limit, skip, take, orderBy, search } = parsePagination(req.query, {
      allowedSortFields: ['createdAt', 'updatedAt', 'productName', 'inDate', 'availableQuantity'],
      defaultSortBy: 'updatedAt',
    });

    const where = {
      warehouseId: req.user.warehouseId,
      isDeleted: false,
      customerId: req.user.customerId,
      approvalStatus: 'APPROVED',
    };

    if (search) {
      where.OR = [
        { productName: { contains: search } },
        { companyName: { contains: search } },
        { batchNumber: { contains: search } },
      ];
    }

    const [items, total, customer] = await Promise.all([
      prisma.inventory.findMany({ where, skip, take, orderBy }),
      prisma.inventory.count({ where }),
      prisma.customer.findUnique({
        where: { id: req.user.customerId },
        select: { perCartonPerDayRate: true },
      }),
    ]);

    const inventoryIds = items.map((it) => it.id);
    const productNames = [...new Set(items.map((it) => it.productName).filter(Boolean))];
    const breakdownMap = new Map();

    const productMasters = productNames.length > 0
      ? await prisma.productMaster.findMany({
          where: {
            warehouseId: req.user.warehouseId,
            isDeleted: false,
            name: { in: productNames },
          },
          select: { name: true, unit: true },
        })
      : [];

    const unitMap = new Map(
      productMasters.map((pm) => [(pm.name || '').trim().toLowerCase(), pm.unit])
    );

    if (inventoryIds.length > 0) {
      const dispatchItems = await prisma.dispatchRequestItem.findMany({
        where: {
          inventoryId: { in: inventoryIds },
          dispatchRequest: {
            isDeleted: false,
          },
        },
        select: {
          inventoryId: true,
          requestedQuantity: true,
          dispatchRequest: {
            select: { status: true, updatedAt: true, createdAt: true },
          },
        },
      });

      for (const row of dispatchItems) {
        const entry = breakdownMap.get(row.inventoryId) || {
          requestedQuantity: 0,
          approvedQuantity: 0,
          dispatchedQuantity: 0,
          latestDispatchActivity: null,
        };
        const qty = Number(row.requestedQuantity || 0);
        const st = row.dispatchRequest?.status;
        const drTime = row.dispatchRequest?.updatedAt || row.dispatchRequest?.createdAt;

        if (drTime && (!entry.latestDispatchActivity || new Date(drTime) > new Date(entry.latestDispatchActivity))) {
          entry.latestDispatchActivity = drTime;
        }

        if (st === 'PENDING') {
          entry.requestedQuantity += qty;
        } else if (st === 'APPROVED') {
          entry.approvedQuantity += qty;
        } else if (st === 'DISPATCHED' || st === 'COMPLETED') {
          entry.dispatchedQuantity += qty;
        }
        breakdownMap.set(row.inventoryId, entry);
      }
    }

    const rate = customer?.perCartonPerDayRate != null ? Number(customer.perCartonPerDayRate) : null;

    const enrichedItems = items
      .map((it) => {
        const stats = breakdownMap.get(it.id) || {
          requestedQuantity: 0,
          approvedQuantity: 0,
          dispatchedQuantity: 0,
          latestDispatchActivity: null,
        };
        const totalQty = it.cartonQuantity || 0;
        const calculatedAvailable = Math.max(
          0,
          totalQty - stats.requestedQuantity - stats.approvedQuantity - stats.dispatchedQuantity
        );

        const invTime = it.updatedAt || it.createdAt;
        const lastActivityAt =
          stats.latestDispatchActivity && new Date(stats.latestDispatchActivity) > new Date(invTime)
            ? stats.latestDispatchActivity
            : invTime;

        const panelUnit =
          (it.unit && String(it.unit).trim()) ||
          unitMap.get((it.productName || '').trim().toLowerCase()) ||
          'CTN';

        return {
          ...it,
          unit: panelUnit,
          lastActivityAt,
          availableQuantity: calculatedAvailable,
          ongoingRequestedQuantity: stats.requestedQuantity,
          approvedQuantity: stats.approvedQuantity,
          dispatchedQuantity: stats.dispatchedQuantity,
          perCartonPerDayRate: rate,
        };
      })
      .sort((a, b) => new Date(b.lastActivityAt) - new Date(a.lastActivityAt));

    return paginated(res, enrichedItems, { page, limit, total });
  })
);

router.post('/dispatch-requests', validate({ body: createDispatchSchema }), asyncHandler(dispatchCtrl.createByCustomer));
router.get('/dispatch-requests', validate({ query: dispatchListSchema }), asyncHandler(dispatchCtrl.listByCustomer));
router.get('/dispatch-requests/:id', asyncHandler(dispatchCtrl.getByCustomer));
router.patch('/dispatch-requests/:id', validate({ body: updateDispatchSchema }), asyncHandler(dispatchCtrl.updateByCustomer));
router.post('/dispatch-requests/:id/cancel', validate({ body: z.object({ cancellationNote: z.string().min(1).max(500) }) }), asyncHandler(dispatchCtrl.cancelByCustomer));

router.get(
  '/dispatch-history',
  asyncHandler(async (req, res) => {
    const customerId = req.user.customerId;
    if (!customerId) throw ApiError.forbidden('Customer context missing');

    const limit = req.query.limit ? parseInt(req.query.limit, 10) : 50;

    const result = await dispatchService.getCustomerDispatchesGrouped(
      customerId,
      { limit }
    );

    return res.status(200).json({
      success: true,
      message: 'OK',
      data: {
        ongoing: result.ongoing || [],
        past: result.past || [],
      },
    });
  })
);

router.get('/invoices', validate({ query: invListSchema }), asyncHandler(invoiceCtrl.listByCustomer));
router.get('/invoices/:id', asyncHandler(invoiceCtrl.getByCustomer));

module.exports = router;