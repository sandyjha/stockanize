const crypto = require('crypto');

/**
 * Generates a temporary password with:
 *  - 1 uppercase, 1 lowercase, 1 digit, 1 symbol, and random extras.
 *  Length: default 10.
 */
function generateTempPassword(length = 10) {
  const upper = 'ABCDEFGHJKMNPQRSTUVWXYZ';
  const lower = 'abcdefghjkmnpqrstuvwxyz';
  const digits = '23456789';
  const symbols = '@#$%&*!';
  const all = upper + lower + digits + symbols;

  const pick = (set) => set[crypto.randomInt(0, set.length)];
  const chars = [pick(upper), pick(lower), pick(digits), pick(symbols)];
  for (let i = chars.length; i < length; i++) chars.push(pick(all));

  // Shuffle
  for (let i = chars.length - 1; i > 0; i--) {
    const j = crypto.randomInt(0, i + 1);
    [chars[i], chars[j]] = [chars[j], chars[i]];
  }
  return chars.join('');
}

/**
 * Generate an invoice number: PREFIX-YYYYMM-XXXXX
 */
function generateInvoiceNumber(prefix = 'INV') {
  const d = new Date();
  const ym = `${d.getUTCFullYear()}${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
  const rand = crypto.randomInt(10000, 99999);
  return `${prefix}-${ym}-${rand}`;
}

/**
 * Build a WhatsApp share deep-link (both wa.me & api.whatsapp.com).
 * Frontend can open this URL — user's WhatsApp app sends the message.
 */
function buildWhatsappShareLink(phone, message) {
  const normalizedPhone = (phone || '').replace(/[^0-9]/g, '');
  const encoded = encodeURIComponent(message);
  return normalizedPhone
    ? `https://wa.me/${normalizedPhone}?text=${encoded}`
    : `https://wa.me/?text=${encoded}`;
}

/**
 * Days difference between two dates (rounded up so partial day = 1 day).
 * Ensures minimum 1 storage day (goods stored & dispatched same day still counts as 1).
 */
function diffDaysCeil(fromDate, toDate) {
  const ms = new Date(toDate).getTime() - new Date(fromDate).getTime();
  if (ms <= 0) return 1;
  return Math.max(1, Math.ceil(ms / (1000 * 60 * 60 * 24)));
}

module.exports = {
  generateTempPassword,
  generateInvoiceNumber,
  buildWhatsappShareLink,
  diffDaysCeil,
};
