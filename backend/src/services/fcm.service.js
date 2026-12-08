const { initializeApp, getApps, cert } = require('firebase-admin/app');
const { getMessaging } = require('firebase-admin/messaging');
const prisma = require('../config/prisma');
const config = require('../config');

let fcmInitialized = false;

if (config.firebase?.projectId && config.firebase?.clientEmail && config.firebase?.privateKey) {
  try {
    if (getApps().length === 0) {
      initializeApp({
        credential: cert({
          projectId: config.firebase.projectId,
          clientEmail: config.firebase.clientEmail,
          privateKey: config.firebase.privateKey,
        }),
      });
    }
    fcmInitialized = true;
    console.log('[FCM] Firebase Admin initialized successfully.');
  } catch (err) {
    console.error('[FCM] Firebase Admin initialization failed:', err.message);
  }
}

async function notifyCustomerUsers({ customerId, warehouseId, type, dbType, title, body, referenceId }) {
  if (!customerId) return;

  const customerUsers = await prisma.user.findMany({
    where: {
      customerId,
      status: 'ACTIVE',
      isDeleted: false,
    },
    select: { id: true, fcmToken: true },
  });

  if (customerUsers.length === 0) return;

  // 1. Save In-App Notification for every user of that customer
  await prisma.notification.createMany({
    data: customerUsers.map((u) => ({
      userId: u.id,
      customerId,
      warehouseId: warehouseId || null,
      type: dbType || type,
      title,
      body,
      referenceId: referenceId || null,
    })),
  });

  // 2. Send FCM Push Notification if Firebase is configured
  const tokens = customerUsers.map((u) => u.fcmToken).filter(Boolean);
  if (!fcmInitialized || tokens.length === 0) {
    console.log(`[FCM] Skipped push (initialized=${fcmInitialized}, tokens=${tokens.length}). In-app notification saved.`);
    return;
  }

  try {
    await getMessaging().sendEachForMulticast({
      tokens,
      notification: { title, body },
      data: {
        type: String(type),
        referenceId: String(referenceId || ''),
        customerId: String(customerId),
      },
      android: {
        priority: 'high',
        notification: {
          channelId: 'stock_approvals',
          sound: 'default',
        },
      },
    });
  } catch (err) {
    console.error('[FCM] Push send error:', err.message);
  }
}

module.exports = { notifyCustomerUsers };