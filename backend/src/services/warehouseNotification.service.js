const prisma = require('../config/prisma');
const config = require('../config');
const { sendEmail } = require('./mailer.service');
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
      const tableHtml = rows.length
        ? `<table style="border-collapse:collapse;margin-top:12px;width:100%;max-width:560px">${rows
            .map(
              ([k, v]) =>
                `<tr><td style="padding:8px 12px;border:1px solid #e4e4e7;background:#fafafa;font-weight:600;width:36%">${escapeHtml(
                  k
                )}</td><td style="padding:8px 12px;border:1px solid #e4e4e7">${escapeHtml(v)}</td></tr>`
            )
            .join('')}</table>`
        : '';

      const linkHtml = portalUrl
        ? `<p style="margin-top:16px"><a href="${escapeHtml(
            portalUrl
          )}" style="display:inline-block;padding:10px 16px;background:#09090b;color:#ffffff;text-decoration:none;border-radius:6px;font-weight:600">Open in Stockanize</a></p>`
        : '';

      const html = `
        <div style="font-family:Arial,sans-serif;max-width:640px;margin:0 auto;color:#18181b;line-height:1.5">
          <h2 style="margin-bottom:8px">${escapeHtml(title)}</h2>
          <p style="margin:0 0 12px">${escapeHtml(body)}</p>
          ${tableHtml}
          ${linkHtml}
          <p style="margin-top:20px;font-size:12px;color:#71717a">Sent by Stockanize WMS</p>
        </div>`;

      const textLines = [title, '', body];
      if (rows.length) {
        textLines.push('', ...rows.map(([k, v]) => `${k}: ${v}`));
      }
      if (portalUrl) {
        textLines.push('', `View in Stockanize: ${portalUrl}`);
      }

      // Send email asynchronously so slow SMTP does not block customer/mobile API latency
      sendEmail({
        to: warehouse.email,
        subject: emailSubject || title,
        html,
        text: textLines.join('\n'),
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
