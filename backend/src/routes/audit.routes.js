const express = require('express');
const asyncHandler = require('../utils/asyncHandler');
const { requireAuth, requireRole } = require('../middlewares/auth');
const prisma = require('../config/prisma');
const { parsePagination } = require('../utils/pagination');
const { paginated } = require('../utils/apiResponse');

const router = express.Router();

/**
 * @openapi
 * tags:
 *   - name: Audit Logs (Super Admin)
 *     description: Read-only audit log viewer (all non-GET /api actions)
 */

/**
 * @openapi
 * /api/audit-logs:
 *   get:
 *     tags: [Audit Logs (Super Admin)]
 *     summary: List audit logs (paginated, filter by entity or userId)
 *     security: [{ bearerAuth: [] }]
 *     parameters:
 *       - in: query
 *         name: entity
 *         schema: { type: string }
 *       - in: query
 *         name: userId
 *         schema: { type: string }
 *       - in: query
 *         name: page
 *         schema: { type: integer }
 *       - in: query
 *         name: limit
 *         schema: { type: integer }
 *     responses: { 200: { description: OK } }
 */
router.get(
  '/',
  requireAuth,
  requireRole('SUPER_ADMIN'),
  asyncHandler(async (req, res) => {
    const { page, limit, skip, take, orderBy } = parsePagination(req.query, {
      allowedSortFields: ['createdAt'],
      defaultSortBy: 'createdAt',
    });
    const where = {};
    if (req.query.entity) where.entity = String(req.query.entity);
    if (req.query.userId) where.userId = String(req.query.userId);

    const [items, total] = await Promise.all([
      prisma.auditLog.findMany({ where, skip, take, orderBy }),
      prisma.auditLog.count({ where }),
    ]);
    return paginated(res, items, { page, limit, total });
  })
);

module.exports = router;
