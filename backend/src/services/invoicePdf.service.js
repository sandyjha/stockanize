const fs = require("fs");
const path = require("path");

const WATERMARK_PATH = path.join(__dirname, "../assets/main_image.png");

function drawPageWatermark(doc) {
  if (!fs.existsSync(WATERMARK_PATH)) return;
  try {
    doc.save();
    doc.opacity(0.25);
    const pageWidth = doc.page.width;
    const pageHeight = doc.page.height;
    const imgWidth = pageWidth - 40;
    const imgHeight = imgWidth * (2 / 3);
    const x = (pageWidth - imgWidth) / 2;
    const y = (pageHeight - imgHeight) / 2;
    doc.image(WATERMARK_PATH, x, y, { width: imgWidth });
    doc.restore();
  } catch (err) {
    console.error("Failed to render watermark:", err.message);
  }
}
const PDFDocument = require('pdfkit');
const prisma = require('../config/prisma');
const ApiError = require('../utils/ApiError');
function moneyRaw(v) {
  return Number(v || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function fmtDate(d) {
  if (!d) return '—';
  const dt = new Date(d);
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const day = String(dt.getUTCDate()).padStart(2, '0');
  const mo = months[dt.getUTCMonth()];
  const yr = String(dt.getUTCFullYear()).slice(-2);
  return `${day}-${mo}-${yr}`;
}



async function streamInvoicePdf(res, { warehouseId, customerId, id }) {
  const where = { id, isDeleted: false };
  if (warehouseId) where.warehouseId = warehouseId;
  if (customerId) where.customerId = customerId;

  const inv = await prisma.invoice.findFirst({
    where,
    include: {
      items: true,
      additionalCharges: true,
      payments: true,
      dispatchRequest: {
        include: {
          items: {
            include: { inventory: true }
          }
        }
      },
      customer: { include: { profile: true } },
      warehouse: { include: { profile: true } },
    },
  });
  if (!inv) throw ApiError.notFound('Invoice not found');

  const [allInventories, sameDayDispatches] = await Promise.all([
    prisma.inventory.findMany({
      where: { warehouseId: inv.warehouseId, customerId: inv.customerId, isDeleted: false }
    }),
    prisma.dispatchRequest.findMany({
      where: {
        warehouseId: inv.warehouseId,
        customerId: inv.customerId,
        isDeleted: false,
      },
      include: {
        items: { include: { inventory: true } }
      },
      orderBy: { createdAt: 'asc' }
    })
  ]);

  const dr = inv.dispatchRequest;
  const shipmentNo = (dr && (dr.businessId || dr.dispatchId || dr.id)) || inv.customerInvoiceNumber || inv.invoiceNumber || '—';

  const filename = `${inv.invoiceNumber}.pdf`;
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `inline; filename="${filename}"`);

  // Standard A4: 595.28 x 841.89 points
  const doc = new PDFDocument({ size: 'A4', margin: 30 });
  drawPageWatermark(doc);
  doc.on("pageAdded", () => drawPageWatermark(doc));
  doc.pipe(res);

  const wh = inv.warehouse || {};
  const whp = wh.profile || {};
  const cust = inv.customer || {};
  const custp = cust.profile || {};

  const left = 30;
  const tableWidth = 535;
  const right = left + tableWidth;

  // ==================== 0. FULL PAGE BACKGROUND WATERMARK ====================
  const bgImagePaths = [
    path.join(__dirname, '../assets/watermark_bg.png'),
    '/var/www/b323d085-fc2c-4c15-9375-ecac17bae6d3/api/src/assets/watermark_bg.png',
    '/var/www/b323d085-fc2c-4c15-9375-ecac17bae6d3/app.stockanize.com/stockanize-bg.png'
  ];

  for (const bgPath of bgImagePaths) {
    if (fs.existsSync(bgPath)) {
      try {
        doc.save();
        doc.opacity(0.14);
        doc.image(bgPath, 20, 230, { width: 555, align: 'center' });
        doc.restore();
        break;
      } catch (e) {}
    }
  }

  doc.opacity(1.0);
  doc.fillOpacity(1.0);
  doc.strokeOpacity(1.0);

  // ==================== 1. TOP BRAND HEADER: STOCKANIZE ====================
  const topY = 22;
  const brandCenter = 297;
  const totalLogoWidth = 145;
  const boxX = Math.round((doc.page.width - totalLogoWidth) / 2);
  const boxY = topY;

  // 3D Isometric Blue Box Logo
  // --- TRUCK & 3D BOX LOGO ICON ---
  doc.save();

  // 1. Ground Shadow under truck
  doc.fillColor("#0f172a").opacity(0.15);
  doc.ellipse(boxX + 26, boxY + 36, 24, 3.5).fill();
  doc.restore();

  doc.save();
  // 2. Cargo Box Container (White with clean outline & subtle border)
  doc.roundedRect(boxX, boxY + 6, 32, 22, 2).fillColor("#ffffff").fill();
  doc.roundedRect(boxX, boxY + 6, 32, 22, 2).lineWidth(1).strokeColor("#cbd5e1").stroke();

  // 3. 3D Isometric "S" Box inside/on the truck container
  const bx = boxX + 6;
  const by = boxY + 8;
  
  // Box Top
  doc.polygon(
    [bx + 10, by],
    [bx + 20, by + 4],
    [bx + 10, by + 8],
    [bx, by + 4]
  ).fill("#38bdf8");

  // Box Left Face
  doc.polygon(
    [bx, by + 4],
    [bx + 10, by + 8],
    [bx + 10, by + 17],
    [bx, by + 13]
  ).fill("#1d4ed8");

  // Box Right Face
  doc.polygon(
    [bx + 10, by + 8],
    [bx + 20, by + 4],
    [bx + 20, by + 13],
    [bx + 10, by + 17]
  ).fill("#0f2d7a");

  // "S" Monogram on front facet
  doc.fillColor("#ffffff").font("Helvetica-Bold").fontSize(7.5).text(
    "S",
    bx + 10,
    by + 8.5,
    { width: 10, align: "center" }
  );

  // 4. Truck Front Cab (Blue)
  const cabX = boxX + 32;
  const cabY = boxY + 12;
  doc.polygon(
    [cabX, cabY],
    [cabX + 11, cabY],
    [cabX + 16, cabY + 7],
    [cabX + 16, cabY + 16],
    [cabX, cabY + 16]
  ).fill("#1e40af");

  // Windshield (Sky Blue)
  doc.polygon(
    [cabX + 3, cabY + 2],
    [cabX + 10, cabY + 2],
    [cabX + 13.5, cabY + 7],
    [cabX + 3, cabY + 7]
  ).fill("#93c5fd");

  // Headlight (Yellow-Amber)
  doc.rect(cabX + 14, cabY + 11, 2, 3).fill("#fbbf24");

  // 5. Wheels
  // Rear wheel
  doc.circle(boxX + 9, boxY + 29, 4.5).fill("#0f172a");
  doc.circle(boxX + 9, boxY + 29, 2).fill("#cbd5e1");

  // Front wheel
  doc.circle(cabX + 10, boxY + 29, 4.5).fill("#0f172a");
  doc.circle(cabX + 10, boxY + 29, 2).fill("#cbd5e1");

  doc.restore();

  // Offset the text so it aligns neatly next to the extended truck
  doc.fillColor("#002661").font('Helvetica-Bold').fontSize(20).text(
    'Stockanize',
    boxX + 54,
    boxY + 2
  );
  doc.fillColor('#0052cc').font('Helvetica-Bold').fontSize(8.5).text(
    'Manage. Track. Deliver.',
    boxX + 55,
    boxY + 24
  );

  // ==================== 2. WAREHOUSE HEADER & LOGO ====================
  const startContentY = 68;
  const badgeW = 75;
  const badgeH = 68;

  doc.rect(left, startContentY, badgeW, badgeH).lineWidth(1).strokeColor('#000000').fillAndStroke('#0f172a', '#000000');
  doc.rect(left + 4, startContentY + 4, badgeW - 8, badgeH - 8).lineWidth(1).strokeColor('#f59e0b').stroke();

  const whInitial = (wh.name || 'W').trim().charAt(0).toUpperCase();
  doc.fillColor('#ffffff').font('Helvetica-Bold').fontSize(30).text(
    whInitial,
    left,
    startContentY + 12,
    { width: badgeW, align: 'center' }
  );
  doc.fillColor('#f59e0b').font('Helvetica-Bold').fontSize(6.5).text(
    'WAREHOUSE',
    left,
    startContentY + 48,
    { width: badgeW, align: 'center' }
  );

  const infoX = left + badgeW;
  const infoW = tableWidth - badgeW;

  doc.rect(infoX, startContentY, infoW, 20).lineWidth(1).strokeColor('#000000').fillAndStroke('#fef08a', '#000000');
  doc.fillColor('#000000').font('Helvetica-Bold').fontSize(11).text(
    wh.name || 'Warehouse & Logistics Operations',
    infoX + 8,
    startContentY + 5
  );

  doc.rect(infoX, startContentY + 20, infoW, badgeH - 20).lineWidth(1).strokeColor('#000000').stroke();
  doc.font('Helvetica').fontSize(7.5).fillColor('#000000');
  let hY = startContentY + 24;
  doc.text('Warehousing, Storage & Freight Dispatch Facility', infoX + 8, hY);
  hY += 9.5;
  if (wh.address) {
    doc.text(wh.address, infoX + 8, hY, { width: infoW - 16 });
    hY += 9.5;
  }
  const contactText = [wh.email ? `Email: ${wh.email}` : '', wh.mobile ? `Mobile: ${wh.mobile}` : ''].filter(Boolean).join(' | ');
  if (contactText) {
    doc.text(contactText, infoX + 8, hY);
    hY += 9.5;
  }
  doc.font('Helvetica-Bold').fontSize(8).fillColor('#000000').text(
    `GSTIN: ${whp.gstNumber || '—'}   PAN: ${whp.panNumber || '—'}`,
    infoX + 8,
    hY
  );

  // ==================== 3. STRUCTURED BILL TO CONTAINER ====================
  const billToY = startContentY + badgeH + 6;
  const billToH = 62;
  doc.rect(left, billToY, tableWidth, billToH).lineWidth(1).strokeColor('#000000').stroke();

  doc.fillColor('#000000').font('Helvetica-Bold').fontSize(7.5).text('Bill To:', left + 8, billToY + 5);
  doc.font('Helvetica-Bold').fontSize(9.5).text(cust.businessName || '—', left + 8, billToY + 15);

  if (cust.contactPerson) {
    doc.font('Helvetica').fontSize(8).fillColor('#374151').text(`(Attn: ${cust.contactPerson})`, left + 200, billToY + 16);
  }

  doc.font('Helvetica').fontSize(7.5).fillColor('#000000');
  const fullAddr = [
    cust.address || '',
    custp.city || cust.city || '',
    custp.state || cust.state || '',
    (custp.pincode || cust.pincode) ? `PIN: ${custp.pincode || cust.pincode}` : ''
  ].filter(Boolean).join(', ');

  doc.text(fullAddr, left + 8, billToY + 28, { width: tableWidth - 16, lineGap: 1 });

  const compRow = [
    custp.gstNumber ? `GSTIN: ${custp.gstNumber}` : (cust.gstNumber ? `GSTIN: ${cust.gstNumber}` : 'GSTIN: —'),
    custp.panNumber ? `PAN: ${custp.panNumber}` : '',
    cust.businessPhone ? `Phone: ${cust.businessPhone}` : ''
  ].filter(Boolean).join('   |   ');

  doc.font('Helvetica-Bold').fontSize(7.5).fillColor('#000000').text(compRow, left + 8, billToY + 49);

  // ==================== 4. 5-COLUMN METADATA BAR (SHIPMENT NO REMOVED) ====================
  let curY = billToY + billToH + 4;
  const colMetaW = tableWidth / 5;
  const metaCols = [
    { title: 'Invoice No', val: inv.invoiceNumber },
    { title: 'To Messers', val: cust.businessName || '—' },
    { title: 'Location / Hub', val: wh.name ? wh.name.substring(0, 20) : 'Mumbai Jha Warehouse' },
    { title: 'A/C (Status)', val: inv.status },
    { title: 'Bill Date', val: fmtDate(inv.issueDate || inv.createdAt || inv.invoiceDate) }
  ];

  doc.rect(left, curY, tableWidth, 14).lineWidth(1).strokeColor('#000000').fillAndStroke('#38bdf8', '#000000');
  doc.fillColor('#000000').font('Helvetica-Bold').fontSize(7);
  metaCols.forEach((col, i) => {
    doc.text(col.title, left + i * colMetaW, curY + 3.5, { width: colMetaW, align: 'center' });
    if (i > 0) doc.moveTo(left + i * colMetaW, curY).lineTo(left + i * colMetaW, curY + 14).stroke('#000000');
  });

  curY += 14;
  doc.rect(left, curY, tableWidth, 16).lineWidth(1).strokeColor('#000000').stroke();
  doc.fillColor('#000000').font('Helvetica').fontSize(7.5);
  metaCols.forEach((col, i) => {
    doc.text(String(col.val || '—'), left + i * colMetaW + 2, curY + 4, { width: colMetaW - 4, align: 'center' });
    if (i > 0) doc.moveTo(left + i * colMetaW, curY).lineTo(left + i * colMetaW, curY + 16).stroke('#000000');
  });

  // ==================== 5. MAIN BATCH TABLE (9 COLUMNS) ====================
  // ==================== 5. MAIN BATCH TABLE (10 COLUMNS = 535px) ====================
  curY += 18;
  const colDefs = [
    { label: 'Product Name', w: 92, align: 'left' },
    { label: 'Stock ID', w: 54, align: 'center' },
    { label: 'Dispatch ID', w: 54, align: 'center' },
    { label: 'Cartons', w: 38, align: 'center' },
    { label: 'Batch No', w: 48, align: 'center' },
    { label: 'In Date', w: 48, align: 'center' },
    { label: 'Out Date', w: 48, align: 'center' },
    { label: 'Weeks', w: 33, align: 'center' },
    { label: 'Rate  / Week', w: 45, align: 'right' },
    { label: 'Amount (INR)', w: 75, align: 'right' }
  ];

  doc.rect(left, curY, tableWidth, 16).lineWidth(1).strokeColor('#000000').fillAndStroke('#facc15', '#000000');
  doc.fillColor('#000000').font('Helvetica-Bold').fontSize(7);
  let colX = left;
  colDefs.forEach((col, i) => {
    doc.text(col.label, colX + 1, curY + 4.5, { width: col.w - 2, align: col.align });
    if (i > 0) doc.moveTo(colX, curY).lineTo(colX, curY + 16).stroke('#000000');
    colX += col.w;
  });

  curY += 16;
  let totalCartons = 0;
  let totalStorageSub = 0;

  for (const it of inv.items || []) {
    if (curY > 690) { doc.addPage(); curY = 35; }

    const qty = Number(it.quantity || 0);
    const sub = Number(it.subtotal || 0);
    const weeks = it.billableWeeks || Math.ceil((it.storageDays || 1) / 7) || 1;
    const itemRate = Number(it.rate ?? cust.perCartonPerDayRate ?? 0);

    totalCartons += qty;
    totalStorageSub += sub;

    let stockId = it.inventoryBusinessId || it.stockId || it.inventory?.businessId || it.stockBusinessId || '—';
    let dispId = it.dispatchBusinessId || it.dispatchId || it.dispatchRequest?.businessId || inv.dispatchRequest?.businessId || '—';

    const rowH = 16;
    doc.rect(left, curY, tableWidth, rowH).lineWidth(0.75).strokeColor('#000000').stroke();
    doc.fillColor('#000000').font('Helvetica').fontSize(6.8);

    let rX = left;

    // 1. Product Name
    doc.text(it.productName || '—', rX + 3, curY + 4, { width: colDefs[0].w - 6, align: 'left' });
    rX += colDefs[0].w;
    doc.moveTo(rX, curY).lineTo(rX, curY + rowH).stroke('#000000');

    // 2. Stock ID
    doc.font('Helvetica-Bold').fontSize(6.2).text(stockId, rX + 1, curY + 4.5, { width: colDefs[1].w - 2, align: 'center' });
    doc.font('Helvetica').fontSize(6.8);
    rX += colDefs[1].w;
    doc.moveTo(rX, curY).lineTo(rX, curY + rowH).stroke('#000000');

    // 3. Dispatch ID
    doc.font('Helvetica-Bold').fontSize(6.2).text(dispId, rX + 1, curY + 4.5, { width: colDefs[2].w - 2, align: 'center' });
    doc.font('Helvetica').fontSize(6.8);
    rX += colDefs[2].w;
    doc.moveTo(rX, curY).lineTo(rX, curY + rowH).stroke('#000000');

    // 4. Cartons
    doc.text(String(qty), rX + 1, curY + 4, { width: colDefs[3].w - 2, align: 'center' });
    rX += colDefs[3].w;
    doc.moveTo(rX, curY).lineTo(rX, curY + rowH).stroke('#000000');

    // 5. Batch No
    doc.fontSize(5.5).text(it.batchNumber || "—", rX + 1, curY + 5, { width: colDefs[4].w - 2, align: "center", lineBreak: false });
    doc.fontSize(6.8);
    rX += colDefs[4].w;
    doc.moveTo(rX, curY).lineTo(rX, curY + rowH).stroke('#000000');

    // 6. In Date
    doc.text(fmtDate(it.inDate), rX + 1, curY + 4, { width: colDefs[5].w - 2, align: 'center' });
    rX += colDefs[5].w;
    doc.moveTo(rX, curY).lineTo(rX, curY + rowH).stroke('#000000');

    // 7. Out Date
    doc.text(fmtDate(it.dispatchDate || inv.dispatchDate), rX + 1, curY + 4, { width: colDefs[6].w - 2, align: 'center' });
    rX += colDefs[6].w;
    doc.moveTo(rX, curY).lineTo(rX, curY + rowH).stroke('#000000');

    // 8. Weeks
    doc.text(String(weeks), rX + 1, curY + 4, { width: colDefs[7].w - 2, align: 'center' });
    rX += colDefs[7].w;
    doc.moveTo(rX, curY).lineTo(rX, curY + rowH).stroke('#000000');

    // 9. Rate/Day
    doc.text(moneyRaw(itemRate), rX + 1, curY + 4, { width: colDefs[8].w - 4, align: 'right' });
    rX += colDefs[8].w;
    doc.moveTo(rX, curY).lineTo(rX, curY + rowH).stroke('#000000');

    // 10. Amount
    doc.font('Helvetica-Bold').text(moneyRaw(sub), rX + 1, curY + 4, { width: colDefs[9].w - 4, align: 'right' });

    curY += rowH;
  }

  // Subtotal Total Row (colDefs[9].w is now Amount width)
  const wBeforeCartons = colDefs[0].w + colDefs[1].w + colDefs[2].w;
  const cartonsW = colDefs[3].w;
  const amountW = colDefs[9].w;

  doc.rect(left, curY, tableWidth, 16).lineWidth(1).strokeColor('#000000').fillAndStroke('#f1f5f9', '#000000');
  doc.fillColor('#000000').font('Helvetica-Bold').fontSize(8);

  doc.text('Total', left + 4, curY + 4, { width: wBeforeCartons - 8, align: 'left' });
  doc.moveTo(left + wBeforeCartons, curY).lineTo(left + wBeforeCartons, curY + 16).stroke('#000000');

  doc.text(String(totalCartons), left + wBeforeCartons, curY + 4, { width: cartonsW, align: 'center' });
  doc.moveTo(left + wBeforeCartons + cartonsW, curY).lineTo(left + wBeforeCartons + cartonsW, curY + 16).stroke('#000000');

  doc.moveTo(right - amountW, curY).lineTo(right - amountW, curY + 16).stroke('#000000');
  doc.text(moneyRaw(totalStorageSub), right - amountW + 1, curY + 4, { width: amountW - 4, align: 'right' });
  curY += 16;

  // ==================== 6. ADDITIONAL CHARGES ROWS (CONSOLIDATED) ====================
  const chargesMap = new Map();
  for (const c of (inv.additionalCharges || [])) {
    const cleanName = (c.name || "Additional Charge").replace(/charege/i, "Charge").trim();
    chargesMap.set(cleanName, (chargesMap.get(cleanName) || 0) + Number(c.amount || 0));
  }

  for (const [name, amt] of chargesMap.entries()) {
    if (curY > 690) { doc.addPage(); curY = 35; }
    doc.rect(left, curY, tableWidth, 15).lineWidth(0.75).strokeColor("#000000").stroke();
    doc.fillColor("#000000").font("Helvetica").fontSize(7.5);
    doc.text(name, left + 8, curY + 3.5, { width: 350 });
    doc.moveTo(right - amountW, curY).lineTo(right - amountW, curY + 15).stroke("#000000");
    doc.font("Helvetica-Bold").text(moneyRaw(amt), right - amountW + 1, curY + 3.5, { width: amountW - 4, align: "right" });
    curY += 15;
  }

  // ==================== 7. TAX & GRAND TOTAL SUMMARY ====================
  if (curY > 670) { doc.addPage(); curY = 35; }

  const taxable = Number(inv.subtotal || 0) + Number(inv.additionalChargesTotal || 0);
  const gstPct = Number(inv.gstPercent || 18);
  const halfPct = (gstPct / 2).toFixed(1);
  const halfGst = (Number(inv.gstAmount || 0) / 2).toFixed(2);

  // Pre-tax subtotal
  doc.rect(left, curY, tableWidth, 15).lineWidth(0.75).strokeColor('#000000').stroke();
  doc.fillColor('#000000').font('Helvetica-Bold').fontSize(8).text('Amount (Pre-tax Subtotal)', left + 8, curY + 3.5);
  doc.moveTo(right - amountW, curY).lineTo(right - amountW, curY + 15).stroke('#000000');
  doc.text(moneyRaw(taxable), right - amountW + 1, curY + 3.5, { width: amountW - 4, align: 'right' });
  curY += 15;

  // CGST
  doc.rect(left, curY, tableWidth, 15).lineWidth(0.75).strokeColor('#000000').stroke();
  doc.fillColor('#000000').font('Helvetica').fontSize(7.5).text(`Including TAX: CGST (${halfPct}%)`, left + 180, curY + 3.5, { width: 200, align: 'right' });
  doc.moveTo(right - amountW, curY).lineTo(right - amountW, curY + 15).stroke('#000000');
  doc.font('Helvetica-Bold').text(moneyRaw(halfGst), right - amountW + 1, curY + 3.5, { width: amountW - 4, align: 'right' });
  curY += 15;

  // SGST
  doc.rect(left, curY, tableWidth, 15).lineWidth(0.75).strokeColor('#000000').stroke();
  doc.fillColor('#000000').font('Helvetica').fontSize(7.5).text(`SGST (${halfPct}%)`, left + 180, curY + 3.5, { width: 200, align: 'right' });
  doc.moveTo(right - amountW, curY).lineTo(right - amountW, curY + 15).stroke('#000000');
  doc.font('Helvetica-Bold').text(moneyRaw(halfGst), right - amountW + 1, curY + 3.5, { width: amountW - 4, align: 'right' });
  curY += 15;

  // Grand Total Green Bar
  doc.rect(left, curY, tableWidth, 20).lineWidth(1).strokeColor('#000000').fillAndStroke('#6ee7b7', '#000000');
  doc.fillColor('#000000').font('Helvetica-Bold').fontSize(10).text('GRAND TOTAL', left + 8, curY + 5);
  doc.fontSize(10).text(`₹  ${moneyRaw(inv.grandTotal)}  Rs`, right - 200, curY + 5, { width: 195, align: 'right' });
  curY += 28;

  // ==================== 8. FOOTER: TERMS & SIGNATURE ====================
  if (curY > 740) { doc.addPage(); curY = 35; }

  doc.font('Helvetica').fontSize(7).fillColor('#64748b');
  doc.text('Terms & Conditions: Storage fee calculated on completed weekly billing cycles. Interest @ 18% p.a. charged on overdue invoices.', left, curY, { width: 320 });

  doc.font('Helvetica-Bold').fontSize(8).fillColor('#000000');
  doc.text(`For ${wh.name || 'Warehouse & Logistics Facility'}`, right - 220, curY, { width: 220, align: 'right' });
  doc.font('Helvetica').fontSize(7).fillColor('#64748b');
  doc.text('Authorized Signatory', right - 220, curY + 22, { width: 220, align: 'right' });

  doc.end();
}

module.exports = { streamInvoicePdf };
