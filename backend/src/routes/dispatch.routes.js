const express = require('express');
const asyncHandler = require('../utils/asyncHandler');
const validate = require('../middlewares/validate');
const { requireAuth, requireRole } = require('../middlewares/auth');
const ctrl = require('../controllers/dispatch.controller');
const {
  rejectSchema, approveSchema, bulkApproveSchema, bulkRejectSchema, completeSchema, listQuerySchema,
} = require('../validators/dispatch.validator');

const router = express.Router();
router.use(requireAuth, requireRole('WAREHOUSE_ADMIN'));

/**
 * @openapi
 * tags:
 *   - name: Dispatch (Warehouse Admin)
 *     description: Approve, reject, or complete dispatch requests. Completion generates the GST invoice.
 */

/**
 * @openapi
 * /api/dispatch-requests:
 *   get:
 *     tags: [Dispatch (Warehouse Admin)]
 *     summary: List dispatch requests for this warehouse
 *     security: [{ bearerAuth: [] }]
 *     parameters:
 *       - in: query
 *         name: status
 *         schema: { type: string, enum: [PENDING, APPROVED, REJECTED, COMPLETED, CANCELLED] }
 *       - in: query
 *         name: customerId
 *         schema: { type: string }
 *       - in: query
 *         name: page
 *         schema: { type: integer }
 *       - in: query
 *         name: limit
 *         schema: { type: integer }
 *     responses: { 200: { description: OK } }
 */
router.get('/', validate({ query: listQuerySchema }), asyncHandler(ctrl.listByWarehouse));
router.post('/bulk-approve', validate({ body: bulkApproveSchema }), asyncHandler(ctrl.bulkApprove));
router.post('/bulk-reject', validate({ body: bulkRejectSchema }), asyncHandler(ctrl.bulkReject));

/**
 * @openapi
 * /api/dispatch-requests/{id}:
 *   get:
 *     tags: [Dispatch (Warehouse Admin)]
 *     summary: Get a dispatch request with items and invoice link
 *     security: [{ bearerAuth: [] }]
 *     parameters: [ { in: path, name: id, required: true, schema: { type: string } } ]
 *     responses: { 200: { description: OK } }
 */
router.get('/:id', asyncHandler(ctrl.getByWarehouse));

/**
 * @openapi
 * /api/dispatch-requests/{id}/approve:
 *   post:
 *     tags: [Dispatch (Warehouse Admin)]
 *     summary: Approve dispatch — automatically DECREASES inventory & records DISPATCH transactions
 *     security: [{ bearerAuth: [] }]
 *     requestBody: { content: { application/json: { schema: { type: object, properties: { dispatchDate: { type: string, format: date-time } } } } } }
 *     responses: { 200: { description: OK }, 400: { description: Insufficient quantity or not PENDING } }
 */
router.post('/:id/approve', validate({ body: approveSchema }), asyncHandler(ctrl.approve));

/**
 * @openapi
 * /api/dispatch-requests/{id}/reject:
 *   post:
 *     tags: [Dispatch (Warehouse Admin)]
 *     summary: Reject a PENDING dispatch with a reason
 *     security: [{ bearerAuth: [] }]
 *     requestBody: { required: true, content: { application/json: { schema: { type: object, required: [rejectionReason], properties: { rejectionReason: { type: string } } } } } }
 *     responses: { 200: { description: OK } }
 */
router.post('/:id/reject', validate({ body: rejectSchema }), asyncHandler(ctrl.reject));

/**
 * @openapi
 * /api/dispatch-requests/{id}/complete:
 *   post:
 *     tags: [Dispatch (Warehouse Admin)]
 *     summary: Complete an APPROVED dispatch — AUTO-GENERATES the GST invoice (rate × qty × storageDays + additional charges + GST)
 *     security: [{ bearerAuth: [] }]
 *     requestBody:
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               additionalCharges:
 *                 type: array
 *                 items: { type: object, required: [name, amount], properties: { name: { type: string }, amount: { type: number } } }
 *               gstPercent: { type: number }
 *               dispatchDate: { type: string, format: date-time }
 *     responses: { 200: { description: OK } }
 */
router.post('/:id/complete', validate({ body: completeSchema }), asyncHandler(ctrl.complete));

// Alias: /dispatch route (new naming per business terminology)
router.post('/:id/dispatch', validate({ body: completeSchema }), asyncHandler(ctrl.complete));

// Warehouse cancel with note
const { z } = require('zod');
router.post('/:id/cancel', validate({ body: z.object({ cancellationNote: z.string().min(1).max(500) }) }), asyncHandler(ctrl.cancelByWarehouse));

// Bulk approve & dispatch
router.post('/bulk-dispatch', validate({ body: z.object({
  ids: z.array(z.string()).min(1).max(50),
  gstPercent: z.coerce.number().nonnegative().optional(),
}) }), asyncHandler(async (req, res) => {
  const svc = require('../services/dispatch.service');
  const { ok } = require('../utils/apiResponse');
  const ApiError = require('../utils/ApiError');
  if (!req.user.warehouseId) throw ApiError.forbidden('No warehouse context');
  const result = await svc.bulkApproveAndDispatch(req.user.warehouseId, req.body.ids, req.user, { gstPercent: req.body.gstPercent });
  return ok(res, result, 'Bulk dispatch complete');
}));

module.exports = router;
