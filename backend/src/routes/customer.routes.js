const express = require('express');
const multer = require('multer');
const asyncHandler = require('../utils/asyncHandler');
const validate = require('../middlewares/validate');
const { requireAuth, requireRole } = require('../middlewares/auth');
const ctrl = require('../controllers/customer.controller');
const {
  createCustomerSchema,
  updateCustomerSchema,
  listQuerySchema,
} = require('../validators/customer.validator');

const router = express.Router();
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 10 * 1024 * 1024 } });

router.use(requireAuth, requireRole('WAREHOUSE_ADMIN'));

/**
 * @openapi
 * tags:
 *   - name: Customers (Warehouse Admin)
 *     description: Customer management within a warehouse
 */

/**
 * @openapi
 * /api/customers:
 *   post:
 *     tags: [Customers (Warehouse Admin)]
 *     summary: Create a customer (also creates their login user, welcome email, WhatsApp share link)
 *     security: [{ bearerAuth: [] }]
 *     responses: { 201: { description: Created } }
 *   get:
 *     tags: [Customers (Warehouse Admin)]
 *     summary: List customers (paginated, searchable, filter by status)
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
router.post('/', validate({ body: createCustomerSchema }), asyncHandler(ctrl.createCustomer));
router.get('/', validate({ query: listQuerySchema }), asyncHandler(ctrl.listCustomers));
router.get('/template', asyncHandler(ctrl.downloadTemplate));
router.get('/export', asyncHandler(ctrl.exportCustomers));
router.post('/import', upload.single('file'), asyncHandler(ctrl.importCustomers));

/**
 * @openapi
 * /api/customers/{id}:
 *   get:
 *     tags: [Customers (Warehouse Admin)]
 *     summary: Get a customer
 *     security: [{ bearerAuth: [] }]
 *     parameters: [ { in: path, name: id, required: true, schema: { type: string } } ]
 *     responses: { 200: { description: OK } }
 *   patch:
 *     tags: [Customers (Warehouse Admin)]
 *     summary: Update a customer
 *     security: [{ bearerAuth: [] }]
 *     responses: { 200: { description: OK } }
 *   delete:
 *     tags: [Customers (Warehouse Admin)]
 *     summary: Soft-delete a customer (also disables their login user)
 *     security: [{ bearerAuth: [] }]
 *     responses: { 200: { description: OK } }
 */
router.get('/:id', asyncHandler(ctrl.getCustomer));
router.patch('/:id', validate({ body: updateCustomerSchema }), asyncHandler(ctrl.updateCustomer));
router.delete('/:id', asyncHandler(ctrl.deleteCustomer));

/**
 * @openapi
 * /api/customers/{id}/enable:
 *   post:
 *     tags: [Customers (Warehouse Admin)]
 *     summary: Enable a disabled customer
 *     security: [{ bearerAuth: [] }]
 *     responses: { 200: { description: OK } }
 */
router.post('/:id/enable', asyncHandler(ctrl.enableCustomer));

/**
 * @openapi
 * /api/customers/{id}/disable:
 *   post:
 *     tags: [Customers (Warehouse Admin)]
 *     summary: Disable a customer (also disables their login user)
 *     security: [{ bearerAuth: [] }]
 *     responses: { 200: { description: OK } }
 */
router.post('/:id/disable', asyncHandler(ctrl.disableCustomer));

/**
 * @openapi
 * /api/customers/{id}/reset-password:
 *   post:
 *     tags: [Customers (Warehouse Admin)]
 *     summary: Reset customer password (returns new tempPassword + whatsappShareUrl, sends email)
 *     security: [{ bearerAuth: [] }]
 *     responses: { 200: { description: OK } }
 */
router.post('/:id/reset-password', asyncHandler(ctrl.resetPassword));

module.exports = router;
