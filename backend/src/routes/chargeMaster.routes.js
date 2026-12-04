const express = require('express');
const asyncHandler = require('../utils/asyncHandler');
const { requireAuth, requireRole } = require('../middlewares/auth');
const svc = require('../services/chargeMaster.service');

const router = express.Router();
router.use(requireAuth, requireRole('WAREHOUSE_ADMIN'));

router.get('/', asyncHandler(async (req, res) => {
  const items = await svc.list(req.user.warehouseId);
  return res.json({ success: true, data: items });
}));

router.post('/', asyncHandler(async (req, res) => {
  const item = await svc.create(req.user.warehouseId, req.body);
  return res.status(201).json({ success: true, message: 'Charge preset created', data: item });
}));

router.patch('/:id', asyncHandler(async (req, res) => {
  const item = await svc.update(req.user.warehouseId, req.params.id, req.body);
  return res.json({ success: true, message: 'Charge preset updated', data: item });
}));

router.delete('/:id', asyncHandler(async (req, res) => {
  await svc.remove(req.user.warehouseId, req.params.id);
  return res.json({ success: true, message: 'Charge preset deleted' });
}));

module.exports = router;
