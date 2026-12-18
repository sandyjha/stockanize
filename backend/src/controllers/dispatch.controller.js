const svc = require('../services/dispatch.service');
const { ok, created, paginated } = require('../utils/apiResponse');
const { parsePagination } = require('../utils/pagination');
const ApiError = require('../utils/ApiError');

function ctxWarehouse(req) {
  if (!req.user.warehouseId) throw ApiError.forbidden('No warehouse context');
  return req.user.warehouseId;
}

// -------- Warehouse Admin endpoints --------
async function listByWarehouse(req, res) {
  const warehouseId = ctxWarehouse(req);
  const { page, limit, skip, take, orderBy } = parsePagination(req.query, {
    allowedSortFields: ['createdAt', 'requestedAt', 'status'],
    defaultSortBy: 'createdAt',
  });
  const where = {};
  if (req.query.status) where.status = req.query.status;
  if (req.query.customerId) where.customerId = req.query.customerId;
  const result = await svc.list(warehouseId, { where, skip, take, orderBy });
  return paginated(res, result.items, { page, limit, total: result.total });
}

async function getByWarehouse(req, res) {
  const d = await svc.getById(ctxWarehouse(req), req.params.id);
  return ok(res, d);
}

async function approve(req, res) {
  const d = await svc.approve(ctxWarehouse(req), req.params.id, req.user, req.body);
  return ok(res, d, 'Dispatch approved');
}

async function reject(req, res) {
  const d = await svc.reject(ctxWarehouse(req), req.params.id, req.user, req.body.rejectionReason);
  return ok(res, d, 'Dispatch rejected');
}

async function bulkApprove(req, res) {
  const result = await svc.bulkApprove(ctxWarehouse(req), req.body.ids, req.user);
  return ok(
    res,
    result,
    `Approved ${result.succeededCount} of ${result.total} dispatch request(s)`
  );
}

async function bulkReject(req, res) {
  const result = await svc.bulkReject(
    ctxWarehouse(req),
    req.body.ids,
    req.user,
    req.body.rejectionReason
  );
  return ok(
    res,
    result,
    `Rejected ${result.succeededCount} of ${result.total} dispatch request(s)`
  );
}

async function complete(req, res) {
  const d = await svc.complete(ctxWarehouse(req), req.params.id, req.user, req.body);
  return ok(res, d, 'Dispatch completed & invoice generated');
}

// -------- Customer endpoints --------
async function createByCustomer(req, res) {
  if (!req.user.customerId || !req.user.warehouseId) {
    throw ApiError.forbidden('Customer context missing');
  }
  const d = await svc.createByCustomer(req.user.customerId, req.user.warehouseId, req.body);
  return created(res, d, 'Dispatch request created');
}

async function updateByCustomer(req, res) {
  if (!req.user.customerId || !req.user.warehouseId) throw ApiError.forbidden('Customer context missing');
  const d = await svc.updateByCustomer(req.user.customerId, req.user.warehouseId, req.params.id, req.body);
  return ok(res, d, 'Dispatch updated');
}

async function cancelByCustomer(req, res) {
  if (!req.user.customerId || !req.user.warehouseId) throw ApiError.forbidden('Customer context missing');
  const d = await svc.cancelByCustomer(req.user.customerId, req.user.warehouseId, req.params.id, req.body.cancellationNote);
  return ok(res, d, 'Dispatch cancelled');
}

async function cancelByWarehouse(req, res) {
  const d = await svc.cancelByWarehouse(ctxWarehouse(req), req.params.id, req.user, req.body.cancellationNote);
  return ok(res, d, 'Dispatch cancelled');
}

async function listByCustomer(req, res) {
  if (!req.user.customerId) throw ApiError.forbidden('Customer context missing');
  const { page, limit, skip, take, orderBy } = parsePagination(req.query, {
    allowedSortFields: ['createdAt', 'requestedAt', 'status'],
    defaultSortBy: 'createdAt',
  });
  const where = {};
  if (req.query.status) where.status = req.query.status;
  const result = await svc.listForCustomer(req.user.customerId, { where, skip, take, orderBy });
  return paginated(res, result.items, { page, limit, total: result.total });
}

async function getByCustomer(req, res) {
  if (!req.user.customerId) throw ApiError.forbidden('Customer context missing');
  const d = await svc.getById(req.user.warehouseId, req.params.id);
  if (d.customerId !== req.user.customerId) throw ApiError.forbidden('Not your dispatch');
  return ok(res, d);
}

module.exports = {
  listByWarehouse,
  getByWarehouse,
  approve,
  reject,
  bulkApprove,
  bulkReject,
  complete,
  createByCustomer,
  updateByCustomer,
  cancelByCustomer,
  cancelByWarehouse,
  listByCustomer,
  getByCustomer,
};
