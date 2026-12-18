const express = require('express');
const multer = require('multer');
const asyncHandler = require('../utils/asyncHandler');
const { requireAuth, requireRole } = require('../middlewares/auth');
const svc = require('../services/productMaster.service');
const { ok, created, paginated } = require('../utils/apiResponse');
const { resolveWarehouseId } = require('../utils/tabularImportExport');

const router = express.Router();
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 10 * 1024 * 1024 } });

router.use(requireAuth, requireRole('WAREHOUSE_ADMIN', 'SUPER_ADMIN'));

router.get('/', asyncHandler(async (req, res) => {
  const warehouseId = resolveWarehouseId(req);
  const page = Math.max(1, parseInt(req.query.page || '1', 10));
  const limit = Math.min(Math.max(1, parseInt(req.query.limit || '100', 10)), 200);
  const skip = (page - 1) * limit;
  const search = (req.query.search || '').trim();
  const status = (req.query.status || '').trim().toUpperCase();
  const where = {};
  if (status === 'ACTIVE' || status === 'DISABLED') where.status = status;
  if (search) {
    where.OR = [
      { name: { contains: search } },
      { companyName: { contains: search } },
      { sku: { contains: search } },
    ];
  }
  const r = await svc.list({ warehouseId, where, skip, take: limit });
  return paginated(res, r.items, { page, limit, total: r.total });
}));

router.post('/', asyncHandler(async (req, res) => {
  const warehouseId = resolveWarehouseId(req);
  const p = await svc.create(warehouseId, req.body, req.user);
  return created(res, p, 'Product added');
}));

router.get('/template', asyncHandler(async (req, res) => {
  const format = req.query.format || 'xlsx';
  const { buffer, contentType, extension } = svc.generateTemplate(format);
  res.setHeader('Content-Type', contentType);
  res.setHeader('Content-Disposition', `attachment; filename="product-master-template.${extension}"`);
  return res.send(buffer);
}));

router.get('/export', asyncHandler(async (req, res) => {
  const warehouseId = resolveWarehouseId(req);
  const format = req.query.format || 'csv';
  const { buffer, contentType, extension } = await svc.exportAll(warehouseId, {
    format,
    search: (req.query.search || '').trim(),
    status: (req.query.status || '').trim().toUpperCase(),
  });
  res.setHeader('Content-Type', contentType);
  res.setHeader('Content-Disposition', `attachment; filename="product-master.${extension}"`);
  return res.send(buffer);
}));

router.post('/import', upload.single('file'), asyncHandler(async (req, res) => {
  const warehouseId = resolveWarehouseId(req);
  if (!req.file) return res.status(400).json({ success: false, message: 'No file uploaded' });
  const dryRun = String(req.query.dryRun || '').toLowerCase() === 'true';
  const result = await svc.importFromFile(warehouseId, req.file.buffer, req.file.originalname, req.user, { dryRun });
  return ok(res, result, dryRun ? 'Validation complete' : 'Import complete');
}));

router.patch('/:id', asyncHandler(async (req, res) => {
  const warehouseId = resolveWarehouseId(req);
  const p = await svc.update(warehouseId, req.params.id, req.body, req.user);
  return ok(res, p, 'Product updated');
}));

router.post('/:id/enable', asyncHandler(async (req, res) => {
  const warehouseId = resolveWarehouseId(req);
  const p = await svc.setStatus(warehouseId, req.params.id, 'ACTIVE', req.user);
  return ok(res, p, 'Product enabled');
}));

router.post('/:id/disable', asyncHandler(async (req, res) => {
  const warehouseId = resolveWarehouseId(req);
  const p = await svc.setStatus(warehouseId, req.params.id, 'DISABLED', req.user);
  return ok(res, p, 'Product disabled');
}));

router.delete('/:id', asyncHandler(async (req, res) => {
  const warehouseId = resolveWarehouseId(req);
  const r = await svc.softDelete(warehouseId, req.params.id, req.user);
  return ok(res, r, 'Product deleted');
}));

module.exports = router;
