const prisma = require('../config/prisma');
const { buildWhatsappShareLink } = require('../utils/generators');

/**
 * Build & log a WhatsApp share deep-link. The Super Admin / Warehouse Admin
 * will click this link in the UI to send the message from their own WhatsApp.
 */
async function buildAndLogShare({ toPhone, message, createdBy }) {
  const shareLink = buildWhatsappShareLink(toPhone, message);
  await prisma.whatsappLog.create({
    data: { toPhone, message, shareLink, createdBy: createdBy || null },
  });
  return shareLink;
}

function warehouseWelcomeMessage({ warehouseName, loginUrl, email, tempPassword }) {
  return (
    `*Welcome to Stockanize WMS!*\n\n` +
    `Warehouse: *${warehouseName}*\n` +
    `Login: ${loginUrl}\n` +
    `Email: ${email}\n` +
    `Temp Password: ${tempPassword}\n\n` +
    `Please change your password after first login.`
  );
}

const DEFAULT_MOBILE_APP_URL = 'https://play.google.com/store/apps/details?id=com.stockanize.client';

function customerWelcomeMessage({ businessName, mobileDownloadUrl, email, tempPassword }) {
  const appUrl = mobileDownloadUrl || DEFAULT_MOBILE_APP_URL;
  return [
    `*Welcome to ${businessName} on Stockanize!*`,
    '',
    `Mobile App: ${appUrl}`,
    `Email: ${email}`,
    `Temp Password: ${tempPassword}`,
    '',
    `Please change your password after first login.`,
  ].join('\n');
}

module.exports = { buildAndLogShare, warehouseWelcomeMessage, customerWelcomeMessage };
