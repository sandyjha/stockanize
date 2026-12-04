const express = require('express');
const multer = require('multer');
const asyncHandler = require('../utils/asyncHandler');
const { requireAuth, requireRole } = require('../middlewares/auth');
const svc = require('../services/productMaster.service');
const { ok, created, paginated } = require('../utils/apiResponse');

const router = express.Router();
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 10 * 1024 * 1024 } });

router.use(requireAuth, requireRole('WAREHOUSE_ADMIN', 'SUPER_ADMIN'));

router.get('/', asyncHandler(async (req, res) => {
  const page = parseInt(req.query.page || '1', 10);
  const limit = Math.min(parseInt(req.query.limit || '100', 10), 200);
  const skip = (page - 1) * limit;
  const search = (req.query.search || '').trim();
  const where = {};
  if (search) where.OR = [
    { name: { contains: search } },
    { companyName: { contains: search } },
    { sku: { contains: search } },
  ];
  const r = await svc.list({ where, skip, take: limit });
  return paginated(res, r.items, { page, limit, total: r.total });
}));

router.post('/', asyncHandler(async (req, res) => {
  const p = await svc.create(req.body, req.user);
  return created(res, p, 'Product added');
}));

router.patch('/:id', asyncHandler(async (req, res) => {
  const p = await svc.update(req.params.id, req.body, req.user);
  return ok(res, p, 'Product updated');
}));

router.delete('/:id', asyncHandler(async (req, res) => {
  const r = await svc.softDelete(req.params.id, req.user);
  return ok(res, r, 'Product deleted');
}));

router.get('/template', asyncHandler(async (req, res) => {
  const buf = svc.generateTemplate();
  res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  res.setHeader('Content-Disposition', 'attachment; filename="product-master-template.xlsx"');
  return res.send(buf);
}));

router.post('/import', upload.single('file'), asyncHandler(async (req, res) => {
  if (!req.file) return res.status(400).json({ success: false, message: 'No file uploaded' });
  const result = await svc.importFromExcel(req.file.buffer, req.user);
  return ok(res, result, 'Import complete');
}));

module.exports = router;
