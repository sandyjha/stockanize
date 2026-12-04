const svc = require('../services/platformBilling.service');
const { ok, created, paginated } = require('../utils/apiResponse');
const { parsePagination } = require('../utils/pagination');

async function getCost(req, res) {
  const v = await svc.getCostPerCustomer();
  return ok(res, { costPerCustomer: v });
}

async function setCost(req, res) {
  const r = await svc.setCostPerCustomer(req.body.costPerCustomer, req.user);
  return ok(res, r, 'Cost per customer updated');
}

async function generateInvoices(req, res) {
  const { month, year, warehouseId } = req.body;
  if (warehouseId) {
    const inv = await svc.generateMonthlyInvoice(warehouseId, month, year, req.user);
    return created(res, inv, 'Invoice generated');
  }
  const invs = await svc.generateAllForMonth(month, year, req.user);
  return created(res, invs, `Generated ${invs.length} invoice(s)`);
}

async function listInvoices(req, res) {
  const { page, limit, skip, take, orderBy } = parsePagination(req.query, {
    allowedSortFields: ['createdAt', 'billingYear', 'billingMonth', 'amount'],
    defaultSortBy: 'createdAt',
  });
  const where = {};
  if (req.query.status) where.status = req.query.status;
  if (req.query.warehouseId) where.warehouseId = req.query.warehouseId;
  if (req.query.month) where.billingMonth = Number(req.query.month);
  if (req.query.year) where.billingYear = Number(req.query.year);

  const result = await svc.list({ where, skip, take, orderBy });
  return paginated(res, result.items, { page, limit, total: result.total });
}

async function getInvoice(req, res) {
  const inv = await svc.getById(req.params.id);
  return ok(res, inv);
}

async function markPaid(req, res) {
  const inv = await svc.markPaid(req.params.id, req.user, req.body.notes);
  return ok(res, inv, 'Invoice marked as paid');
}

module.exports = { getCost, setCost, generateInvoices, listInvoices, getInvoice, markPaid };
