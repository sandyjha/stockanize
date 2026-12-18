const express = require('express');
const multer = require('multer');
const asyncHandler = require('../utils/asyncHandler');
const validate = require('../middlewares/validate');
const { requireAuth, requireRole } = require('../middlewares/auth');
const ctrl = require('../controllers/inventory.controller');
const {
  createInventorySchema,
  updateInventorySchema,
  adjustQuantitySchema,
  rejectStockSchema,
  listQuerySchema,
} = require('../validators/inventory.validator');

const router = express.Router();
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 10 * 1024 * 1024 } });
router.use(requireAuth);

/**
 * @openapi
 * tags:
 *   - name: Inventory (Warehouse Admin)
 *     description: Manage inventory batches within a warehouse
 *   - name: Inventory Approval (Customer)
 *     description: Client stock approval & in-app notifications
 */

// ================= CLIENT (CUSTOMER) ROUTES =================

/**
 * @openapi
 * /api/inventory/pending-approvals:
 *   get:
 *     tags: [Inventory Approval (Customer)]
 *     summary: List stock entries awaiting customer approval
 *     security: [{ bearerAuth: [] }]
 *     responses: { 200: { description: OK } }
 */
router.get('/pending-approvals', requireRole('CUSTOMER'), asyncHandler(ctrl.pendingApprovals));

/**
 * @openapi
 * /api/inventory/notifications:
 *   get:
 *     tags: [Inventory Approval (Customer)]
 *     summary: Get in-app notifications and unread count for logged-in customer
 *     security: [{ bearerAuth: [] }]
 *     responses: { 200: { description: OK } }
 */
router.get('/notifications', requireRole('CUSTOMER'), asyncHandler(ctrl.getNotifications));

/**
 * @openapi
 * /api/inventory/notifications/read:
 *   patch:
 *     tags: [Inventory Approval (Customer)]
 *     summary: Mark one or all customer notifications as read
 *     security: [{ bearerAuth: [] }]
 *     responses: { 200: { description: OK } }
 */
router.patch('/notifications/read', requireRole('CUSTOMER'), asyncHandler(ctrl.markNotificationsRead));

/**
 * @openapi
 * /api/inventory/{id}/approve:
 *   post:
 *     tags: [Inventory Approval (Customer)]
 *     summary: Approve pending stock entry (makes availableQuantity live)
 *     security: [{ bearerAuth: [] }]
 *     parameters: [ { in: path, name: id, required: true, schema: { type: string } } ]
 *     responses: { 200: { description: Approved } }
 */
router.post('/:id/approve', requireRole('CUSTOMER'), asyncHandler(ctrl.approveStock));

/**
 * @openapi
 * /api/inventory/{id}/reject:
 *   post:
 *     tags: [Inventory Approval (Customer)]
 *     summary: Reject pending stock entry with optional reason
 *     security: [{ bearerAuth: [] }]
 *     parameters: [ { in: path, name: id, required: true, schema: { type: string } } ]
 *     responses: { 200: { description: Rejected } }
 */
router.post('/:id/reject', requireRole('CUSTOMER'), validate({ body: rejectStockSchema }), asyncHandler(ctrl.rejectStock));

// ================= WAREHOUSE ADMIN ROUTES =================

/**
 * @openapi
 * /api/inventory:
 *   post:
 *     tags: [Inventory (Warehouse Admin)]
 *     summary: Add inventory batch (created as PENDING_APPROVAL until customer approves)
 *     security: [{ bearerAuth: [] }]
 *     responses: { 201: { description: Created } }
 *   get:
 *     tags: [Inventory (Warehouse Admin)]
 *     summary: List inventory (paginated, searchable by product/company/batch, filter by customerId & approvalStatus)
 *     security: [{ bearerAuth: [] }]
 *     parameters:
 *       - in: query
 *         name: page
 *         schema: { type: integer }
 *       - in: query
 *         name: limit
 *         schema: { type: integer }
 *       - in: query
 *         name: search
 *         schema: { type: string }
 *       - in: query
 *         name: customerId
 *         schema: { type: string, format: uuid }
 *       - in: query
 *         name: approvalStatus
 *         schema: { type: string, enum: [PENDING_APPROVAL, APPROVED, REJECTED] }
 *     responses: { 200: { description: OK } }
 */
router.post('/', requireRole('WAREHOUSE_ADMIN'), validate({ body: createInventorySchema }), asyncHandler(ctrl.create));
router.get('/', requireRole('WAREHOUSE_ADMIN'), validate({ query: listQuerySchema }), asyncHandler(ctrl.list));
router.get('/template', requireRole('WAREHOUSE_ADMIN'), asyncHandler(ctrl.downloadTemplate));
router.get('/export', requireRole('WAREHOUSE_ADMIN'), asyncHandler(ctrl.exportInventory));
router.post('/import', requireRole('WAREHOUSE_ADMIN'), upload.single('file'), asyncHandler(ctrl.importInventory));

/**
 * @openapi
 * /api/inventory/{id}:
 *   get:
 *     tags: [Inventory (Warehouse Admin)]
 *     summary: Get inventory + full transaction history
 *     security: [{ bearerAuth: [] }]
 *     parameters: [ { in: path, name: id, required: true, schema: { type: string } } ]
 *     responses: { 200: { description: OK } }
 *   patch:
 *     tags: [Inventory (Warehouse Admin)]
 *     summary: Edit inventory metadata (product, company, batch, inDate, customer)
 *     security: [{ bearerAuth: [] }]
 *     responses: { 200: { description: OK } }
 *   delete:
 *     tags: [Inventory (Warehouse Admin)]
 *     summary: Soft-delete an inventory batch
 *     security: [{ bearerAuth: [] }]
 *     responses: { 200: { description: OK } }
 */
router.get('/:id', requireRole('WAREHOUSE_ADMIN'), asyncHandler(ctrl.get));
router.patch('/:id', requireRole('WAREHOUSE_ADMIN'), validate({ body: updateInventorySchema }), asyncHandler(ctrl.update));
router.delete('/:id', requireRole('WAREHOUSE_ADMIN'), asyncHandler(ctrl.del));

/**
 * @openapi
 * /api/inventory/{id}/increase:
 *   post:
 *     tags: [Inventory (Warehouse Admin)]
 *     summary: Increase available quantity (also increases cartonQuantity total)
 *     security: [{ bearerAuth: [] }]
 *     requestBody: { required: true, content: { application/json: { schema: { type: object, required: [quantity], properties: { quantity: { type: integer }, reason: { type: string } } } } } }
 *     responses: { 200: { description: OK } }
 */
router.post('/:id/increase', requireRole('WAREHOUSE_ADMIN'), validate({ body: adjustQuantitySchema }), asyncHandler(ctrl.increase));

/**
 * @openapi
 * /api/inventory/{id}/decrease:
 *   post:
 *     tags: [Inventory (Warehouse Admin)]
 *     summary: Decrease available quantity (returns 400 if it would go below zero)
 *     security: [{ bearerAuth: [] }]
 *     responses: { 200: { description: OK } }
 */
router.post('/:id/decrease', requireRole('WAREHOUSE_ADMIN'), validate({ body: adjustQuantitySchema }), asyncHandler(ctrl.decrease));

module.exports = router;