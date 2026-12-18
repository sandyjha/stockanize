const nodemailer = require('nodemailer');
const prisma = require('../config/prisma');

const FORM_TAG_RE = /<\s*(form|input|textarea|select)\b/i;

let cachedTransporter = null;
let cachedTransportKey = null;

function getSmtpConfig() {
  const host = process.env.SMTP_HOST;
  const port = Number(process.env.SMTP_PORT || 587);
  const secure = port === 465 || process.env.SMTP_SECURE === 'true';
  const user = process.env.SMTP_USER;
  const pass = process.env.SMTP_PASSWORD;
  const fromEmail = process.env.SMTP_FROM_EMAIL || user;
  const fromName = process.env.SMTP_FROM_NAME || 'Stockanize WMS';
  const replyTo = process.env.EMAIL_REPLY_TO || null;
  return { host, port, secure, user, pass, fromEmail, fromName, replyTo };
}

/**
 * Lazily build/reuse the Nodemailer SMTP transporter so env vars loaded
 * after module import (e.g. via dotenv in scripts/tests) are always picked up.
 *
 * Port 587:
 * - secure: false (STARTTLS)
 *
 * Port 465:
 * - secure: true (implicit TLS)
 */
function getTransporter() {
  const smtp = getSmtpConfig();
  const key = JSON.stringify([smtp.host, smtp.port, smtp.secure, smtp.user, smtp.pass]);
  if (!cachedTransporter || cachedTransportKey !== key) {
    cachedTransporter = nodemailer.createTransport({
      host: smtp.host,
      port: smtp.port,
      secure: smtp.secure,
      auth: {
        user: smtp.user,
        pass: smtp.pass,
      },
    });
    cachedTransportKey = key;
  }
  return { transporter: cachedTransporter, smtp };
}

function escapeHtml(val) {
  return String(val ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function safeHttpsUrl(url) {
  const s = String(url || '').trim();
  return /^https:\/\//i.test(s) ? s : null;
}

function formatDateText(val) {
  if (!val) return null;
  const d = val instanceof Date ? val : new Date(val);
  if (Number.isNaN(d.getTime())) return null;
  return d.toDateString();
}

function renderKeyValueTable(rows) {
  const filtered = (rows || []).filter(([, v]) => v !== undefined && v !== null && String(v).trim() !== '');
  if (!filtered.length) return '';
  return `<table style="border-collapse:collapse;margin-top:12px;width:100%;max-width:580px">${filtered
    .map(
      ([k, v]) =>
        `<tr><td style="padding:8px 12px;border:1px solid #e4e4e7;background:#fafafa;font-weight:600;width:36%;font-size:13px">${escapeHtml(
          k
        )}</td><td style="padding:8px 12px;border:1px solid #e4e4e7;font-size:13px">${escapeHtml(v)}</td></tr>`
    )
    .join('')}</table>`;
}

function renderItemsTable(items) {
  if (!Array.isArray(items) || items.length === 0) return '';
  const bodyRows = items
    .map((it) => {
      const unit = it.unit || 'CTN';
      const qty = it.requestedQuantity ?? it.quantity ?? '';
      return `<tr>
        <td style="padding:7px 10px;border:1px solid #e4e4e7;font-size:13px">${escapeHtml(it.productName || 'Item')}</td>
        <td style="padding:7px 10px;border:1px solid #e4e4e7;font-size:13px">${escapeHtml(it.batchNumber || '—')}</td>
        <td style="padding:7px 10px;border:1px solid #e4e4e7;font-size:13px;text-align:right">${escapeHtml(qty)} ${escapeHtml(unit)}</td>
      </tr>`;
    })
    .join('');

  return `<table style="border-collapse:collapse;margin-top:16px;width:100%;max-width:580px">
    <thead>
      <tr style="background:#f4f4f5">
        <th style="padding:8px 10px;border:1px solid #e4e4e7;text-align:left;font-size:12px">Product</th>
        <th style="padding:8px 10px;border:1px solid #e4e4e7;text-align:left;font-size:12px">Batch #</th>
        <th style="padding:8px 10px;border:1px solid #e4e4e7;text-align:right;font-size:12px">Quantity</th>
      </tr>
    </thead>
    <tbody>${bodyRows}</tbody>
  </table>`;
}

function renderMobileAppCta(mobileDownloadUrl) {
  const url = safeHttpsUrl(mobileDownloadUrl || DEFAULT_MOBILE_APP_URL);
  if (!url) return '';
  return `<p style="margin-top:16px"><a href="${escapeHtml(
    url
  )}" style="display:inline-block;padding:10px 16px;background:#09090b;color:#ffffff;text-decoration:none;border-radius:6px;font-weight:600;font-size:13px">Open Stockanize App</a></p>`;
}

/**
 * Validate email HTML for safety.
 */
function assertSafeEmail(subject, html) {
  if (FORM_TAG_RE.test(html)) {
    throw new Error('Email must not contain <form>/<input>');
  }

  const hrefRe = /(?:href|src)\s*=\s*["']([^"']+)["']/gi;
  let m;

  while ((m = hrefRe.exec(html))) {
    const url = m[1].trim().toLowerCase();

    if (
      url.startsWith('mailto:') ||
      url.startsWith('tel:') ||
      url.startsWith('cid:') ||
      url.startsWith('#')
    ) {
      continue;
    }

    if (!url.startsWith('https://')) {
      throw new Error(`Link must be absolute https: ${m[1]}`);
    }
  }
}

/**
 * Verify SMTP connection.
 *
 * This does not send an email.
 * It only verifies that the Node.js application
 * can connect and authenticate with the SMTP server.
 */
async function verifySMTP() {
  const { transporter, smtp } = getTransporter();
  try {
    await transporter.verify();

    console.log('[Mailer] SMTP connection successful');
    console.log(`[Mailer] SMTP host: ${smtp.host}`);
    console.log(`[Mailer] SMTP port: ${smtp.port}`);

    return true;
  } catch (error) {
    console.error('[Mailer] SMTP connection failed:', error.message);
    return false;
  }
}

/**
 * Send email using Nodemailer SMTP.
 */
async function sendEmail({ to, subject, html, text }) {
  const recipient = String(to || '').trim();
  if (!recipient) {
    console.warn('[Mailer] Skipped email send: missing recipient address');
    return { error: 'Missing recipient email address' };
  }

  const { transporter, smtp } = getTransporter();
  const bodyForLog = text || html || '';

  const log = await prisma.emailLog.create({
    data: {
      toEmail: recipient,
      subject,
      body: bodyForLog,
      status: 'QUEUED',
    },
  });

  try {
    if (!smtp.host) {
      throw new Error('SMTP_HOST is not configured');
    }

    assertSafeEmail(subject, html || '');

    const mailOptions = {
      from: `"${smtp.fromName}" <${smtp.fromEmail}>`,
      to: recipient,
      subject,
      text: text || undefined,
      html:
        html ||
        `<div style="font-family:Arial,sans-serif">
          ${(text || '').replace(/\n/g, '<br/>')}
        </div>`,
    };

    if (smtp.replyTo) {
      mailOptions.replyTo = smtp.replyTo;
    }

    console.log(`[Mailer] Sending email to: ${recipient}`);
    console.log(`[Mailer] Subject: ${subject}`);

    const info = await transporter.sendMail(mailOptions);

    console.log('[Mailer] Email sent successfully');
    console.log('[Mailer] Message ID:', info.messageId);
    console.log('[Mailer] SMTP response:', info.response);

    await prisma.emailLog.update({
      where: { id: log.id },
      data: {
        status: 'SENT',
        sentAt: new Date(),
      },
    });

    return {
      messageId: info.messageId,
      logId: log.id,
      accepted: info.accepted,
      rejected: info.rejected,
      response: info.response,
    };
  } catch (err) {
    const errMsg = err.message || String(err);

    await prisma.emailLog.update({
      where: { id: log.id },
      data: {
        status: 'FAILED',
        errorMessage: errMsg.slice(0, 500),
      },
    });

    console.error('[Mailer] Send failed:', errMsg);

    return {
      error: errMsg,
      logId: log.id,
    };
  }
}

// ---------- Template builders ----------

function welcomeWarehouseTemplate({
  warehouseName,
  contactPerson,
  loginUrl,
  email,
  tempPassword,
}) {
  const subject = `Welcome to Stockanize WMS — ${warehouseName}`;

  const html = `<div style="font-family:Arial,sans-serif;max-width:640px;margin:0 auto;color:#111">
    <h2>Welcome, ${contactPerson || warehouseName}!</h2>
    <p>Your warehouse <strong>${warehouseName}</strong> has been created on Stockanize WMS.</p>
    <p>
      <strong>Login URL:</strong>
      <a href="${loginUrl}">${loginUrl}</a>
    </p>
    <p>
      <strong>Email:</strong> ${email}<br/>
      <strong>Temporary Password:</strong> ${tempPassword}
    </p>
    <p>Please log in and change your password immediately.</p>
    <hr/>
    <small>This is an automated message from Stockanize WMS.</small>
  </div>`;

  const text = `Welcome to Stockanize WMS — ${warehouseName}
Login: ${loginUrl}
Email: ${email}
Temp Password: ${tempPassword}`;

  return {
    subject,
    html,
    text,
  };
}

const DEFAULT_MOBILE_APP_URL = 'https://play.google.com/store/apps/details?id=com.stockanize.client';

function welcomeCustomerTemplate({
  businessName,
  contactPerson,
  email,
  tempPassword,
  mobileDownloadUrl,
}) {
  const subject = `Welcome to ${businessName} on Stockanize`;
  const greetingName = contactPerson || businessName;
  const appUrl = mobileDownloadUrl || DEFAULT_MOBILE_APP_URL;

  const html = `<div style="font-family:Arial,sans-serif;max-width:640px;margin:0 auto;color:#111">
    <h2>Hello ${greetingName},</h2>
    <p>Your account for <strong>${businessName}</strong> has been created.</p>
    <p>
      <strong>Mobile App:</strong> <a href="${appUrl}">${appUrl}</a>
    </p>
    <p>
      <strong>Email:</strong> ${email}<br/>
      <strong>Temporary Password:</strong> ${tempPassword}
    </p>
    <p>Please log in and change your password.</p>
    <hr/>
    <small>Sent by Stockanize WMS.</small>
  </div>`;

  const text = [
    `Hello ${greetingName},`,
    `Your account for ${businessName} has been created.`,
    `Mobile App: ${appUrl}`,
    `Email: ${email}`,
    `Temporary Password: ${tempPassword}`,
    `Please log in and change your password.`,
  ].join('\n');

  return {
    subject,
    html,
    text,
  };
}

function passwordResetTemplate({
  fullName,
  resetUrl,
}) {
  const subject = 'Reset your Stockanize password';

  const html = `<div style="font-family:Arial,sans-serif;max-width:640px;margin:0 auto;color:#111">
    <h2>Hi ${fullName || ''},</h2>
    <p>Click the link below to reset your password. Valid for 1 hour.</p>
    <p>
      <a href="${resetUrl}">${resetUrl}</a>
    </p>
    <p>If you did not request this, please ignore this email.</p>
    <hr/>
    <small>Sent by Stockanize WMS.</small>
  </div>`;

  const text = `Reset your Stockanize password:
${resetUrl}

This link is valid for 1 hour.`;

  return {
    subject,
    html,
    text,
  };
}

function customerPasswordResetByAdminTemplate({
  businessName,
  contactPerson,
  email,
  tempPassword,
  mobileDownloadUrl,
}) {
  const subject = 'Your Stockanize password was reset';
  const appUrl = mobileDownloadUrl || DEFAULT_MOBILE_APP_URL;

  const html = `<div style="font-family:Arial,sans-serif;max-width:640px;margin:0 auto;color:#111">
    <h2>Hi ${contactPerson || businessName},</h2>
    <p>Your password has been reset by your warehouse administrator.</p>
    <p>
      <strong>Mobile App:</strong>
      <a href="${appUrl}">${appUrl}</a>
    </p>
    <p>
      <strong>Email:</strong> ${email}<br/>
      <strong>New Temporary Password:</strong> ${tempPassword}
    </p>
    <p>Please change it right after login.</p>
    <hr/>
    <small>Sent by Stockanize WMS.</small>
  </div>`;

  const text = `Password reset.
Mobile App: ${appUrl}
Email: ${email}
Temp Password: ${tempPassword}`;

  return {
    subject,
    html,
    text,
  };
}

function stockActivityTemplate({
  greetingName,
  warehouseName,
  eventType = 'ADDED',
  stockId,
  productName,
  companyName,
  batchNumber,
  quantity,
  unitLabel = 'CTN',
  inDate,
  statusLabel,
  reason,
  mobileDownloadUrl,
}) {
  const wh = warehouseName || 'your warehouse';
  const ref = stockId || batchNumber || productName || 'Stock';
  const inDateText = formatDateText(inDate);

  const metaByEvent = {
    ADDED: {
      subject: `Approval Required: New stock added at ${wh} (${ref})`,
      heading: 'New Stock Pending Your Approval',
      intro: `New stock has been added to your account at ${wh} and is awaiting your approval before going live.`,
      ctaNote: 'Please open your Stockanize Client App to approve or reject this entry.',
      status: statusLabel || 'PENDING_APPROVAL',
    },
    UPDATED: {
      subject: `Updated Stock Approval Required at ${wh} (${ref})`,
      heading: 'Stock Entry Updated — Pending Your Approval',
      intro: `Your pending stock entry at ${wh} was updated and replaces any previous approval request. Please review the updated details below before approving.`,
      ctaNote: 'Please open your Stockanize Client App to approve or reject the updated entry.',
      status: statusLabel || 'PENDING_APPROVAL',
    },
    APPROVED: {
      subject: `Stock Approved: ${productName || ref} (${ref})`,
      heading: 'Stock Entry Approved',
      intro: `Your stock entry at ${wh} has been approved and is now available in your live inventory.`,
      ctaNote: 'You can view the live stock balance and request dispatch anytime in the Stockanize Client App.',
      status: statusLabel || 'APPROVED',
    },
    REJECTED: {
      subject: `Stock Rejected: ${productName || ref} (${ref})`,
      heading: 'Stock Entry Rejected',
      intro: `Your stock entry at ${wh} has been marked as rejected.`,
      ctaNote: 'If you have questions about this entry, please contact your warehouse administrator.',
      status: statusLabel || 'REJECTED',
    },
  };

  const meta = metaByEvent[eventType] || metaByEvent.ADDED;
  const rows = [
    ['Stock ID', stockId || '—'],
    ['Product', productName || '—'],
    ['Company', companyName || '—'],
    ['Batch #', batchNumber || '—'],
    ['Quantity', quantity !== undefined && quantity !== null ? `${quantity} ${unitLabel}` : '—'],
    ['In Date', inDateText || '—'],
    ['Status', meta.status],
    ...(reason ? [['Reason', reason]] : []),
  ];

  const html = `<div style="font-family:Arial,sans-serif;max-width:640px;margin:0 auto;color:#18181b;line-height:1.5">
    <h2 style="margin-bottom:8px">${escapeHtml(meta.heading)}</h2>
    <p style="margin:0 0 8px">Dear ${escapeHtml(greetingName || 'Customer')},</p>
    <p style="margin:0 0 12px">${escapeHtml(meta.intro)}</p>
    ${renderKeyValueTable(rows)}
    <p style="margin-top:16px">${escapeHtml(meta.ctaNote)}</p>
    ${renderMobileAppCta(mobileDownloadUrl)}
    <p style="margin-top:16px">Regards,<br/>${escapeHtml(wh)}</p>
    <hr style="border:none;border-top:1px solid #e4e4e7;margin:18px 0"/>
    <small style="color:#71717a">Sent by Stockanize WMS.</small>
  </div>`;

  const textLines = [
    meta.heading,
    '',
    `Dear ${greetingName || 'Customer'},`,
    meta.intro,
    '',
    ...rows.map(([k, v]) => `${k}: ${v}`),
    '',
    meta.ctaNote,
    '',
    `Regards,`,
    wh,
  ];

  return {
    subject: meta.subject,
    html,
    text: textLines.join('\n'),
  };
}

function dispatchActivityTemplate({
  greetingName,
  warehouseName,
  eventType = 'CREATED',
  dispatchRef,
  statusLabel,
  items = [],
  totalQty,
  requestedDispatchDate,
  dispatchDate,
  dispatchLocation,
  customerInvoiceNumber,
  invoiceNumber,
  invoiceGrandTotal,
  notes,
  reason,
  mobileDownloadUrl,
}) {
  const wh = warehouseName || 'your warehouse';
  const ref = dispatchRef || 'Dispatch Request';
  const computedTotalQty =
    totalQty !== undefined && totalQty !== null
      ? totalQty
      : (items || []).reduce((s, it) => s + Number(it.requestedQuantity ?? it.quantity ?? 0), 0);

  const metaByEvent = {
    CREATED: {
      subject: `Dispatch Request Created: ${ref}`,
      heading: 'Dispatch Request Created',
      intro: `Your dispatch request (${ref}) has been submitted to ${wh} and is pending approval.`,
      ctaNote: 'You can track the status of this request in the Stockanize Client App.',
      status: statusLabel || 'PENDING',
    },
    UPDATED: {
      subject: `Dispatch Request Updated: ${ref}`,
      heading: 'Dispatch Request Updated',
      intro: `Your dispatch request (${ref}) at ${wh} has been updated with the details below.`,
      ctaNote: 'You can review this updated request in the Stockanize Client App.',
      status: statusLabel || 'PENDING',
    },
    APPROVED: {
      subject: `Dispatch Approved: ${ref}`,
      heading: 'Dispatch Request Approved',
      intro: `Good news! Your dispatch request (${ref}) has been approved by ${wh} and is ready for dispatch.`,
      ctaNote: 'We will notify you again once your order is dispatched.',
      status: statusLabel || 'APPROVED',
    },
    REJECTED: {
      subject: `Dispatch Rejected: ${ref}`,
      heading: 'Dispatch Request Rejected',
      intro: `Your dispatch request (${ref}) was rejected by ${wh}. Any reserved stock quantity has been returned to your available balance.`,
      ctaNote: 'Please open the Stockanize Client App to review details or contact your warehouse administrator.',
      status: statusLabel || 'REJECTED',
    },
    CANCELLED_BY_CUSTOMER: {
      subject: `Dispatch Cancelled: ${ref}`,
      heading: 'Dispatch Request Cancelled',
      intro: `Your dispatch request (${ref}) at ${wh} has been cancelled as requested. Reserved stock has been restored to your available balance.`,
      ctaNote: 'You can view your dispatch history anytime in the Stockanize Client App.',
      status: statusLabel || 'CANCELLED',
    },
    CANCELLED_BY_WAREHOUSE: {
      subject: `Dispatch Cancelled by Warehouse: ${ref}`,
      heading: 'Dispatch Request Cancelled',
      intro: `Your dispatch request (${ref}) has been cancelled by ${wh}. Any reserved stock has been restored to your available balance.`,
      ctaNote: 'Please contact your warehouse administrator if you have any questions.',
      status: statusLabel || 'CANCELLED',
    },
    DISPATCHED: {
      subject: invoiceNumber
        ? `Order Dispatched: ${ref} (Invoice ${invoiceNumber})`
        : `Order Dispatched: ${ref}`,
      heading: 'Order Dispatched',
      intro: `Your dispatch request (${ref}) has been dispatched from ${wh}.`,
      ctaNote: 'You can view dispatch details and invoice information in the Stockanize Client App.',
      status: statusLabel || 'DISPATCHED',
    },
  };

  const meta = metaByEvent[eventType] || metaByEvent.CREATED;
  const reqDateText = formatDateText(requestedDispatchDate);
  const dispDateText = formatDateText(dispatchDate);
  const formattedInvoiceTotal =
    invoiceGrandTotal !== undefined && invoiceGrandTotal !== null && !Number.isNaN(Number(invoiceGrandTotal))
      ? `INR ${Number(invoiceGrandTotal).toFixed(2)}`
      : null;

  const rows = [
    ['Dispatch ID', ref],
    ['Status', meta.status],
    ['Items', String((items || []).length)],
    ['Total Quantity', String(computedTotalQty)],
    ...(reqDateText ? [['Requested Date', reqDateText]] : []),
    ...(dispDateText ? [['Dispatch Date', dispDateText]] : []),
    ...(dispatchLocation ? [['Dispatch Location', dispatchLocation]] : []),
    ...(customerInvoiceNumber ? [['Reference Invoice #', customerInvoiceNumber]] : []),
    ...(invoiceNumber ? [['Generated Invoice #', invoiceNumber]] : []),
    ...(formattedInvoiceTotal ? [['Invoice Total', formattedInvoiceTotal]] : []),
    ...(reason ? [['Reason', reason]] : []),
    ...(notes ? [['Notes', notes]] : []),
  ];

  const itemsHtml = renderItemsTable(items);
  const html = `<div style="font-family:Arial,sans-serif;max-width:640px;margin:0 auto;color:#18181b;line-height:1.5">
    <h2 style="margin-bottom:8px">${escapeHtml(meta.heading)}</h2>
    <p style="margin:0 0 8px">Dear ${escapeHtml(greetingName || 'Customer')},</p>
    <p style="margin:0 0 12px">${escapeHtml(meta.intro)}</p>
    ${renderKeyValueTable(rows)}
    ${itemsHtml}
    <p style="margin-top:16px">${escapeHtml(meta.ctaNote)}</p>
    ${renderMobileAppCta(mobileDownloadUrl)}
    <p style="margin-top:16px">Regards,<br/>${escapeHtml(wh)}</p>
    <hr style="border:none;border-top:1px solid #e4e4e7;margin:18px 0"/>
    <small style="color:#71717a">Sent by Stockanize WMS.</small>
  </div>`;

  const textItems = (items || []).map(
    (it) => `- ${it.productName || 'Item'} (Batch: ${it.batchNumber || '—'}): ${it.requestedQuantity ?? it.quantity ?? ''} ${it.unit || 'CTN'}`
  );

  const textLines = [
    meta.heading,
    '',
    `Dear ${greetingName || 'Customer'},`,
    meta.intro,
    '',
    ...rows.map(([k, v]) => `${k}: ${v}`),
    ...(textItems.length ? ['', 'Items:', ...textItems] : []),
    '',
    meta.ctaNote,
    '',
    'Regards,',
    wh,
  ];

  return {
    subject: meta.subject,
    html,
    text: textLines.join('\n'),
  };
}

module.exports = {
  sendEmail,
  verifySMTP,
  escapeHtml,

  templates: {
    welcomeWarehouseTemplate,
    welcomeCustomerTemplate,
    passwordResetTemplate,
    customerPasswordResetByAdminTemplate,
    stockActivityTemplate,
    dispatchActivityTemplate,
  },
};