const prisma = require('../config/prisma');
const config = require('../config');
const { sendEmail, templates } = require('./mailer.service');

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function resolveRecipientEmails(customer, activeUsers = []) {
  const seen = new Set();
  const add = (raw) => {
    const email = String(raw || '').trim().toLowerCase();
    if (email && EMAIL_RE.test(email)) {
      seen.add(email);
    }
  };

  if (customer?.businessEmail) add(customer.businessEmail);
  for (const u of activeUsers || []) {
    add(u?.email);
  }
  return Array.from(seen);
}

async function loadCustomerContext(customerId, warehouseId = null) {
  if (!customerId) return null;

  const customer = await prisma.customer.findUnique({
    where: { id: customerId },
    select: {
      id: true,
      businessName: true,
      contactPerson: true,
      businessEmail: true,
      warehouse: { select: { name: true } },
      users: {
        where: { isDeleted: false, status: 'ACTIVE' },
        select: { email: true },
      },
    },
  });

  if (!customer) return null;

  let warehouseName = customer.warehouse?.name || null;
  if (!warehouseName && warehouseId) {
    const wh = await prisma.warehouse.findUnique({
      where: { id: warehouseId },
      select: { name: true },
    });
    warehouseName = wh?.name || null;
  }

  return {
    customer,
    warehouseName: warehouseName || 'your warehouse',
    greetingName: customer.contactPerson || customer.businessName || 'Customer',
    recipients: resolveRecipientEmails(customer, customer.users),
  };
}

function sendToRecipients(recipients, templatePayload, logPrefix) {
  for (const to of recipients) {
    sendEmail({
      to,
      ...templatePayload,
    }).catch((err) => {
      console.error(`[${logPrefix}] email failed for ${to}:`, err.message);
    });
  }
}

async function sendCustomerStockEmail({
  customerId,
  warehouseId,
  eventType,
  inventory,
  unitLabel = 'CTN',
  reason = null,
}) {
  if (!customerId || !inventory) return [];

  try {
    const ctx = await loadCustomerContext(customerId, warehouseId || inventory.warehouseId);
    if (!ctx || ctx.recipients.length === 0) {
      console.warn(`[StockEmail] No valid recipient email found for customer ${customerId}`);
      return [];
    }

    const payload = templates.stockActivityTemplate({
      greetingName: ctx.greetingName,
      warehouseName: ctx.warehouseName,
      eventType,
      stockId: inventory.businessId || inventory.id,
      productName: inventory.productName,
      companyName: inventory.companyName,
      batchNumber: inventory.batchNumber,
      quantity: inventory.cartonQuantity,
      unitLabel,
      inDate: inventory.inDate,
      statusLabel: inventory.approvalStatus,
      reason: reason || inventory.rejectionReason || null,
      mobileDownloadUrl: config.urls?.mobileDownload,
    });

    sendToRecipients(ctx.recipients, payload, 'StockEmail');
    return ctx.recipients;
  } catch (err) {
    console.error('[StockEmail] failed:', err.message);
    return [];
  }
}

async function sendCustomerDispatchEmail({
  customerId,
  warehouseId,
  eventType,
  dispatch,
  reason = null,
  invoice = null,
}) {
  if (!customerId || !dispatch) return [];

  try {
    const ctx = await loadCustomerContext(customerId, warehouseId || dispatch.warehouseId);
    if (!ctx || ctx.recipients.length === 0) {
      console.warn(`[DispatchEmail] No valid recipient email found for customer ${customerId}`);
      return [];
    }

    const items = Array.isArray(dispatch.items) ? dispatch.items : [];
    const totalQty = items.reduce((s, it) => s + Number(it.requestedQuantity ?? it.quantity ?? 0), 0);
    const invNumber =
      invoice?.invoiceNumber ||
      dispatch.invoice?.invoiceNumber ||
      (dispatch.invoiceNumber && String(dispatch.invoiceNumber).startsWith('INV-') ? dispatch.invoiceNumber : null) ||
      null;
    const invGrandTotal =
      invoice?.grandTotal != null
        ? Number(invoice.grandTotal)
        : dispatch.invoice?.grandTotal != null
        ? Number(dispatch.invoice.grandTotal)
        : null;
    const custInvRef =
      dispatch.dispatchInvoiceNumber ||
      (dispatch.customerInvoiceNumber && dispatch.customerInvoiceNumber !== invNumber
        ? dispatch.customerInvoiceNumber
        : null);

    const payload = templates.dispatchActivityTemplate({
      greetingName: ctx.greetingName,
      warehouseName: ctx.warehouseName,
      eventType,
      dispatchRef: dispatch.businessId || dispatch.id,
      statusLabel: dispatch.status,
      items,
      totalQty,
      requestedDispatchDate: dispatch.requestedDispatchDate,
      dispatchDate: dispatch.dispatchDate,
      dispatchLocation: dispatch.dispatchLocation,
      customerInvoiceNumber: custInvRef,
      invoiceNumber: invNumber,
      invoiceGrandTotal: invGrandTotal,
      notes: dispatch.notes || null,
      reason: reason || dispatch.rejectionReason || dispatch.cancellationNote || null,
      mobileDownloadUrl: config.urls?.mobileDownload,
    });

    sendToRecipients(ctx.recipients, payload, 'DispatchEmail');
    return ctx.recipients;
  } catch (err) {
    console.error('[DispatchEmail] failed:', err.message);
    return [];
  }
}

module.exports = {
  resolveRecipientEmails,
  sendCustomerStockEmail,
  sendCustomerDispatchEmail,
};
