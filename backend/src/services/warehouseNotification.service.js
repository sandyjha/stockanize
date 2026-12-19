const prisma = require('../config/prisma');
const config = require('../config');
const { sendEmail, templates } = require('./mailer.service');
const { emitSyncEvent } = require('../realtime/socket');

function escapeHtml(val) {
  return String(val ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function buildPortalLink(actionPath) {
  if (!actionPath) return null;
  const base = String(config.urls?.appWeb || '').replace(/\/+$/, '');
  if (!/^https:\/\//i.test(base)) return null;
  const path = actionPath.startsWith('/') ? actionPath : `/${actionPath}`;
  return `${base}${path}`;
}

/**
 * Persist in-app bell notifications for active warehouse admin users, emit Socket.IO sync,
 * and email the active warehouse's primary email address (`warehouse.email`).
 */
async function notifyWarehouseActivity({
  warehouseId,
  customerId = null,
  type,
  title,
  body,
  referenceId = null,
  emailSubject,
  detailsRows = [],
  actionPath = null,
}) {
  if (!warehouseId) return;

  try {
    const [warehouse, customer] = await Promise.all([
      prisma.warehouse.findFirst({
        where: { id: warehouseId, isDeleted: false },
        include: {
          admins: {
            where: { isDeleted: false, status: 'ACTIVE', customerId: null },
            select: { id: true, email: true, fullName: true },
          },
        },
      }),
      customerId
        ? prisma.customer.findUnique({
            where: { id: customerId },
            select: { id: true, businessName: true, businessEmail: true, contactPerson: true },
          })
        : Promise.resolve(null),
    ]);

    if (!warehouse) return;

    const admins = warehouse.admins || [];
    if (admins.length > 0) {
      await prisma.notification.createMany({
        data: admins.map((u) => ({
          userId: u.id,
          customerId: customerId || null,
          warehouseId,
          type,
          title,
          body,
          referenceId: referenceId ? String(referenceId) : null,
        })),
      });
    }

    emitSyncEvent({
      warehouseId,
      customerId: customerId || null,
      entity: 'NOTIFICATION',
      action: 'CREATED',
      recordId: referenceId ? String(referenceId) : null,
    });

    if (warehouse.status === 'ACTIVE' && warehouse.email) {
      const portalUrl = buildPortalLink(actionPath);
      const rows = [
        ...(customer ? [['Customer', customer.businessName || customer.businessEmail || 'Customer']] : []),
        ...detailsRows,
      ];

      const { html, text } = templates.warehouseActivityTemplate({
        warehouseName: warehouse.name,
        title,
        body,
        rows,
        portalUrl,
      });

      // Send email asynchronously so slow SMTP does not block customer/mobile API latency
      sendEmail({
        to: warehouse.email,
        subject: emailSubject || title,
        html,
        text,
      }).catch((err) => {
        console.error('[WarehouseNotify] email failed:', err.message);
      });
    }
  } catch (err) {
    console.error('[WarehouseNotify] failed:', err.message);
  }
}

async function listNotificationsForUser(userId, { limit = 50 } = {}) {
  const [items, unreadCount] = await Promise.all([
    prisma.notification.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      take: limit,
    }),
    prisma.notification.count({
      where: { userId, isRead: false },
    }),
  ]);
  return { items, unreadCount };
}

async function markNotificationsRead(userId, notificationId) {
  const where = notificationId ? { id: notificationId, userId } : { userId, isRead: false };
  await prisma.notification.updateMany({
    where,
    data: { isRead: true },
  });
  return { updated: true };
}

module.exports = {
  notifyWarehouseActivity,
  listNotificationsForUser,
  markNotificationsRead,
};
