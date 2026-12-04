const express = require('express');
const router = express.Router();
const prisma = require('../config/prisma');
const { requireAuth, requireRole } = require('../middlewares/auth');

router.use(requireAuth, requireRole('WAREHOUSE_ADMIN', 'SUPER_ADMIN'));

// GET /api/company-masters
router.get('/', async (req, res, next) => {
  try {
    const warehouseId = req.user.warehouseId;
    const items = await prisma.companyMaster.findMany({
      where: { warehouseId, isDeleted: false },
      orderBy: { name: 'asc' },
    });
    res.json({ success: true, data: items });
  } catch (err) {
    next(err);
  }
});

// POST /api/company-masters
router.post('/', async (req, res, next) => {
  try {
    const warehouseId = req.user.warehouseId;
    const { name, description } = req.body;

    if (!name || !name.trim()) {
      return res.status(400).json({ success: false, message: 'Company name is required' });
    }

    const trimmed = name.trim();
    const existing = await prisma.companyMaster.findFirst({
      where: {
        warehouseId,
        name: trimmed,
        isDeleted: false,
      },
    });

    if (existing) {
      return res.status(409).json({ success: false, message: 'Company name already exists' });
    }

    const created = await prisma.companyMaster.create({
      data: {
        warehouseId,
        name: trimmed,
        description: description ? description.trim() : null,
      },
    });

    res.status(201).json({ success: true, data: created });
  } catch (err) {
    next(err);
  }
});

// DELETE /api/company-masters/:id (Soft delete)
router.delete('/:id', async (req, res, next) => {
  try {
    const warehouseId = req.user.warehouseId;
    const { id } = req.params;

    const existing = await prisma.companyMaster.findFirst({
      where: { id, warehouseId, isDeleted: false },
    });

    if (!existing) {
      return res.status(404).json({ success: false, message: 'Company not found' });
    }

    await prisma.companyMaster.update({
      where: { id },
      data: { isDeleted: true },
    });

    res.json({ success: true, message: 'Company deleted successfully' });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
