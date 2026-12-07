const express = require('express');
const asyncHandler = require('../utils/asyncHandler');
const validate = require('../middlewares/validate');
const { requireAuth, requireRole } = require('../middlewares/auth');
const ctrl = require('../controllers/warehouse.controller');
const {
  createWarehouseSchema,
  updateWarehouseSchema,
  listQuerySchema,
} = require('../validators/warehouse.validator');

const router = express.Router();

const { z } = require('zod');

const myWarehouseUpdateSchema = z.object({
  name: z.string().min(1).max(191).optional(),
  companyName: z.string().max(191).nullable().optional(),
  logoUrl: z.string().nullable().optional(),
  logo_url: z.string().nullable().optional(),
  address: z.string().max(500).nullable().optional(),
  billingAddress: z.string().max(500).nullable().optional(),
  city: z.string().max(100).nullable().optional(),
  state: z.string().max(100).nullable().optional(),
  country: z.string().max(100).nullable().optional(),
  pincode: z.string().max(20).nullable().optional(),
  gstNumber: z.string().max(30).nullable().optional(),
  panNumber: z.string().max(30).nullable().optional(),
});

router.get('/me', requireAuth, asyncHandler(ctrl.getMyWarehouse));
router.patch(
  '/me',
  requireAuth,
  requireRole('WAREHOUSE_ADMIN', 'SUPER_ADMIN', 'ADMIN'),
  validate({ body: myWarehouseUpdateSchema }),
  asyncHandler(ctrl.updateMyWarehouse)
);

router.use(requireAuth, requireRole('SUPER_ADMIN'))

/**
 * @openapi
 * tags:
 *   - name: Warehouses (Super Admin)
 *     description: Warehouse management (multi-tenant)
 */

/**
 * @openapi
 * /api/warehouses:
 *   post:
 *     tags: [Warehouses (Super Admin)]
 *     summary: Create a warehouse (also creates its admin user + welcome email + WhatsApp share link)
 *     security: [{ bearerAuth: [] }]
 *     responses: { 201: { description: Created } }
 *   get:
 *     tags: [Warehouses (Super Admin)]
 *     summary: List warehouses (paginated, searchable)
 *     security: [{ bearerAuth: [] }]
 *     parameters:
 *       - in: query
 *         name: page
 *         schema: { type: integer, minimum: 1 }
 *       - in: query
 *         name: limit
 *         schema: { type: integer, minimum: 1, maximum: 100 }
 *       - in: query
 *         name: search
 *         schema: { type: string }
 *       - in: query
 *         name: status
 *         schema: { type: string, enum: [ACTIVE, DISABLED] }
 *     responses: { 200: { description: OK } }
 */
router.post('/', validate({ body: createWarehouseSchema }), asyncHandler(ctrl.createWarehouse));
router.get('/', validate({ query: listQuerySchema }), asyncHandler(ctrl.listWarehouses));

/**
 * @openapi
 * /api/warehouses/{id}:
 *   get:
 *     tags: [Warehouses (Super Admin)]
 *     summary: Get warehouse profile
 *     security: [{ bearerAuth: [] }]
 *     parameters: [ { in: path, name: id, required: true, schema: { type: string } } ]
 *     responses: { 200: { description: OK } }
 *   patch:
 *     tags: [Warehouses (Super Admin)]
 *     summary: Edit warehouse
 *     security: [{ bearerAuth: [] }]
 *     responses: { 200: { description: OK } }
 *   delete:
 *     tags: [Warehouses (Super Admin)]
 *     summary: Soft-delete warehouse (also disables & soft-deletes its admin users)
 *     security: [{ bearerAuth: [] }]
 *     responses: { 200: { description: OK } }
 */
router.get('/:id', asyncHandler(ctrl.getWarehouse));
router.patch('/:id', validate({ body: updateWarehouseSchema }), asyncHandler(ctrl.updateWarehouse));
router.delete('/:id', asyncHandler(ctrl.deleteWarehouse));

/**
 * @openapi
 * /api/warehouses/{id}/enable:
 *   post:
 *     tags: [Warehouses (Super Admin)]
 *     summary: Enable a warehouse (also enables its users)
 *     security: [{ bearerAuth: [] }]
 *     responses: { 200: { description: OK } }
 */
router.post('/:id/enable', asyncHandler(ctrl.enableWarehouse));

/**
 * @openapi
 * /api/warehouses/{id}/disable:
 *   post:
 *     tags: [Warehouses (Super Admin)]
 *     summary: Disable a warehouse (also disables its users)
 *     security: [{ bearerAuth: [] }]
 *     responses: { 200: { description: OK } }
 */
router.post('/:id/disable', asyncHandler(ctrl.disableWarehouse));

module.exports = router;
