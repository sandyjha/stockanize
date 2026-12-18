const test = require('node:test');
const assert = require('node:assert/strict');
const Module = require('node:module');

function loadWithMocks(targetPath, mocks) {
  const resolved = require.resolve(targetPath);
  const originalLoad = Module._load;

  Module._load = function (request, parent, isMain) {
    if (Object.prototype.hasOwnProperty.call(mocks, request)) {
      return mocks[request];
    }
    return originalLoad.apply(this, arguments);
  };

  delete require.cache[resolved];
  try {
    return require(resolved);
  } finally {
    Module._load = originalLoad;
    delete require.cache[resolved];
  }
}

test('mailer templates & sendEmail cover all stock and dispatch activities safely', async () => {
  const logs = [];
  const sentMails = [];

  const mockPrisma = {
    emailLog: {
      create: async ({ data }) => {
        const row = { id: `log-${logs.length + 1}`, ...data };
        logs.push(row);
        return row;
      },
      update: async ({ where, data }) => {
        const row = logs.find((l) => l.id === where.id);
        if (row) Object.assign(row, data);
        return row;
      },
    },
  };

  const mockNodemailer = {
    createTransport: (opts) => ({
      __opts: opts,
      verify: async () => true,
      sendMail: async (mailOptions) => {
        sentMails.push({ opts, mailOptions });
        return { messageId: `msg-${sentMails.length}`, accepted: [mailOptions.to], rejected: [], response: '250 OK' };
      },
    }),
  };

  // Set SMTP env vars AFTER loading config? No, verify dynamic pickup even if changed later.
  process.env.SMTP_HOST = 'smtp.example.test';
  process.env.SMTP_PORT = '587';
  process.env.SMTP_USER = 'noreply@stockanize.test';
  process.env.SMTP_PASSWORD = 'secret';
  process.env.SMTP_FROM_EMAIL = 'noreply@stockanize.test';
  process.env.SMTP_FROM_NAME = 'Stockanize Test';

  const mailer = loadWithMocks('../src/services/mailer.service', {
    nodemailer: mockNodemailer,
    '../config/prisma': mockPrisma,
  });

  // Dynamic SMTP env change (simulating dotenv loaded after module import)
  process.env.SMTP_HOST = 'smtp2.example.test';
  process.env.SMTP_PORT = '465';

  // Stock templates
  for (const eventType of ['ADDED', 'UPDATED', 'APPROVED', 'REJECTED']) {
    const tpl = mailer.templates.stockActivityTemplate({
      greetingName: 'Alice <Owner>',
      warehouseName: 'Central WH & Co',
      eventType,
      stockId: 'STK-001',
      productName: 'Paracetamol <b>500mg</b>',
      companyName: 'Acme Pharma',
      batchNumber: 'B-101',
      quantity: 50,
      unitLabel: 'Cartons',
      inDate: new Date('2026-12-10T00:00:00.000Z'),
      reason: eventType === 'REJECTED' ? 'Damaged box' : null,
      mobileDownloadUrl: 'https://play.google.com/store/apps/details?id=com.stockanize.client',
    });
    assert.ok(tpl.subject.length > 0);
    assert.ok(!tpl.html.includes('<Owner>'), 'Must escape HTML in greeting');
    assert.ok(!tpl.html.includes('<b>500mg</b>'), 'Must escape HTML in productName');
    assert.ok(tpl.text.includes('STK-001'));

    const res = await mailer.sendEmail({ to: 'client@example.com', ...tpl });
    assert.ok(res.messageId, `Stock ${eventType} email should send`);
  }

  // Dispatch templates
  const dispatchEvents = [
    'CREATED',
    'UPDATED',
    'APPROVED',
    'REJECTED',
    'CANCELLED_BY_CUSTOMER',
    'CANCELLED_BY_WAREHOUSE',
    'DISPATCHED',
  ];
  for (const eventType of dispatchEvents) {
    const tpl = mailer.templates.dispatchActivityTemplate({
      greetingName: 'Bob',
      warehouseName: 'Central WH',
      eventType,
      dispatchRef: 'DSP-042',
      statusLabel: eventType === 'DISPATCHED' ? 'DISPATCHED' : 'PENDING',
      items: [
        { productName: 'Widget <X>', batchNumber: 'B-200', requestedQuantity: 10, unit: 'Boxes' },
      ],
      requestedDispatchDate: new Date('2026-12-20T00:00:00.000Z'),
      dispatchDate: eventType === 'DISPATCHED' ? new Date('2026-12-19T00:00:00.000Z') : null,
      dispatchLocation: 'Dock 3',
      invoiceNumber: eventType === 'DISPATCHED' ? 'INV-2026-000042' : null,
      invoiceGrandTotal: eventType === 'DISPATCHED' ? 1180 : null,
      reason: eventType.includes('REJECTED') || eventType.includes('CANCELLED') ? 'Schedule change' : null,
      notes: 'Handle carefully',
      mobileDownloadUrl: 'http://insecure.example.com/app', // Must be omitted by safeHttpsUrl
    });
    assert.ok(tpl.subject.includes('DSP-042'));
    assert.ok(!tpl.html.includes('<X>'), 'Must escape HTML in item productName');
    assert.ok(!tpl.html.includes('http://insecure.example.com'), 'Must omit non-https CTA URL');
    if (eventType === 'DISPATCHED') {
      assert.ok(tpl.subject.includes('INV-2026-000042'));
      assert.ok(tpl.html.includes('INR 1180.00'));
    }

    const res = await mailer.sendEmail({ to: 'client@example.com', ...tpl });
    assert.ok(res.messageId, `Dispatch ${eventType} email should send`);
  }

  assert.equal(sentMails.length, 11);
  assert.equal(sentMails[0].opts.host, 'smtp2.example.test', 'Should pick up updated SMTP_HOST dynamically');
  assert.equal(sentMails[0].opts.secure, true, 'Port 465 should use implicit TLS');
  assert.ok(logs.every((l) => l.status === 'SENT'));

  // Missing recipient handled cleanly
  const badRes = await mailer.sendEmail({ to: '  ', subject: 'x', text: 'y' });
  assert.ok(badRes.error);
});

test('customerEmail.service deduplicates recipients, falls back to active user emails, and sends stock & dispatch emails', async () => {
  const sent = [];
  const mockConfig = {
    urls: {
      mobileDownload: 'https://play.google.com/store/apps/details?id=com.stockanize.client',
    },
  };
  const mockPrisma = {
    customer: {
      findUnique: async ({ where }) => {
        if (where.id === 'cust-with-both') {
          return {
            id: 'cust-with-both',
            businessName: 'Sunrise Pharma',
            contactPerson: 'Ravi',
            businessEmail: 'Billing@Sunrise.test',
            warehouse: { name: 'Mumbai Hub' },
            users: [{ email: 'billing@sunrise.test' }, { email: 'ops@sunrise.test' }, { email: 'invalid-email' }],
          };
        }
        if (where.id === 'cust-user-only') {
          return {
            id: 'cust-user-only',
            businessName: 'Fallback Co',
            contactPerson: 'Meera',
            businessEmail: '',
            warehouse: { name: 'Delhi Hub' },
            users: [{ email: 'meera@fallback.test' }],
          };
        }
        return null;
      },
    },
    warehouse: {
      findUnique: async () => ({ name: 'Fallback WH' }),
    },
  };

  const mockMailer = {
    sendEmail: async (args) => {
      sent.push(args);
      return { messageId: `m-${sent.length}` };
    },
    templates: {
      stockActivityTemplate: (args) => ({ subject: `STOCK:${args.eventType}:${args.stockId}`, html: '<p>s</p>', text: 's' }),
      dispatchActivityTemplate: (args) => ({ subject: `DISPATCH:${args.eventType}:${args.dispatchRef}`, html: '<p>d</p>', text: 'd' }),
    },
  };

  const svc = loadWithMocks('../src/services/customerEmail.service', {
    '../config/prisma': mockPrisma,
    '../config': mockConfig,
    './mailer.service': mockMailer,
  });

  const stockRecipients = await svc.sendCustomerStockEmail({
    customerId: 'cust-with-both',
    warehouseId: 'wh-1',
    eventType: 'ADDED',
    inventory: { id: 'inv-1', businessId: 'STK-9', productName: 'Prod', companyName: 'Co', batchNumber: 'B1', cartonQuantity: 5, inDate: new Date(), approvalStatus: 'PENDING_APPROVAL' },
    unitLabel: 'Cartons',
  });
  assert.deepEqual(stockRecipients, ['billing@sunrise.test', 'ops@sunrise.test']);

  const dispRecipients = await svc.sendCustomerDispatchEmail({
    customerId: 'cust-user-only',
    warehouseId: 'wh-2',
    eventType: 'DISPATCHED',
    dispatch: {
      id: 'd-1',
      businessId: 'DSP-9',
      status: 'DISPATCHED',
      items: [{ productName: 'Prod', batchNumber: 'B1', requestedQuantity: 5, unit: 'Cartons' }],
    },
    invoice: { invoiceNumber: 'INV-2026-000009', grandTotal: 500 },
  });
  assert.deepEqual(dispRecipients, ['meera@fallback.test']);

  assert.equal(sent.length, 3);
  assert.equal(sent[0].to, 'billing@sunrise.test');
  assert.equal(sent[0].subject, 'STOCK:ADDED:STK-9');
  assert.equal(sent[1].to, 'ops@sunrise.test');
  assert.equal(sent[2].to, 'meera@fallback.test');
  assert.equal(sent[2].subject, 'DISPATCH:DISPATCHED:DSP-9');
});
