const express = require('express');
const asyncHandler = require('../utils/asyncHandler');
const validate = require('../middlewares/validate');
const { requireAuth, requireRole } = require('../middlewares/auth');
const prisma = require('../config/prisma');
const dispatchCtrl = require('../controllers/dispatch.controller');
const invoiceCtrl = require('../controllers/invoice.controller');
const { createDispatchSchema, updateDispatchSchema, listQuerySchema: dispatchListSchema } = require('../validators/dispatch.validator');
const { listQuerySchema: invListSchema } = require('../validators/invoice.validator');
const { z } = require('zod');
const { parsePagination } = require('../utils/pagination');
const { paginated } = require('../utils/apiResponse');
const ApiError = require('../utils/ApiError');
const dispatchService = require('../services/dispatch.service');
const router = express.Router();
router.use(requireAuth, requireRole('CUSTOMER'));

/**
 * @openapi
 * tags:
 *   - name: Customer (Mobile)
 *     description: Endpoints consumed by the Customer mobile app
 */

const inventoryQuery = z.object({
  page: z.coerce.number().int().min(1).default(1).optional(),
  limit: z.coerce.number().int().min(1).max(100).default(20).optional(),
  search: z.string().optional(),
  sortBy: z.enum(['createdAt', 'productName', 'inDate', 'availableQuantity']).default('createdAt').optional(),
  sortOrder: z.enum(['asc', 'desc']).default('desc').optional(),
});

/**
 * @openapi
 * /api/customer/inventory:
 *   get:
 *     tags: [Customer (Mobile)]
 *     summary: List approved inventory for this customer with full stock breakdown
 *     security: [{ bearerAuth: [] }]
 *     responses: { 200: { description: OK } }
 */
router.get(
  '/inventory',
  validate({ query: inventoryQuery }),
  asyncHandler(async (req, res) => {
    if (!req.user.customerId || !req.user.warehouseId) {
      throw ApiError.forbidden('Customer context missing');
    }
    const { page, limit, skip, take, orderBy, search } = parsePagination(req.query, {
      allowedSortFields: ['createdAt', 'productName', 'inDate', 'availableQuantity'],
      defaultSortBy: 'createdAt',
    });

    // Show all customer-approved inventory batches (even if availableQuantity is 0 due to pending/approved requests)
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
    const breakdownMap = new Map();

    if (inventoryIds.length > 0) {
      const dispatchItems = await prisma.dispatchRequestItem.findMany({
        where: {
          inventoryId: { in: inventoryIds },
          dispatchRequest: {
            isDeleted: false,
            status: { in: ['PENDING', 'APPROVED', 'DISPATCHED', 'COMPLETED'] },
          },
        },
        select: {
          inventoryId: true,
          requestedQuantity: true,
          dispatchRequest: {
            select: { status: true },
          },
        },
      });

      for (const row of dispatchItems) {
        const entry = breakdownMap.get(row.inventoryId) || {
          requestedQuantity: 0,
          approvedQuantity: 0,
          dispatchedQuantity: 0,
        };
        const qty = Number(row.requestedQuantity || 0);
        const st = row.dispatchRequest?.status;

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

    const enrichedItems = items.map((it) => {
      const stats = breakdownMap.get(it.id) || {
        requestedQuantity: 0,
        approvedQuantity: 0,
        dispatchedQuantity: 0,
      };
      const totalQty = it.cartonQuantity || 0;
      const calculatedAvailable = Math.max(
        0,
        totalQty - stats.requestedQuantity - stats.approvedQuantity - stats.dispatchedQuantity
      );

      return {
        ...it,
        availableQuantity: calculatedAvailable,
        ongoingRequestedQuantity: stats.requestedQuantity,
        approvedQuantity: stats.approvedQuantity,
        dispatchedQuantity: stats.dispatchedQuantity,
        perCartonPerDayRate: rate,
      };
    });

    return paginated(res, enrichedItems, { page, limit, total });
  })
);

/**
 * @openapi
 * /api/customer/dispatch-requests:
 *   post:
 *     tags: [Customer (Mobile)]
 *     summary: Create a new dispatch request (PENDING)
 *     security: [{ bearerAuth: [] }]
 *   get:
 *     tags: [Customer (Mobile)]
 *     summary: List customer's own dispatch requests
 *     security: [{ bearerAuth: [] }]
 */
router.post('/dispatch-requests', validate({ body: createDispatchSchema }), asyncHandler(dispatchCtrl.createByCustomer));
router.get('/dispatch-requests', validate({ query: dispatchListSchema }), asyncHandler(dispatchCtrl.listByCustomer));

/**
 * @openapi
 * /api/customer/dispatch-requests/{id}:
 *   get:
 *     tags: [Customer (Mobile)]
 *     summary: Get one dispatch request
 *     security: [{ bearerAuth: [] }]
 *   patch:
 *     tags: [Customer (Mobile)]
 *     summary: Edit a PENDING dispatch (items and/or notes)
 *     security: [{ bearerAuth: [] }]
 */
router.get('/dispatch-requests/:id', asyncHandler(dispatchCtrl.getByCustomer));
router.patch('/dispatch-requests/:id', validate({ body: updateDispatchSchema }), asyncHandler(dispatchCtrl.updateByCustomer));

/**
 * @openapi
 * /api/customer/dispatch-requests/{id}/cancel:
 *   post:
 *     tags: [Customer (Mobile)]
 *     summary: Cancel a PENDING dispatch request
 *     security: [{ bearerAuth: [] }]
 */
router.post('/dispatch-requests/:id/cancel', validate({ body: z.object({ cancellationNote: z.string().min(1).max(500) }) }), asyncHandler(dispatchCtrl.cancelByCustomer));

/**
 * @openapi
 * /api/customer/dispatch-history:
 *   get:
 *     tags: [Customer (Mobile)]
 *     summary: Combined Ongoing & Past Dispatch History for Mobile App
 *     security: [{ bearerAuth: [] }]
 */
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

/**
 * @openapi
 * /api/customer/invoices:
 *   get:
 *     tags: [Customer (Mobile)]
 *     summary: List invoices for this customer
 *     security: [{ bearerAuth: [] }]
 */
router.get('/invoices', validate({ query: invListSchema }), asyncHandler(invoiceCtrl.listByCustomer));

/**
 * @openapi
 * /api/customer/invoices/{id}:
 *   get:
 *     tags: [Customer (Mobile)]
 *     summary: Get an invoice with items and payments
 *     security: [{ bearerAuth: [] }]
 */
router.get('/invoices/:id', asyncHandler(invoiceCtrl.getByCustomer));

module.exports = router;