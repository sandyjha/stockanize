const svc = require('../services/invoice.service');
const { ok, paginated } = require('../utils/apiResponse');
const { parsePagination } = require('../utils/pagination');
const ApiError = require('../utils/ApiError');

function ctxWarehouse(req) {
  if (!req.user.warehouseId) throw ApiError.forbidden('No warehouse context');
  return req.user.warehouseId;
}

async function listByWarehouse(req, res) {
  const warehouseId = ctxWarehouse(req);
  const { page, limit, skip, take, orderBy, search } = parsePagination(req.query, {
    allowedSortFields: ['createdAt', 'issueDate', 'grandTotal', 'status'],
    defaultSortBy: 'createdAt',
  });
  const where = { warehouseId, isDeleted: false };
  if (req.query.status) where.status = req.query.status;
  if (req.query.customerId) where.customerId = req.query.customerId;
  if (req.query.dateFrom || req.query.dateTo) {
    where.dispatchDate = {};
    if (req.query.dateFrom) where.dispatchDate.gte = new Date(req.query.dateFrom);
    if (req.query.dateTo) {
      const end = new Date(req.query.dateTo);
      end.setHours(23, 59, 59, 999);
      where.dispatchDate.lte = end;
    }
  }
  if (search) {
    where.OR = [
      { invoiceNumber: { contains: search } },
      { customer: { businessName: { contains: search } } },
    ];
  }
  const result = await svc.list({ where, skip, take, orderBy });
  return paginated(res, result.items, { page, limit, total: result.total });
}

async function getByWarehouse(req, res) {
  const inv = await svc.getById(ctxWarehouse(req), req.params.id);
  return ok(res, inv);
}

async function updateAdditionalCharges(req, res) {
  const inv = await svc.updateAdditionalCharges(ctxWarehouse(req), req.params.id, req.body, req.user);
  return ok(res, inv, 'Invoice updated');
}

async function markPaid(req, res) {
  const inv = await svc.markPaid(ctxWarehouse(req), req.params.id, req.body, req.user);
  return ok(res, inv, 'Invoice marked as paid');
}

// -------- Customer endpoints --------
async function listByCustomer(req, res) {
  if (!req.user.customerId) throw ApiError.forbidden('Customer context missing');
  const { page, limit, skip, take, orderBy } = parsePagination(req.query, {
    allowedSortFields: ['createdAt', 'issueDate', 'grandTotal', 'status'],
    defaultSortBy: 'createdAt',
  });
  const where = {};
  if (req.query.status) where.status = req.query.status;
  const result = await svc.listForCustomer(req.user.customerId, { where, skip, take, orderBy });
  return paginated(res, result.items, { page, limit, total: result.total });
}

async function getByCustomer(req, res) {
  if (!req.user.customerId) throw ApiError.forbidden('Customer context missing');
  const inv = await svc.getForCustomer(req.user.customerId, req.params.id);
  return ok(res, inv);
}

module.exports = {
  listByWarehouse,
  getByWarehouse,
  updateAdditionalCharges,
  markPaid,
  listByCustomer,
  getByCustomer,
};
