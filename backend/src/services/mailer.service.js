const nodemailer = require('nodemailer');
const prisma = require('../config/prisma');

const SMTP_HOST = process.env.SMTP_HOST;
const SMTP_PORT = Number(process.env.SMTP_PORT || 587);
const SMTP_USER = process.env.SMTP_USER;
const SMTP_PASSWORD = process.env.SMTP_PASSWORD;
const SMTP_FROM_EMAIL = process.env.SMTP_FROM_EMAIL || SMTP_USER;
const SMTP_FROM_NAME = process.env.SMTP_FROM_NAME || 'Stockanize WMS';
const EMAIL_REPLY_TO = process.env.EMAIL_REPLY_TO || null;

const FORM_TAG_RE = /<\s*(form|input|textarea|select)\b/i;

/**
 * Nodemailer SMTP transporter
 *
 * Port 587:
 * - secure: false
 * - Uses STARTTLS
 *
 * Port 465:
 * - secure: true
 * - Uses implicit TLS
 */
const transporter = nodemailer.createTransport({
  host: SMTP_HOST,
  port: SMTP_PORT,
  secure: SMTP_PORT === 465,
  auth: {
    user: SMTP_USER,
    pass: SMTP_PASSWORD,
  },
});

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
  try {
    await transporter.verify();

    console.log('[Mailer] SMTP connection successful');
    console.log(`[Mailer] SMTP host: ${SMTP_HOST}`);
    console.log(`[Mailer] SMTP port: ${SMTP_PORT}`);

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
  const bodyForLog = text || html || '';

  const log = await prisma.emailLog.create({
    data: {
      toEmail: to,
      subject,
      body: bodyForLog,
      status: 'QUEUED',
    },
  });

  try {
    assertSafeEmail(subject, html || '');

    const mailOptions = {
      from: `"${SMTP_FROM_NAME}" <${SMTP_FROM_EMAIL}>`,
      to,
      subject,
      text: text || undefined,
      html:
        html ||
        `<div style="font-family:Arial,sans-serif">
          ${(text || '').replace(/\n/g, '<br/>')}
        </div>`,
    };

    if (EMAIL_REPLY_TO) {
      mailOptions.replyTo = EMAIL_REPLY_TO;
    }

    console.log(`[Mailer] Sending email to: ${to}`);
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

module.exports = {
  sendEmail,
  verifySMTP,

  templates: {
    welcomeWarehouseTemplate,
    welcomeCustomerTemplate,
    passwordResetTemplate,
    customerPasswordResetByAdminTemplate,
  },
};