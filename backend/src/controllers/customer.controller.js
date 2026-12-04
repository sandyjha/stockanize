const svc = require('../services/customer.service');
const { ok, created, paginated } = require('../utils/apiResponse');
const { parsePagination } = require('../utils/pagination');
const ApiError = require('../utils/ApiError');

function requireWarehouseContext(req) {
  if (!req.user.warehouseId) throw ApiError.forbidden('Warehouse admin has no warehouse associated');
  return req.user.warehouseId;
}

async function createCustomer(req, res) {
  const warehouseId = requireWarehouseContext(req);
  const result = await svc.create(warehouseId, req.body, req.user);
  return created(res, result, 'Customer created');
}

async function listCustomers(req, res) {
  const warehouseId = requireWarehouseContext(req);
  const { page, limit, skip, take, orderBy, search } = parsePagination(req.query, {
    allowedSortFields: ['createdAt', 'businessName', 'status'],
    defaultSortBy: 'createdAt',
    defaultSortOrder: 'desc',
  });
  const where = {};
  if (req.query.status) where.status = req.query.status;
  if (search) {
    where.OR = [
      { businessName: { contains: search } },
      { businessEmail: { contains: search } },
      { contactPerson: { contains: search } },
      { businessPhone: { contains: search } },
    ];
  }
  const { items, total } = await svc.list(warehouseId, { where, skip, take, orderBy });
  return paginated(res, items, { page, limit, total });
}

async function getCustomer(req, res) {
  const warehouseId = requireWarehouseContext(req);
  const c = await svc.getById(warehouseId, req.params.id);
  return ok(res, c);
}

async function updateCustomer(req, res) {
  const warehouseId = requireWarehouseContext(req);
  const c = await svc.update(warehouseId, req.params.id, req.body, req.user);
  return ok(res, c, 'Customer updated');
}

async function enableCustomer(req, res) {
  const warehouseId = requireWarehouseContext(req);
  const c = await svc.setStatus(warehouseId, req.params.id, 'ACTIVE', req.user);
  return ok(res, c, 'Customer enabled');
}

async function disableCustomer(req, res) {
  const warehouseId = requireWarehouseContext(req);
  const c = await svc.setStatus(warehouseId, req.params.id, 'DISABLED', req.user);
  return ok(res, c, 'Customer disabled');
}

async function deleteCustomer(req, res) {
  const warehouseId = requireWarehouseContext(req);
  const r = await svc.softDelete(warehouseId, req.params.id, req.user);
  return ok(res, r, 'Customer deleted');
}

async function resetPassword(req, res) {
  const warehouseId = requireWarehouseContext(req);
  const r = await svc.resetPassword(warehouseId, req.params.id, req.user);
  return ok(res, r, 'Customer password reset');
}

module.exports = {
  createCustomer,
  listCustomers,
  getCustomer,
  updateCustomer,
  enableCustomer,
  disableCustomer,
  deleteCustomer,
  resetPassword,
};
