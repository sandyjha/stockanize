const svc = require('../services/inventory.service');
const { ok, created, paginated } = require('../utils/apiResponse');
const { parsePagination } = require('../utils/pagination');
const ApiError = require('../utils/ApiError');

function ctx(req) {
  if (!req.user.warehouseId) throw ApiError.forbidden('No warehouse context');
  return req.user.warehouseId;
}

function customerCtx(req) {
  if (!req.user.customerId) throw ApiError.forbidden('No customer context');
  return req.user.customerId;
}

async function create(req, res) {
  const inv = await svc.create(ctx(req), req.body, req.user);
  return created(res, inv, 'Inventory added and sent to customer for approval');
}

async function list(req, res) {
  const { page, limit, skip, take, orderBy, search } = parsePagination(req.query, {
    allowedSortFields: ['createdAt', 'productName', 'inDate', 'availableQuantity'],
    defaultSortBy: 'createdAt',
  });
  const where = {};
  if (req.query.customerId) where.customerId = req.query.customerId;
  if (req.query.approvalStatus) where.approvalStatus = req.query.approvalStatus;
  if (search) {
    where.OR = [
      { productName: { contains: search } },
      { companyName: { contains: search } },
      { batchNumber: { contains: search } },
    ];
  }
  const result = await svc.list(ctx(req), { where, skip, take, orderBy });
  return paginated(res, result.items, { page, limit, total: result.total });
}

async function get(req, res) {
  const inv = await svc.getById(ctx(req), req.params.id);
  return ok(res, inv);
}

async function update(req, res) {
  const inv = await svc.update(ctx(req), req.params.id, req.body, req.user);
  return ok(res, inv, 'Inventory updated');
}

async function del(req, res) {
  const r = await svc.softDelete(ctx(req), req.params.id, req.user);
  return ok(res, r, 'Inventory deleted');
}

async function increase(req, res) {
  const inv = await svc.adjust(ctx(req), req.params.id, req.body.quantity, 'INCREASE', req.body.reason, req.user);
  return ok(res, inv, 'Quantity increased');
}

async function decrease(req, res) {
  const inv = await svc.adjust(ctx(req), req.params.id, req.body.quantity, 'DECREASE', req.body.reason, req.user);
  return ok(res, inv, 'Quantity decreased');
}

// --- Client Approval Handlers ---
async function pendingApprovals(req, res) {
  const items = await svc.listPendingForCustomer(customerCtx(req));
  return ok(res, items);
}

async function approveStock(req, res) {
  const inv = await svc.approveByCustomer(customerCtx(req), req.params.id, req.user);
  return ok(res, inv, 'Stock approved and added to live inventory');
}

async function rejectStock(req, res) {
  const inv = await svc.rejectByCustomer(customerCtx(req), req.params.id, req.body?.rejectionReason, req.user);
  return ok(res, inv, 'Stock entry rejected');
}
async function getNotifications(req, res) {
  const data = await svc.listNotificationsForUser(req.user.id);
  return ok(res, data);
}

async function markNotificationsRead(req, res) {
  const data = await svc.markNotificationsRead(req.user.id, req.body?.notificationId);
  return ok(res, data, 'Notifications marked as read');
}

async function exportInventory(req, res) {
  const warehouseId = ctx(req);
  const format = req.query.format || 'csv';
  const where = {};
  if (req.query.customerId) where.customerId = req.query.customerId;
  if (req.query.approvalStatus) where.approvalStatus = req.query.approvalStatus;
  if (req.query.search) {
    const search = String(req.query.search).trim();
    if (search) {
      where.OR = [
        { productName: { contains: search } },
        { companyName: { contains: search } },
        { batchNumber: { contains: search } },
      ];
    }
  }
  const { buffer, contentType, extension } = await svc.exportAll(warehouseId, { format, where });
  res.setHeader('Content-Type', contentType);
  res.setHeader('Content-Disposition', `attachment; filename="stock-report.${extension}"`);
  return res.send(buffer);
}

async function downloadTemplate(req, res) {
  const format = req.query.format || 'xlsx';
  const { buffer, contentType, extension } = svc.generateTemplate(format);
  res.setHeader('Content-Type', contentType);
  res.setHeader('Content-Disposition', `attachment; filename="stock-template.${extension}"`);
  return res.send(buffer);
}

async function importInventory(req, res) {
  const warehouseId = ctx(req);
  if (!req.file) throw ApiError.badRequest('No file uploaded');
  const dryRun = String(req.query.dryRun || '').toLowerCase() === 'true';
  const result = await svc.importFromFile(warehouseId, req.file.buffer, req.file.originalname, req.user, { dryRun });
  return ok(res, result, dryRun ? 'Validation complete' : 'Import complete');
}

module.exports = {
  create,
  list,
  exportInventory,
  downloadTemplate,
  importInventory,
  get,
  update,
  del,
  increase,
  decrease,
  pendingApprovals,
  approveStock,
  rejectStock,
  getNotifications,
  markNotificationsRead,
};