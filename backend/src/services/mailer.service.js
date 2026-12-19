const fs = require('fs');
const path = require('path');
const nodemailer = require('nodemailer');
const prisma = require('../config/prisma');

const FORM_TAG_RE = /<\s*(form|input|textarea|select)\b/i;
const STOCKANIZE_LOGO_PATH = path.join(__dirname, '../assets/stockanize-logo.png');
const DEFAULT_MOBILE_APP_URL = 'https://play.google.com/store/apps/details?id=com.stockanize.client';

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

function formatDateTimeText(val) {
  const d = val instanceof Date ? val : new Date(val || Date.now());
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
    timeZone: 'Asia/Kolkata',
  }) + ' IST';
}

function wrapStockanizeEmail({ title, subtitle, badge = 'NOTIFICATION', bodyHtml, footerNote = 'Sent by Stockanize WMS.' }) {
  return `<div style="margin:0;padding:24px 12px;background-color:#eff6ff;font-family:Arial,Helvetica,sans-serif;color:#0f172a">
    <table role="presentation" cellpadding="0" cellspacing="0" width="100%" style="max-width:620px;margin:0 auto;background-color:#ffffff;border:1px solid #bfdbfe;border-radius:12px;overflow:hidden">
      <tr>
        <td style="background-color:#08205c;background-image:linear-gradient(135deg,#08205c 0%,#1d4ed8 100%);padding:18px 24px">
          <table role="presentation" cellpadding="0" cellspacing="0" width="100%">
            <tr>
              <td style="vertical-align:middle">
                <table role="presentation" cellpadding="0" cellspacing="0">
                  <tr>
                    <td style="vertical-align:middle;padding-right:12px">
                      <div style="background-color:#ffffff;border-radius:10px;padding:4px;display:inline-block">
                        <img src="cid:stockanize-logo" width="34" height="34" alt="Stockanize" style="display:block;border-radius:6px;border:0" />
                      </div>
                    </td>
                    <td style="vertical-align:middle">
                      <div style="font-size:20px;font-weight:700;color:#ffffff;letter-spacing:-0.3px;line-height:1.1">Stockanize</div>
                      <div style="font-size:10px;font-weight:700;color:#bfdbfe;letter-spacing:1.4px;margin-top:3px">MANAGE • TRACK • DELIVER</div>
                    </td>
                  </tr>
                </table>
              </td>
              <td style="vertical-align:middle;text-align:right">
                <span style="display:inline-block;padding:5px 11px;background-color:#1e40af;border:1px solid #93c5fd;border-radius:999px;font-size:10px;font-weight:700;letter-spacing:0.8px;color:#ffffff">${escapeHtml(badge)}</span>
              </td>
            </tr>
          </table>
        </td>
      </tr>
      ${
        title
          ? `<tr>
        <td style="background-color:#f8fafc;border-bottom:1px solid #dbeafe;padding:16px 24px">
          <h2 style="margin:0;font-size:18px;font-weight:700;color:#08205c;line-height:1.3">${escapeHtml(title)}</h2>
          ${subtitle ? `<p style="margin:4px 0 0;font-size:13px;color:#475569">${escapeHtml(subtitle)}</p>` : ''}
        </td>
      </tr>`
          : ''
      }
      <tr>
        <td style="padding:22px 24px;font-size:14px;line-height:1.6;color:#1e293b">
          ${bodyHtml}
        </td>
      </tr>
      <tr>
        <td style="background-color:#f8fafc;border-top:1px solid #dbeafe;padding:14px 24px;font-size:12px;color:#64748b">
          ${escapeHtml(footerNote)}
        </td>
      </tr>
    </table>
  </div>`;
}

function renderKeyValueTable(rows) {
  const filtered = (rows || []).filter(([, v]) => v !== undefined && v !== null && String(v).trim() !== '');
  if (!filtered.length) return '';
  return `<table role="presentation" style="border-collapse:collapse;margin-top:14px;width:100%">${filtered
    .map(
      ([k, v]) =>
        `<tr><td style="padding:8px 12px;border:1px solid #dbeafe;background-color:#eff6ff;color:#08205c;font-weight:700;width:36%;font-size:13px">${escapeHtml(
          k
        )}</td><td style="padding:8px 12px;border:1px solid #dbeafe;color:#0f172a;font-size:13px">${escapeHtml(v)}</td></tr>`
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
        <td style="padding:8px 10px;border:1px solid #dbeafe;font-size:13px;color:#0f172a">${escapeHtml(it.productName || 'Item')}</td>
        <td style="padding:8px 10px;border:1px solid #dbeafe;font-size:13px;color:#334155">${escapeHtml(it.batchNumber || '—')}</td>
        <td style="padding:8px 10px;border:1px solid #dbeafe;font-size:13px;text-align:right;font-weight:600;color:#08205c">${escapeHtml(qty)} ${escapeHtml(unit)}</td>
      </tr>`;
    })
    .join('');

  return `<table role="presentation" style="border-collapse:collapse;margin-top:16px;width:100%">
    <thead>
      <tr style="background-color:#dbeafe;color:#08205c">
        <th style="padding:8px 10px;border:1px solid #bfdbfe;text-align:left;font-size:12px">Product</th>
        <th style="padding:8px 10px;border:1px solid #bfdbfe;text-align:left;font-size:12px">Batch #</th>
        <th style="padding:8px 10px;border:1px solid #bfdbfe;text-align:right;font-size:12px">Quantity</th>
      </tr>
    </thead>
    <tbody>${bodyRows}</tbody>
  </table>`;
}

function renderActionButton(url, label) {
  const safe = safeHttpsUrl(url);
  if (!safe) return '';
  return `<p style="margin:18px 0 6px"><a href="${escapeHtml(
    safe
  )}" style="display:inline-block;padding:11px 18px;background-color:#1d4ed8;color:#ffffff;text-decoration:none;border-radius:8px;font-weight:700;font-size:13px">${escapeHtml(
    label
  )}</a></p>`;
}

function renderMobileAppCta(mobileDownloadUrl) {
  return renderActionButton(mobileDownloadUrl || DEFAULT_MOBILE_APP_URL, 'Open Stockanize App');
}

function renderOtpCodeBox(code) {
  return `<div style="margin:16px 0;padding:16px 20px;background-color:#eff6ff;border:2px solid #2563eb;border-radius:10px;text-align:center">
    <div style="font-size:11px;font-weight:700;letter-spacing:1.2px;color:#1d4ed8;text-transform:uppercase;margin-bottom:6px">One-Time Verification Code</div>
    <div style="font-size:30px;font-weight:700;letter-spacing:8px;color:#08205c;font-family:'Courier New',monospace">${escapeHtml(code)}</div>
  </div>`;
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
async function sendEmail({ to, subject, html, text, attachments = [] }) {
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

    const finalHtml =
      html ||
      wrapStockanizeEmail({
        title: subject,
        bodyHtml: `<p style="margin:0">${escapeHtml(text || '').replace(/\n/g, '<br/>')}</p>`,
      });

    assertSafeEmail(subject, finalHtml);

    const finalAttachments = Array.isArray(attachments) ? [...attachments] : [];
    const needsLogo = finalHtml.includes('cid:stockanize-logo') && !finalAttachments.some((a) => a.cid === 'stockanize-logo');
    if (needsLogo && fs.existsSync(STOCKANIZE_LOGO_PATH)) {
      finalAttachments.push({
        filename: 'stockanize-logo.png',
        path: STOCKANIZE_LOGO_PATH,
        cid: 'stockanize-logo',
        contentDisposition: 'inline',
      });
    }

    const mailOptions = {
      from: `"${smtp.fromName}" <${smtp.fromEmail}>`,
      to: recipient,
      subject,
      text: text || undefined,
      html: finalHtml,
      ...(finalAttachments.length > 0 ? { attachments: finalAttachments } : {}),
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
  const greetingName = contactPerson || warehouseName;

  const bodyHtml = `
    <p style="margin:0 0 10px">Welcome <strong>${escapeHtml(greetingName)}</strong>,</p>
    <p style="margin:0 0 12px">Your warehouse account for <strong>${escapeHtml(warehouseName)}</strong> has been created on Stockanize WMS.</p>
    ${renderKeyValueTable([
      ['Warehouse', warehouseName],
      ['Login Email', email],
      ['Temporary Password', tempPassword],
    ])}
    ${renderActionButton(loginUrl, 'Sign in to Warehouse Portal')}
    <p style="margin:12px 0 0;font-size:13px;color:#475569">Please log in and change your temporary password immediately.</p>`;

  const html = wrapStockanizeEmail({
    title: 'Welcome to Stockanize WMS',
    subtitle: warehouseName,
    badge: 'WELCOME',
    bodyHtml,
  });

  const text = `Welcome to Stockanize WMS — ${warehouseName}
Login: ${loginUrl}
Email: ${email}
Temp Password: ${tempPassword}`;

  return { subject, html, text };
}

function welcomeCustomerTemplate({
  businessName,
  contactPerson,
  email,
  tempPassword,
  mobileDownloadUrl,
  warehouseName,
}) {
  const subject = `Welcome to ${businessName} on Stockanize`;
  const greetingName = contactPerson || businessName;
  const appUrl = mobileDownloadUrl || DEFAULT_MOBILE_APP_URL;

  const bodyHtml = `
    <p style="margin:0 0 10px">Hello <strong>${escapeHtml(greetingName)}</strong>,</p>
    <p style="margin:0 0 12px">Your customer account for <strong>${escapeHtml(businessName)}</strong>${warehouseName ? ` at <strong>${escapeHtml(warehouseName)}</strong>` : ''} has been created.</p>
    ${renderKeyValueTable([
      ['Business', businessName],
      ...(warehouseName ? [['Warehouse', warehouseName]] : []),
      ['Email', email],
      ['Temporary Password', tempPassword],
      ['Mobile App', appUrl],
    ])}
    ${renderMobileAppCta(appUrl)}
    <p style="margin:12px 0 0;font-size:13px;color:#475569">Please log in and change your password.</p>`;

  const html = wrapStockanizeEmail({
    title: `Account Created — ${businessName}`,
    subtitle: warehouseName ? `Warehouse: ${warehouseName}` : 'Stockanize Client Portal',
    badge: 'WELCOME',
    bodyHtml,
  });

  const text = [
    `Hello ${greetingName},`,
    `Your account for ${businessName} has been created.`,
    `Mobile App: ${appUrl}`,
    `Email: ${email}`,
    `Temporary Password: ${tempPassword}`,
    `Please log in and change your password.`,
  ].join('\n');

  return { subject, html, text };
}

function loginOtpTemplate({
  recipientName,
  accountType = 'Warehouse',
  warehouseName,
  customerName,
  code,
  ttlSeconds = 300,
}) {
  const minutes = Math.max(1, Math.floor(ttlSeconds / 60));
  const displayName = recipientName || warehouseName || customerName || 'User';
  const contextLabel = warehouseName ? ` (${warehouseName})` : '';
  const subject = `Stockanize Login OTP for ${displayName}${contextLabel}: ${code}`;

  const rows = [
    ['Account Type', accountType],
    ['Name', displayName],
    ...(customerName && customerName !== displayName ? [['Customer', customerName]] : []),
    ...(warehouseName ? [['Warehouse', warehouseName]] : []),
    ['Expires In', `${minutes} minute(s)`],
  ];

  const bodyHtml = `
    <p style="margin:0 0 10px">Hi <strong>${escapeHtml(displayName)}</strong>,</p>
    <p style="margin:0 0 12px">Use the one-time verification code below to complete your sign-in${warehouseName ? ` for <strong>${escapeHtml(warehouseName)}</strong>` : ''}:</p>
    ${renderOtpCodeBox(code)}
    ${renderKeyValueTable(rows)}
    <p style="margin:14px 0 0;font-size:13px;color:#475569">This code expires in <strong>${minutes} minute(s)</strong>. Do not share it with anyone.</p>
    <p style="margin:6px 0 0;font-size:12px;color:#64748b">If you did not attempt to log in, please ignore this email or change your password.</p>`;

  const html = wrapStockanizeEmail({
    title: 'Login Verification OTP',
    subtitle: warehouseName ? `${accountType} • ${warehouseName}` : accountType,
    badge: 'LOGIN OTP',
    bodyHtml,
  });

  const text = [
    `Hi ${displayName},`,
    `Account Type: ${accountType}`,
    ...(customerName ? [`Customer: ${customerName}`] : []),
    ...(warehouseName ? [`Warehouse: ${warehouseName}`] : []),
    `Your Stockanize one-time login code is ${code}.`,
    `It expires in ${minutes} minute(s). Do not share it.`,
  ].join('\n');

  return { subject, html, text };
}

function passwordResetOtpTemplate({
  recipientName,
  accountType = 'Customer',
  warehouseName,
  customerName,
  otp,
  expiresInMinutes = 10,
}) {
  const displayName = recipientName || customerName || warehouseName || 'User';
  const contextLabel = warehouseName ? ` (${warehouseName})` : '';
  const subject = `Password Reset OTP for ${displayName}${contextLabel} — Stockanize`;

  const rows = [
    ['OTP For', accountType],
    ['Name', displayName],
    ...(customerName && customerName !== displayName ? [['Customer', customerName]] : []),
    ...(warehouseName ? [['Warehouse', warehouseName]] : []),
    ['Valid For', `${expiresInMinutes} minute(s)`],
  ];

  const bodyHtml = `
    <p style="margin:0 0 10px">Hi <strong>${escapeHtml(displayName)}</strong>,</p>
    <p style="margin:0 0 12px">We received a request to reset the password for your Stockanize ${escapeHtml(accountType.toLowerCase())} account${warehouseName ? ` under <strong>${escapeHtml(warehouseName)}</strong>` : ''}.</p>
    ${renderOtpCodeBox(otp)}
    ${renderKeyValueTable(rows)}
    <p style="margin:14px 0 0;font-size:13px;color:#475569">Enter this 6-digit OTP to set a new password. It expires in <strong>${expiresInMinutes} minute(s)</strong>.</p>
    <p style="margin:6px 0 0;font-size:12px;color:#64748b">If you did not request a password reset, please ignore this email.</p>`;

  const html = wrapStockanizeEmail({
    title: 'Password Reset OTP',
    subtitle: warehouseName ? `${displayName} • ${warehouseName}` : displayName,
    badge: 'PASSWORD OTP',
    bodyHtml,
  });

  const text = [
    `Hi ${displayName},`,
    `Account Type: ${accountType}`,
    ...(customerName ? [`Customer: ${customerName}`] : []),
    ...(warehouseName ? [`Warehouse: ${warehouseName}`] : []),
    `Your 6-digit password reset OTP is ${otp}.`,
    `Valid for ${expiresInMinutes} minute(s). Do not share it with anyone.`,
  ].join('\n');

  return { subject, html, text };
}

function passwordResetTemplate({
  fullName,
  accountType = 'Warehouse',
  warehouseName,
  resetUrl,
}) {
  const displayName = fullName || warehouseName || 'User';
  const contextLabel = warehouseName ? ` (${warehouseName})` : '';
  const subject = `Reset your Stockanize password — ${displayName}${contextLabel}`;

  const bodyHtml = `
    <p style="margin:0 0 10px">Hi <strong>${escapeHtml(displayName)}</strong>,</p>
    <p style="margin:0 0 12px">We received a Forgot Password request for your Stockanize ${escapeHtml(accountType.toLowerCase())} account${warehouseName ? ` at <strong>${escapeHtml(warehouseName)}</strong>` : ''}.</p>
    ${renderKeyValueTable([
      ['Account Type', accountType],
      ['Name', displayName],
      ...(warehouseName ? [['Warehouse', warehouseName]] : []),
      ['Link Valid For', '1 hour'],
    ])}
    ${renderActionButton(resetUrl, 'Reset Password')}
    <p style="margin:12px 0 0;font-size:12px;color:#64748b">If the button above does not work, copy this link: <a href="${escapeHtml(resetUrl)}" style="color:#1d4ed8;word-break:break-all">${escapeHtml(resetUrl)}</a></p>
    <p style="margin:8px 0 0;font-size:12px;color:#64748b">If you did not request this password reset, you can safely ignore this email.</p>`;

  const html = wrapStockanizeEmail({
    title: 'Reset Your Password',
    subtitle: warehouseName ? `${displayName} • ${warehouseName}` : displayName,
    badge: 'PASSWORD RESET',
    bodyHtml,
  });

  const text = [
    `Hi ${displayName},`,
    ...(warehouseName ? [`Warehouse: ${warehouseName}`] : []),
    `Reset your Stockanize password using this link (valid for 1 hour):`,
    resetUrl,
  ].join('\n');

  return { subject, html, text };
}

function passwordChangedTemplate({
  recipientName,
  accountType = 'Customer',
  warehouseName,
  customerName,
  email,
  changedVia = 'Change Password',
  changedAt,
}) {
  const displayName = recipientName || customerName || warehouseName || 'User';
  const contextLabel = warehouseName ? ` (${warehouseName})` : '';
  const subject = `Password Changed Successfully — ${displayName}${contextLabel} | Stockanize`;
  const whenText = formatDateTimeText(changedAt || new Date());

  const rows = [
    ['Account Type', accountType],
    ['Name', displayName],
    ...(customerName && customerName !== displayName ? [['Customer', customerName]] : []),
    ...(warehouseName ? [['Warehouse', warehouseName]] : []),
    ...(email ? [['Account Email', email]] : []),
    ['Action', changedVia],
    ['Date & Time', whenText],
  ];

  const bodyHtml = `
    <p style="margin:0 0 10px">Hi <strong>${escapeHtml(displayName)}</strong>,</p>
    <p style="margin:0 0 12px">This is a security confirmation that your Stockanize password${warehouseName ? ` for <strong>${escapeHtml(warehouseName)}</strong>` : ''} has been changed.</p>
    ${renderKeyValueTable(rows)}
    <div style="margin-top:16px;padding:12px 14px;background-color:#eff6ff;border-left:4px solid #2563eb;border-radius:6px;font-size:13px;color:#1e3a8a">
      If you did not perform this password change, please reset your password immediately or contact ${accountType === 'Customer' ? 'your warehouse administrator' : 'Stockanize support'}.
    </div>`;

  const html = wrapStockanizeEmail({
    title: 'Password Changed Confirmation',
    subtitle: warehouseName ? `${displayName} • ${warehouseName}` : displayName,
    badge: 'SECURITY ALERT',
    bodyHtml,
  });

  const text = [
    `Hi ${displayName},`,
    `Your Stockanize password has been changed.`,
    ...rows.map(([k, v]) => `${k}: ${v}`),
    `If you did not perform this change, please contact support immediately.`,
  ].join('\n');

  return { subject, html, text };
}

function customerPasswordResetByAdminTemplate({
  businessName,
  contactPerson,
  email,
  tempPassword,
  mobileDownloadUrl,
  warehouseName,
}) {
  const greetingName = contactPerson || businessName;
  const subject = `Your Stockanize password was reset — ${greetingName}`;
  const appUrl = mobileDownloadUrl || DEFAULT_MOBILE_APP_URL;

  const bodyHtml = `
    <p style="margin:0 0 10px">Hi <strong>${escapeHtml(greetingName)}</strong>,</p>
    <p style="margin:0 0 12px">Your password has been reset by your warehouse administrator${warehouseName ? ` at <strong>${escapeHtml(warehouseName)}</strong>` : ''}.</p>
    ${renderKeyValueTable([
      ['Customer', businessName],
      ...(warehouseName ? [['Warehouse', warehouseName]] : []),
      ['Email', email],
      ['New Temporary Password', tempPassword],
      ['Mobile App', appUrl],
    ])}
    ${renderMobileAppCta(appUrl)}
    <p style="margin:12px 0 0;font-size:13px;color:#475569">Please change your temporary password right after login.</p>`;

  const html = wrapStockanizeEmail({
    title: 'Password Reset by Administrator',
    subtitle: businessName,
    badge: 'SECURITY',
    bodyHtml,
  });

  const text = `Password reset.
Mobile App: ${appUrl}
Email: ${email}
Temp Password: ${tempPassword}`;

  return { subject, html, text };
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

  const bodyHtml = `
    <p style="margin:0 0 8px">Dear <strong>${escapeHtml(greetingName || 'Customer')}</strong>,</p>
    <p style="margin:0 0 12px">${escapeHtml(meta.intro)}</p>
    ${renderKeyValueTable(rows)}
    <p style="margin:16px 0 6px">${escapeHtml(meta.ctaNote)}</p>
    ${renderMobileAppCta(mobileDownloadUrl)}
    <p style="margin:16px 0 0;color:#475569">Regards,<br/><strong style="color:#08205c">${escapeHtml(wh)}</strong></p>`;

  const html = wrapStockanizeEmail({
    title: meta.heading,
    subtitle: `Warehouse: ${wh}`,
    badge: 'INVENTORY',
    bodyHtml,
  });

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
    'Regards,',
    wh,
  ];

  return { subject: meta.subject, html, text: textLines.join('\n') };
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
  const bodyHtml = `
    <p style="margin:0 0 8px">Dear <strong>${escapeHtml(greetingName || 'Customer')}</strong>,</p>
    <p style="margin:0 0 12px">${escapeHtml(meta.intro)}</p>
    ${renderKeyValueTable(rows)}
    ${itemsHtml}
    <p style="margin:16px 0 6px">${escapeHtml(meta.ctaNote)}</p>
    ${renderMobileAppCta(mobileDownloadUrl)}
    <p style="margin:16px 0 0;color:#475569">Regards,<br/><strong style="color:#08205c">${escapeHtml(wh)}</strong></p>`;

  const html = wrapStockanizeEmail({
    title: meta.heading,
    subtitle: `Warehouse: ${wh}`,
    badge: 'DISPATCH',
    bodyHtml,
  });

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

  return { subject: meta.subject, html, text: textLines.join('\n') };
}

function warehouseActivityTemplate({
  warehouseName,
  title,
  body,
  rows = [],
  portalUrl,
}) {
  const bodyHtml = `
    <p style="margin:0 0 12px">${escapeHtml(body)}</p>
    ${renderKeyValueTable(rows)}
    ${renderActionButton(portalUrl, 'Open in Stockanize')}`;

  const html = wrapStockanizeEmail({
    title,
    subtitle: warehouseName ? `Warehouse: ${warehouseName}` : 'Customer Activity Alert',
    badge: 'ACTIVITY ALERT',
    bodyHtml,
  });

  const textLines = [title, '', body];
  if (rows.length) {
    textLines.push('', ...rows.map(([k, v]) => `${k}: ${v}`));
  }
  if (portalUrl) {
    textLines.push('', `View in Stockanize: ${portalUrl}`);
  }

  return { html, text: textLines.join('\n') };
}

module.exports = {
  sendEmail,
  verifySMTP,
  escapeHtml,
  wrapStockanizeEmail,

  templates: {
    welcomeWarehouseTemplate,
    welcomeCustomerTemplate,
    loginOtpTemplate,
    passwordResetTemplate,
    passwordResetOtpTemplate,
    passwordChangedTemplate,
    customerPasswordResetByAdminTemplate,
    stockActivityTemplate,
    dispatchActivityTemplate,
    warehouseActivityTemplate,
  },
};
