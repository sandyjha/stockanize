require('dotenv').config();

const { sendEmail, templates, verifySMTP } = require('../src/services/mailer.service');

(async () => {
  console.log('======================================');
  console.log('Stockanize WMS - SMTP Email Test');
  console.log('======================================');

  console.log('SMTP Host:', process.env.SMTP_HOST);
  console.log('SMTP Port:', process.env.SMTP_PORT);
  console.log('SMTP User:', process.env.SMTP_USER);
  console.log('SMTP From:', process.env.SMTP_FROM_EMAIL);

  // Don't print SMTP password.

  console.log('\n1. Testing SMTP connection...');

  const smtpConnected = await verifySMTP();

  if (!smtpConnected) {
    console.error('\n❌ SMTP connection failed.');
    console.error('Please check SMTP host, port, username, password and server connectivity.');
    process.exit(1);
  }

  console.log('\n✅ SMTP connection successful.');

  console.log('\n2. Sending test email...');

  const r1 = await sendEmail({
    to: process.env.SMTP_USER,
    subject: 'Stockanize WMS - SMTP Test',
    html: `
      <div style="font-family:Arial,sans-serif;max-width:520px">
        <h2>SMTP Test Successful</h2>
        <p>This email was sent from the Stockanize WMS Node.js backend using Nodemailer and SMTP.</p>
        <p><strong>SMTP Host:</strong> ${process.env.SMTP_HOST}</p>
        <p><strong>SMTP Port:</strong> ${process.env.SMTP_PORT}</p>
        <p><strong>From:</strong> ${process.env.SMTP_FROM_EMAIL}</p>
        <p style="font-size:11px;color:#888">
          Sent by Stockanize WMS.
        </p>
      </div>
    `,
    text: `
Stockanize WMS - SMTP Test

This email was sent using Nodemailer and SMTP.

SMTP Host: ${process.env.SMTP_HOST}
SMTP Port: ${process.env.SMTP_PORT}
From: ${process.env.SMTP_FROM_EMAIL}
    `,
  });

  console.log('\nTest email result:');
  console.log(JSON.stringify(r1, null, 2));

  if (r1.error) {
    console.error('\n❌ Email sending failed.');
    process.exit(1);
  }

  console.log('\n✅ Test email sent successfully.');

  console.log('\n3. Testing welcome warehouse template...');

  const tpl = templates.welcomeWarehouseTemplate({
    warehouseName: 'Demo Warehouse',
    contactPerson: 'Warehouse Admin',
    loginUrl: process.env.WAREHOUSE_LOGIN_URL || 'https://app.stockanize.com/warehouse/login',
    email: process.env.SMTP_USER,
    tempPassword: 'DemoTempPass123',
  });

  const r2 = await sendEmail({
    to: process.env.SMTP_USER,
    ...tpl,
  });

  console.log('\nWelcome template result:');
  console.log(JSON.stringify(r2, null, 2));

  if (r2.error) {
    console.error('\n❌ Welcome template email failed.');
    process.exit(1);
  }

  console.log('\n======================================');
  console.log('✅ ALL SMTP TESTS PASSED');
  console.log('======================================');

  process.exit(0);
})().catch((e) => {
  console.error('\n❌ SMTP TEST ERROR:', e);
  process.exit(1);
});