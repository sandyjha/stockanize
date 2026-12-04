const express = require('express');
const asyncHandler = require('../utils/asyncHandler');
const validate = require('../middlewares/validate');
const { requireAuth, requireRole } = require('../middlewares/auth');
const ctrl = require('../controllers/platformBilling.controller');
const {
  setCostSchema, generateInvoicesSchema, listQuerySchema, markPaidSchema,
} = require('../validators/platformBilling.validator');

const router = express.Router();
router.use(requireAuth, requireRole('SUPER_ADMIN'));

/**
 * @openapi
 * tags:
 *   - name: Platform Billing (Super Admin)
 *     description: Global cost-per-customer setting & monthly platform invoices billed by Super Admin to Warehouses.
 */

/**
 * @openapi
 * /api/platform-billing/cost-per-customer:
 *   get:
 *     tags: [Platform Billing (Super Admin)]
 *     summary: Get the current global cost-per-customer
 *     security: [{ bearerAuth: [] }]
 *     responses: { 200: { description: OK } }
 *   put:
 *     tags: [Platform Billing (Super Admin)]
 *     summary: Set the global cost-per-customer
 *     security: [{ bearerAuth: [] }]
 *     requestBody: { required: true, content: { application/json: { schema: { type: object, required: [costPerCustomer], properties: { costPerCustomer: { type: number } } } } } }
 *     responses: { 200: { description: OK } }
 */
router.get('/cost-per-customer', asyncHandler(ctrl.getCost));
router.put('/cost-per-customer', validate({ body: setCostSchema }), asyncHandler(ctrl.setCost));

/**
 * @openapi
 * /api/platform-billing/invoices:
 *   get:
 *     tags: [Platform Billing (Super Admin)]
 *     summary: List platform invoices
 *     security: [{ bearerAuth: [] }]
 *     parameters:
 *       - in: query
 *         name: status
 *         schema: { type: string, enum: [UNPAID, PAID] }
 *       - in: query
 *         name: warehouseId
 *         schema: { type: string }
 *       - in: query
 *         name: month
 *         schema: { type: integer, minimum: 1, maximum: 12 }
 *       - in: query
 *         name: year
 *         schema: { type: integer }
 *     responses: { 200: { description: OK } }
 */
router.get('/invoices', validate({ query: listQuerySchema }), asyncHandler(ctrl.listInvoices));

/**
 * @openapi
 * /api/platform-billing/invoices/generate:
 *   post:
 *     tags: [Platform Billing (Super Admin)]
 *     summary: Generate monthly platform invoice(s). Provide warehouseId for single, omit for ALL active warehouses. Idempotent per (warehouseId, month, year).
 *     security: [{ bearerAuth: [] }]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [month, year]
 *             properties:
 *               month: { type: integer, minimum: 1, maximum: 12 }
 *               year: { type: integer }
 *               warehouseId: { type: string, format: uuid }
 *     responses: { 201: { description: Created } }
 */
router.post('/invoices/generate', validate({ body: generateInvoicesSchema }), asyncHandler(ctrl.generateInvoices));

/**
 * @openapi
 * /api/platform-billing/invoices/{id}:
 *   get:
 *     tags: [Platform Billing (Super Admin)]
 *     summary: Get a single platform invoice
 *     security: [{ bearerAuth: [] }]
 *     parameters: [ { in: path, name: id, required: true, schema: { type: string } } ]
 *     responses: { 200: { description: OK } }
 */
router.get('/invoices/:id', asyncHandler(ctrl.getInvoice));

/**
 * @openapi
 * /api/platform-billing/invoices/{id}/mark-paid:
 *   post:
 *     tags: [Platform Billing (Super Admin)]
 *     summary: Mark a platform invoice as PAID
 *     security: [{ bearerAuth: [] }]
 *     responses: { 200: { description: OK } }
 */
router.post('/invoices/:id/mark-paid', validate({ body: markPaidSchema }), asyncHandler(ctrl.markPaid));

module.exports = router;
