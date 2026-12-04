const express = require('express');
const asyncHandler = require('../utils/asyncHandler');
const validate = require('../middlewares/validate');
const { requireAuth, requireRole } = require('../middlewares/auth');
const ctrl = require('../controllers/invoice.controller');
const pdfSvc = require('../services/invoicePdf.service');
const ApiError = require('../utils/ApiError');
const {
  editAdditionalChargesSchema, markPaidSchema, listQuerySchema,
} = require('../validators/invoice.validator');

const router = express.Router();

// PDF endpoint - accessible by warehouse admin (own warehouse) OR customer (own invoice)
router.get('/:id/pdf', requireAuth, asyncHandler(async (req, res) => {
  const role = req.user.role;
  if (role === 'WAREHOUSE_ADMIN') {
    await pdfSvc.streamInvoicePdf(res, { warehouseId: req.user.warehouseId, id: req.params.id });
  } else if (role === 'CUSTOMER') {
    await pdfSvc.streamInvoicePdf(res, { customerId: req.user.customerId, id: req.params.id });
  } else {
    throw ApiError.forbidden('Not allowed');
  }
}));

router.use(requireAuth, requireRole('WAREHOUSE_ADMIN'));

/**
 * @openapi
 * tags:
 *   - name: Invoices (Warehouse Admin)
 *     description: GST invoices generated when dispatch is completed
 */

/**
 * @openapi
 * /api/invoices:
 *   get:
 *     tags: [Invoices (Warehouse Admin)]
 *     summary: List invoices (paginated, filter by status/customerId, search invoiceNumber/customer)
 *     security: [{ bearerAuth: [] }]
 *     parameters:
 *       - in: query
 *         name: status
 *         schema: { type: string, enum: [UNPAID, PAID, CANCELLED] }
 *       - in: query
 *         name: customerId
 *         schema: { type: string }
 *       - in: query
 *         name: search
 *         schema: { type: string }
 *     responses: { 200: { description: OK } }
 */
router.get('/', validate({ query: listQuerySchema }), asyncHandler(ctrl.listByWarehouse));

/**
 * @openapi
 * /api/invoices/{id}:
 *   get:
 *     tags: [Invoices (Warehouse Admin)]
 *     summary: Get an invoice with items, additional charges, and payments
 *     security: [{ bearerAuth: [] }]
 *     parameters: [ { in: path, name: id, required: true, schema: { type: string } } ]
 *     responses: { 200: { description: OK } }
 */
router.get('/:id', asyncHandler(ctrl.getByWarehouse));

/**
 * @openapi
 * /api/invoices/{id}/additional-charges:
 *   patch:
 *     tags: [Invoices (Warehouse Admin)]
 *     summary: Replace additional charges and recompute GST + grand total (only while UNPAID)
 *     security: [{ bearerAuth: [] }]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [additionalCharges]
 *             properties:
 *               additionalCharges:
 *                 type: array
 *                 items: { type: object, required: [name, amount], properties: { name: { type: string }, amount: { type: number } } }
 *               gstPercent: { type: number }
 *     responses: { 200: { description: OK } }
 */
router.patch('/:id/additional-charges', validate({ body: editAdditionalChargesSchema }), asyncHandler(ctrl.updateAdditionalCharges));

/**
 * @openapi
 * /api/invoices/{id}/mark-paid:
 *   post:
 *     tags: [Invoices (Warehouse Admin)]
 *     summary: Mark invoice as PAID (also records a Payment row)
 *     security: [{ bearerAuth: [] }]
 *     responses: { 200: { description: OK } }
 */
router.post('/:id/mark-paid', validate({ body: markPaidSchema }), asyncHandler(ctrl.markPaid));

module.exports = router;
