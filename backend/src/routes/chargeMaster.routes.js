const express = require('express');
const multer = require('multer');
const asyncHandler = require('../utils/asyncHandler');
const { requireAuth, requireRole } = require('../middlewares/auth');
const svc = require('../services/chargeMaster.service');
const { resolveWarehouseId } = require('../utils/tabularImportExport');

const router = express.Router();
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 10 * 1024 * 1024 } });

router.use(requireAuth, requireRole('WAREHOUSE_ADMIN', 'SUPER_ADMIN'));

router.get('/', asyncHandler(async (req, res) => {
  const warehouseId = resolveWarehouseId(req);
  const status = (req.query.status || '').trim().toUpperCase();
  const items = await svc.list(warehouseId, { status });
  return res.json({ success: true, data: items });
}));

router.get('/template', asyncHandler(async (req, res) => {
  const format = req.query.format || 'xlsx';
  const { buffer, contentType, extension } = svc.generateTemplate(format);
  res.setHeader('Content-Type', contentType);
  res.setHeader('Content-Disposition', `attachment; filename="charge-master-template.${extension}"`);
  return res.send(buffer);
}));

router.get('/export', asyncHandler(async (req, res) => {
  const warehouseId = resolveWarehouseId(req);
  const format = req.query.format || 'csv';
  const status = (req.query.status || '').trim().toUpperCase();
  const { buffer, contentType, extension } = await svc.exportAll(warehouseId, { format, status });
  res.setHeader('Content-Type', contentType);
  res.setHeader('Content-Disposition', `attachment; filename="charge-master.${extension}"`);
  return res.send(buffer);
}));

router.post('/import', upload.single('file'), asyncHandler(async (req, res) => {
  const warehouseId = resolveWarehouseId(req);
  if (!req.file) return res.status(400).json({ success: false, message: 'No file uploaded' });
  const dryRun = String(req.query.dryRun || '').toLowerCase() === 'true';
  const result = await svc.importFromFile(warehouseId, req.file.buffer, req.file.originalname, { dryRun });
  return res.json({ success: true, message: dryRun ? 'Validation complete' : 'Import complete', data: result });
}));

router.post('/', asyncHandler(async (req, res) => {
  const warehouseId = resolveWarehouseId(req);
  const item = await svc.create(warehouseId, req.body);
  return res.status(201).json({ success: true, message: 'Charge preset created', data: item });
}));

router.patch('/:id', asyncHandler(async (req, res) => {
  const warehouseId = resolveWarehouseId(req);
  const item = await svc.update(warehouseId, req.params.id, req.body);
  return res.json({ success: true, message: 'Charge preset updated', data: item });
}));

router.post('/:id/enable', asyncHandler(async (req, res) => {
  const warehouseId = resolveWarehouseId(req);
  const item = await svc.setStatus(warehouseId, req.params.id, 'ACTIVE');
  return res.json({ success: true, message: 'Charge preset enabled', data: item });
}));

router.post('/:id/disable', asyncHandler(async (req, res) => {
  const warehouseId = resolveWarehouseId(req);
  const item = await svc.setStatus(warehouseId, req.params.id, 'DISABLED');
  return res.json({ success: true, message: 'Charge preset disabled', data: item });
}));

router.delete('/:id', asyncHandler(async (req, res) => {
  const warehouseId = resolveWarehouseId(req);
  await svc.remove(warehouseId, req.params.id);
  return res.json({ success: true, message: 'Charge preset deleted' });
}));

module.exports = router;
