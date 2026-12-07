const warehouseSvc = require('../services/warehouse.service');
const { ok, created, paginated } = require('../utils/apiResponse');
const { parsePagination } = require('../utils/pagination');

async function createWarehouse(req, res) {
  const result = await warehouseSvc.create(req.body, req.user);
  return created(res, result, 'Warehouse created');
}

async function listWarehouses(req, res) {
  const { page, limit, skip, take, orderBy, search } = parsePagination(req.query, {
    allowedSortFields: ['createdAt', 'name', 'status'],
    defaultSortBy: 'createdAt',
    defaultSortOrder: 'desc',
  });
  const where = { isDeleted: false };
  if (req.query.status) where.status = req.query.status;
  if (search) {
    where.OR = [
      { name: { contains: search } },
      { email: { contains: search } },
      { contactPersonName: { contains: search } },
      { mobile: { contains: search } },
    ];
  }
  const { items, total } = await warehouseSvc.list({ where, skip, take, orderBy });
  return paginated(res, items, { page, limit, total });
}

async function getWarehouse(req, res) {
  const w = await warehouseSvc.getById(req.params.id);
  return ok(res, w);
}

async function updateWarehouse(req, res) {
  const w = await warehouseSvc.update(req.params.id, req.body, req.user);
  return ok(res, w, 'Warehouse updated');
}

async function enableWarehouse(req, res) {
  const w = await warehouseSvc.setStatus(req.params.id, 'ACTIVE', req.user);
  return ok(res, w, 'Warehouse enabled');
}

async function disableWarehouse(req, res) {
  const w = await warehouseSvc.setStatus(req.params.id, 'DISABLED', req.user);
  return ok(res, w, 'Warehouse disabled');
}

async function deleteWarehouse(req, res) {
  const r = await warehouseSvc.softDelete(req.params.id, req.user);
  return ok(res, r, 'Warehouse deleted');
}
async function getMyWarehouse(req, res) {
  const w = await warehouseSvc.getMyWarehouse(req.user);
  return ok(res, w);
}

async function updateMyWarehouse(req, res) {
  const w = await warehouseSvc.updateMyWarehouse(req.user, req.body);
  return ok(res, w, 'Warehouse business details updated');
}
module.exports = {
  createWarehouse,
  listWarehouses,
  getWarehouse,
  updateWarehouse,
  enableWarehouse,
  disableWarehouse,
  deleteWarehouse,
  getMyWarehouse,
  updateMyWarehouse
};
