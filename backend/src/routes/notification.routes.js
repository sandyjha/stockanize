const express = require('express');
const asyncHandler = require('../utils/asyncHandler');
const { requireAuth, requireRole } = require('../middlewares/auth');
const { ok } = require('../utils/apiResponse');
const {
  listNotificationsForUser,
  markNotificationsRead,
} = require('../services/warehouseNotification.service');

const router = express.Router();
router.use(requireAuth, requireRole('WAREHOUSE_ADMIN', 'CUSTOMER'));

router.get(
  '/',
  asyncHandler(async (req, res) => {
    const data = await listNotificationsForUser(req.user.id);
    return ok(res, data);
  })
);

router.patch(
  '/read',
  asyncHandler(async (req, res) => {
    const data = await markNotificationsRead(req.user.id, req.body?.notificationId);
    return ok(res, data, 'Notifications marked as read');
  })
);

module.exports = router;
