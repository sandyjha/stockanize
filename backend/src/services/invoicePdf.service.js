const fs = require("fs");
const path = require("path");
const PDFDocument = require("pdfkit");
const prisma = require("../config/prisma");
const ApiError = require("../utils/ApiError");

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

function moneyRaw(v) {
  return Number(v || 0).toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

function fmtDate(d) {
  if (!d) return "—";
  const dt = new Date(d);
  const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const day = String(dt.getUTCDate()).padStart(2, "0");
  const mo = months[dt.getUTCMonth()];
  const yr = String(dt.getUTCFullYear()).slice(-2);
  return `${day}-${mo}-${yr}`;
}

function parseLogoSource(logoUrl) {
  if (!logoUrl || typeof logoUrl !== "string") return null;
  const trimmed = logoUrl.trim();
  if (!trimmed) return null;

  const dataUriMatch = trimmed.match(/^data:image\/[a-zA-Z0-9.+-]+;base64,(.+)$/);
  if (dataUriMatch) {
    try {
      const buf = Buffer.from(dataUriMatch[1], "base64");
      return buf.length > 0 ? buf : null;
    } catch {
      return null;
    }
  }

  if (fs.existsSync(trimmed)) {
    return trimmed;
  }

  return trimmed;
}

function resolveInvoiceWarehouseDetails(inv) {
  const wh = inv.warehouse || {};
  const whp = wh.profile || {};

  const fallbackAddress = [
    wh.address || whp.billingAddress || "",
    whp.city || "",
    whp.state || "",
    whp.pincode ? `PIN: ${whp.pincode}` : "",
  ]
    .filter(Boolean)
    .join(", ");

  return {
    name: inv.warehouseName ?? wh.name ?? whp.companyName ?? "Warehouse & Logistics Operations",
    companyName: inv.warehouseCompanyName ?? whp.companyName ?? "",
    logoUrl: inv.warehouseLogoUrl ?? wh.logoUrl ?? null,
    address: inv.warehouseAddress ?? fallbackAddress,
    gstNumber: inv.warehouseGstNumber ?? whp.gstNumber ?? "—",
    panNumber: inv.warehousePanNumber ?? whp.panNumber ?? "—",
    email: inv.warehouseEmail ?? wh.email ?? "",
    mobile: inv.warehouseMobile ?? wh.mobile ?? "",
  };
}

function renderWarehouseLogoBox(doc, { x, y, width, height, logoUrl, fallbackName }) {
  const logoSrc = parseLogoSource(logoUrl);

  if (logoSrc) {
    try {
      doc.save();
      doc.rect(x, y, width, height).lineWidth(1).strokeColor("#000000").fillAndStroke("#ffffff", "#000000");
      doc.image(logoSrc, x + 5, y + 5, {
        fit: [width - 10, height - 10],
        align: "center",
        valign: "center",
      });
      doc.restore();
      return;
    } catch (err) {
      console.error("Failed to render warehouse logo in PDF, using fallback:", err.message);
    }
  }

  doc.save();
  doc.rect(x, y, width, height).lineWidth(1).strokeColor("#000000").fillAndStroke("#0f172a", "#000000");
  doc.rect(x + 4, y + 4, width - 8, height - 8).lineWidth(1).strokeColor("#f59e0b").stroke();

  const whInitial = (fallbackName || "W").trim().charAt(0).toUpperCase();
  doc.fillColor("#ffffff").font("Helvetica-Bold").fontSize(30).text(whInitial, x, y + 12, {
    width,
    align: "center",
  });
  doc.fillColor("#f59e0b").font("Helvetica-Bold").fontSize(6.5).text("WAREHOUSE", x, y + 48, {
    width,
    align: "center",
  });
  doc.restore();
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
            include: { inventory: true },
          },
        },
      },
      customer: { include: { profile: true } },
      warehouse: { include: { profile: true } },
    },
  });
  if (!inv) throw ApiError.notFound("Invoice not found");

  const productNames = [...new Set((inv.items || []).map((it) => it.productName).filter(Boolean))];
  const dispatchBizIds = [...new Set((inv.items || []).map((it) => it.dispatchBusinessId).filter(Boolean))];

  const [productMasters, dispatchRecords] = await Promise.all([
    productNames.length > 0
      ? prisma.productMaster.findMany({
          where: {
            warehouseId: inv.warehouseId,
            isDeleted: false,
            name: { in: productNames },
          },
          select: { name: true, unit: true },
        })
      : Promise.resolve([]),
    dispatchBizIds.length > 0
      ? prisma.dispatchRequest.findMany({
          where: { businessId: { in: dispatchBizIds } },
          select: {
            businessId: true,
            dispatchInvoiceNumber: true,
            customerInvoiceNumber: true,
          },
        })
      : Promise.resolve([]),
  ]);

  const unitMap = new Map(
    productMasters.map((pm) => [(pm.name || "").trim().toLowerCase(), pm.unit])
  );

  const dispatchInvMap = new Map();
  for (const d of dispatchRecords) {
    const clientInv =
      d.dispatchInvoiceNumber ||
      (d.customerInvoiceNumber && !d.customerInvoiceNumber.startsWith("INV-")
        ? d.customerInvoiceNumber
        : null);
    if (d.businessId && clientInv) {
      dispatchInvMap.set(d.businessId, clientInv);
    }
  }

  const fallbackDispatchInvNum =
    inv.dispatchRequest?.dispatchInvoiceNumber ||
    (inv.dispatchRequest?.customerInvoiceNumber && !inv.dispatchRequest.customerInvoiceNumber.startsWith("INV-")
      ? inv.dispatchRequest.customerInvoiceNumber
      : null);

  const filename = `${inv.invoiceNumber}.pdf`;
  res.setHeader("Content-Type", "application/pdf");
  res.setHeader("Content-Disposition", `inline; filename="${filename}"`);

  const doc = new PDFDocument({ size: "A4", margin: 30 });
  drawPageWatermark(doc);
  doc.on("pageAdded", () => drawPageWatermark(doc));
  doc.pipe(res);

  const biz = resolveInvoiceWarehouseDetails(inv);
  const cust = inv.customer || {};
  const custp = cust.profile || {};

  const left = 30;
  const tableWidth = 535;
  const right = left + tableWidth;

  // ==================== 0. FULL PAGE BACKGROUND WATERMARK ====================
  const bgImagePaths = [
    path.join(__dirname, "../assets/watermark_bg.png"),
    "/var/www/b323d085-fc2c-4c15-9375-ecac17bae6d3/api/src/assets/watermark_bg.png",
    "/var/www/b323d085-fc2c-4c15-9375-ecac17bae6d3/app.stockanize.com/stockanize-bg.png",
  ];

  for (const bgPath of bgImagePaths) {
    if (fs.existsSync(bgPath)) {
      try {
        doc.save();
        doc.opacity(0.14);
        doc.image(bgPath, 20, 230, { width: 555, align: "center" });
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
  const totalLogoWidth = 145;
  const boxX = Math.round((doc.page.width - totalLogoWidth) / 2);
  const boxY = topY;

  doc.save();
  doc.fillColor("#0f172a").opacity(0.15);
  doc.ellipse(boxX + 26, boxY + 36, 24, 3.5).fill();
  doc.restore();

  doc.save();
  doc.roundedRect(boxX, boxY + 6, 32, 22, 2).fillColor("#ffffff").fill();
  doc.roundedRect(boxX, boxY + 6, 32, 22, 2).lineWidth(1).strokeColor("#cbd5e1").stroke();

  const bx = boxX + 6;
  const by = boxY + 8;

  doc.polygon([bx + 10, by], [bx + 20, by + 4], [bx + 10, by + 8], [bx, by + 4]).fill("#38bdf8");
  doc.polygon([bx, by + 4], [bx + 10, by + 8], [bx + 10, by + 17], [bx, by + 13]).fill("#1d4ed8");
  doc.polygon([bx + 10, by + 8], [bx + 20, by + 4], [bx + 20, by + 13], [bx + 10, by + 17]).fill("#0f2d7a");

  doc.fillColor("#ffffff").font("Helvetica-Bold").fontSize(7.5).text("S", bx + 10, by + 8.5, { width: 10, align: "center" });

  const cabX = boxX + 32;
  const cabY = boxY + 12;
  doc.polygon([cabX, cabY], [cabX + 11, cabY], [cabX + 16, cabY + 7], [cabX + 16, cabY + 16], [cabX, cabY + 16]).fill("#1e40af");
  doc.polygon([cabX + 3, cabY + 2], [cabX + 10, cabY + 2], [cabX + 13.5, cabY + 7], [cabX + 3, cabY + 7]).fill("#93c5fd");
  doc.rect(cabX + 14, cabY + 11, 2, 3).fill("#fbbf24");

  doc.circle(boxX + 9, boxY + 29, 4.5).fill("#0f172a");
  doc.circle(boxX + 9, boxY + 29, 2).fill("#cbd5e1");
  doc.circle(cabX + 10, boxY + 29, 4.5).fill("#0f172a");
  doc.circle(cabX + 10, boxY + 29, 2).fill("#cbd5e1");
  doc.restore();

  doc.fillColor("#002661").font("Helvetica-Bold").fontSize(20).text("Stockanize", boxX + 54, boxY + 2);
  doc.fillColor("#0052cc").font("Helvetica-Bold").fontSize(8.5).text("Manage. Track. Deliver.", boxX + 55, boxY + 24);

  // ==================== 2. WAREHOUSE HEADER & LOGO ====================
  const startContentY = 68;
  const badgeW = 75;
  const badgeH = 72;

  renderWarehouseLogoBox(doc, {
    x: left,
    y: startContentY,
    width: badgeW,
    height: badgeH,
    logoUrl: biz.logoUrl,
    fallbackName: biz.name,
  });

  const infoX = left + badgeW;
  const infoW = tableWidth - badgeW;

  doc.rect(infoX, startContentY, infoW, 20).lineWidth(1).strokeColor("#000000").fillAndStroke("#fef08a", "#000000");
  doc.fillColor("#000000").font("Helvetica-Bold").fontSize(10.5).text(
    biz.companyName && biz.name && biz.companyName !== biz.name
      ? `${biz.name} (${biz.companyName})`
      : biz.name,
    infoX + 8,
    startContentY + 5,
    { width: infoW - 16, lineBreak: false }
  );

  doc.rect(infoX, startContentY + 20, infoW, badgeH - 20).lineWidth(1).strokeColor("#000000").stroke();
  doc.font("Helvetica").fontSize(7.5).fillColor("#000000");
  let hY = startContentY + 23.5;

  if (biz.address) {
    doc.text(biz.address, infoX + 8, hY, { width: infoW - 16, lineBreak: false });
    hY += 9.5;
  } else {
    doc.text("Warehousing, Storage & Freight Dispatch Facility", infoX + 8, hY, { width: infoW - 16, lineBreak: false });
    hY += 9.5;
  }

  const contactText = [biz.email ? `Email: ${biz.email}` : "", biz.mobile ? `Mobile: ${biz.mobile}` : ""]
    .filter(Boolean)
    .join(" | ");
  if (contactText) {
    doc.text(contactText, infoX + 8, hY, { width: infoW - 16, lineBreak: false });
    hY += 9.5;
  }

  doc
    .font("Helvetica-Bold")
    .fontSize(8)
    .fillColor("#000000")
    .text(`GSTIN: ${biz.gstNumber}   PAN: ${biz.panNumber}`, infoX + 8, hY, {
      width: infoW - 16,
      lineBreak: false,
    });

  // ==================== 3. STRUCTURED BILL TO CONTAINER ====================
  const billToY = startContentY + badgeH + 6;
  const billToH = 62;
  doc.rect(left, billToY, tableWidth, billToH).lineWidth(1).strokeColor("#000000").stroke();

  doc.fillColor("#000000").font("Helvetica-Bold").fontSize(7.5).text("Bill To:", left + 8, billToY + 5);
  doc.font("Helvetica-Bold").fontSize(9.5).text(cust.businessName || "—", left + 8, billToY + 15);

  if (cust.contactPerson) {
    doc.font("Helvetica").fontSize(8).fillColor("#374151").text(`(Attn: ${cust.contactPerson})`, left + 200, billToY + 16);
  }

  doc.font("Helvetica").fontSize(7.5).fillColor("#000000");
  const fullAddr = [
    cust.address || "",
    custp.city || cust.city || "",
    custp.state || cust.state || "",
    custp.pincode || cust.pincode ? `PIN: ${custp.pincode || cust.pincode}` : "",
  ]
    .filter(Boolean)
    .join(", ");

  doc.text(fullAddr, left + 8, billToY + 28, { width: tableWidth - 16, lineGap: 1 });

  const compRow = [
    custp.gstNumber ? `GSTIN: ${custp.gstNumber}` : cust.gstNumber ? `GSTIN: ${cust.gstNumber}` : "GSTIN: —",
    custp.panNumber ? `PAN: ${custp.panNumber}` : "",
    cust.businessPhone ? `Phone: ${cust.businessPhone}` : "",
  ]
    .filter(Boolean)
    .join("   |   ");

  doc.font("Helvetica-Bold").fontSize(7.5).fillColor("#000000").text(compRow, left + 8, billToY + 49);

  // ==================== 4. 5-COLUMN METADATA BAR ====================
  let curY = billToY + billToH + 4;
  const colMetaW = tableWidth / 5;
  const metaCols = [
    { title: "Invoice No", val: inv.invoiceNumber },
    { title: "To Messers", val: cust.businessName || "—" },
    { title: "Location / Hub", val: biz.name ? biz.name.substring(0, 20) : "Mumbai Jha Warehouse" },
    { title: "A/C (Status)", val: inv.status },
    { title: "Bill Date", val: fmtDate(inv.issueDate || inv.createdAt || inv.invoiceDate) },
  ];

  doc.rect(left, curY, tableWidth, 14).lineWidth(1).strokeColor("#000000").fillAndStroke("#38bdf8", "#000000");
  doc.fillColor("#000000").font("Helvetica-Bold").fontSize(7);
  metaCols.forEach((col, i) => {
    doc.text(col.title, left + i * colMetaW, curY + 3.5, { width: colMetaW, align: "center" });
    if (i > 0) doc.moveTo(left + i * colMetaW, curY).lineTo(left + i * colMetaW, curY + 14).stroke("#000000");
  });

  curY += 14;
  doc.rect(left, curY, tableWidth, 16).lineWidth(1).strokeColor("#000000").stroke();
  doc.fillColor("#000000").font("Helvetica").fontSize(7.5);
  metaCols.forEach((col, i) => {
    doc.text(String(col.val || "—"), left + i * colMetaW + 2, curY + 4, { width: colMetaW - 4, align: "center" });
    if (i > 0) doc.moveTo(left + i * colMetaW, curY).lineTo(left + i * colMetaW, curY + 16).stroke("#000000");
  });

  // ==================== 5. MAIN BATCH TABLE (10 COLUMNS = 535px) ====================
  curY += 18;
  const colDefs = [
    { label: "Product Name", w: 80, align: "left" },
    { label: "Stock ID", w: 50, align: "center" },
    { label: "Dispatch / Inv #", w: 66, align: "center" },
    { label: "Qty / Unit", w: 45, align: "center" },
    { label: "Batch No", w: 45, align: "center" },
    { label: "In Date", w: 47, align: "center" },
    { label: "Out Date", w: 47, align: "center" },
    { label: "Weeks", w: 33, align: "center" },
    { label: "Rate / Week", w: 47, align: "right" },
    { label: "Amount (INR)", w: 75, align: "right" },
  ];

  doc.rect(left, curY, tableWidth, 16).lineWidth(1).strokeColor("#000000").fillAndStroke("#facc15", "#000000");
  doc.fillColor("#000000").font("Helvetica-Bold").fontSize(6.8);
  let colX = left;
  colDefs.forEach((col, i) => {
    doc.text(col.label, colX + 1, curY + 4.5, { width: col.w - 2, align: col.align });
    if (i > 0) doc.moveTo(colX, curY).lineTo(colX, curY + 16).stroke("#000000");
    colX += col.w;
  });

  curY += 16;
  let totalQty = 0;
  let totalStorageSub = 0;
  const distinctUnits = new Set();

  for (const it of inv.items || []) {
    if (curY > 685) {
      doc.addPage();
      curY = 35;
    }

    const qty = Number(it.quantity || 0);
    const sub = Number(it.subtotal || 0);
    const weeks = it.billableWeeks || Math.ceil((it.storageDays || 1) / 7) || 1;
    const itemRate = Number(it.rate ?? cust.perCartonPerDayRate ?? 0);
    const itemUnit = it.unit || unitMap.get((it.productName || "").trim().toLowerCase()) || "CTN";

    totalQty += qty;
    totalStorageSub += sub;
    distinctUnits.add(itemUnit);

    const stockId = it.inventoryBusinessId || it.stockId || it.inventory?.businessId || it.stockBusinessId || "—";
    const dispId = it.dispatchBusinessId || it.dispatchId || it.dispatchRequest?.businessId || inv.dispatchRequest?.businessId || "—";
    const dispInvNo =
      it.dispatchInvoiceNumber ||
      (dispId !== "—" ? dispatchInvMap.get(dispId) : null) ||
      fallbackDispatchInvNum ||
      null;

    const rowH = dispInvNo ? 22 : 16;
    doc.rect(left, curY, tableWidth, rowH).lineWidth(0.75).strokeColor("#000000").stroke();
    doc.fillColor("#000000").font("Helvetica").fontSize(6.8);

    const textY = dispInvNo ? curY + 7 : curY + 4;
    let rX = left;

    // 1. Product Name
    doc.text(it.productName || "—", rX + 3, textY, { width: colDefs[0].w - 6, align: "left" });
    rX += colDefs[0].w;
    doc.moveTo(rX, curY).lineTo(rX, curY + rowH).stroke("#000000");

    // 2. Stock ID
    doc.font("Helvetica-Bold").fontSize(6.1).text(stockId, rX + 1, textY + 0.5, { width: colDefs[1].w - 2, align: "center" });
    doc.font("Helvetica").fontSize(6.8);
    rX += colDefs[1].w;
    doc.moveTo(rX, curY).lineTo(rX, curY + rowH).stroke("#000000");

    // 3. Dispatch ID + Dispatch Invoice Number
    if (dispInvNo) {
      doc.font("Helvetica-Bold").fontSize(6.1).fillColor("#000000").text(dispId, rX + 1, curY + 3, {
        width: colDefs[2].w - 2,
        align: "center",
        lineBreak: false,
      });
      doc.font("Helvetica-Bold").fontSize(5.6).fillColor("#3730a3").text(`Inv: ${dispInvNo}`, rX + 1, curY + 11.5, {
        width: colDefs[2].w - 2,
        align: "center",
        lineBreak: false,
      });
      doc.fillColor("#000000");
    } else {
      doc.font("Helvetica-Bold").fontSize(6.1).text(dispId, rX + 1, curY + 4.5, {
        width: colDefs[2].w - 2,
        align: "center",
      });
    }
    doc.font("Helvetica").fontSize(6.8);
    rX += colDefs[2].w;
    doc.moveTo(rX, curY).lineTo(rX, curY + rowH).stroke("#000000");

    // 4. Qty + Panel Unit
    doc.font("Helvetica-Bold").fontSize(6.4).text(`${qty} ${itemUnit}`, rX + 1, textY + 0.5, { width: colDefs[3].w - 2, align: "center" });
    doc.font("Helvetica").fontSize(6.8);
    rX += colDefs[3].w;
    doc.moveTo(rX, curY).lineTo(rX, curY + rowH).stroke("#000000");

    // 5. Batch No
    doc.fontSize(5.5).text(it.batchNumber || "—", rX + 1, textY + 1, { width: colDefs[4].w - 2, align: "center", lineBreak: false });
    doc.fontSize(6.8);
    rX += colDefs[4].w;
    doc.moveTo(rX, curY).lineTo(rX, curY + rowH).stroke("#000000");

    // 6. In Date
    doc.text(fmtDate(it.inDate), rX + 1, textY, { width: colDefs[5].w - 2, align: "center" });
    rX += colDefs[5].w;
    doc.moveTo(rX, curY).lineTo(rX, curY + rowH).stroke("#000000");

    // 7. Out Date
    doc.text(fmtDate(it.dispatchDate || inv.dispatchDate), rX + 1, textY, { width: colDefs[6].w - 2, align: "center" });
    rX += colDefs[6].w;
    doc.moveTo(rX, curY).lineTo(rX, curY + rowH).stroke("#000000");

    // 8. Weeks
    doc.text(String(weeks), rX + 1, textY, { width: colDefs[7].w - 2, align: "center" });
    rX += colDefs[7].w;
    doc.moveTo(rX, curY).lineTo(rX, curY + rowH).stroke("#000000");

    // 9. Rate / Week
    doc.text(moneyRaw(itemRate), rX + 1, textY, { width: colDefs[8].w - 4, align: "right" });
    rX += colDefs[8].w;
    doc.moveTo(rX, curY).lineTo(rX, curY + rowH).stroke("#000000");

    // 10. Amount
    doc.font("Helvetica-Bold").text(moneyRaw(sub), rX + 1, textY, { width: colDefs[9].w - 4, align: "right" });

    curY += rowH;
  }

  // Subtotal Total Row
  const wBeforeQty = colDefs[0].w + colDefs[1].w + colDefs[2].w;
  const qtyW = colDefs[3].w;
  const amountW = colDefs[9].w;
  const totalUnitSuffix = distinctUnits.size === 1 ? ` ${[...distinctUnits][0]}` : "";

  doc.rect(left, curY, tableWidth, 16).lineWidth(1).strokeColor("#000000").fillAndStroke("#f1f5f9", "#000000");
  doc.fillColor("#000000").font("Helvetica-Bold").fontSize(8);

  doc.text("Total", left + 4, curY + 4, { width: wBeforeQty - 8, align: "left" });
  doc.moveTo(left + wBeforeQty, curY).lineTo(left + wBeforeQty, curY + 16).stroke("#000000");

  doc.fontSize(7).text(`${totalQty}${totalUnitSuffix}`, left + wBeforeQty, curY + 4.5, { width: qtyW, align: "center" });
  doc.fontSize(8);
  doc.moveTo(left + wBeforeQty + qtyW, curY).lineTo(left + wBeforeQty + qtyW, curY + 16).stroke("#000000");

  doc.moveTo(right - amountW, curY).lineTo(right - amountW, curY + 16).stroke("#000000");
  doc.text(moneyRaw(totalStorageSub), right - amountW + 1, curY + 4, { width: amountW - 4, align: "right" });
  curY += 16;

  // ==================== 6. ADDITIONAL CHARGES ROWS ====================
  const chargesMap = new Map();
  for (const c of inv.additionalCharges || []) {
    const cleanName = (c.name || "Additional Charge").replace(/charege/i, "Charge").trim();
    chargesMap.set(cleanName, (chargesMap.get(cleanName) || 0) + Number(c.amount || 0));
  }

  for (const [name, amt] of chargesMap.entries()) {
    if (curY > 690) {
      doc.addPage();
      curY = 35;
    }
    doc.rect(left, curY, tableWidth, 15).lineWidth(0.75).strokeColor("#000000").stroke();
    doc.fillColor("#000000").font("Helvetica").fontSize(7.5);
    doc.text(name, left + 8, curY + 3.5, { width: 350 });
    doc.moveTo(right - amountW, curY).lineTo(right - amountW, curY + 15).stroke("#000000");
    doc.font("Helvetica-Bold").text(moneyRaw(amt), right - amountW + 1, curY + 3.5, { width: amountW - 4, align: "right" });
    curY += 15;
  }

  // ==================== 7. TAX & GRAND TOTAL SUMMARY ====================
  if (curY > 670) {
    doc.addPage();
    curY = 35;
  }

  const taxable = Number(inv.subtotal || 0) + Number(inv.additionalChargesTotal || 0);
  const gstPct = Number(inv.gstPercent || 18);
  const halfPct = (gstPct / 2).toFixed(1);
  const halfGst = (Number(inv.gstAmount || 0) / 2).toFixed(2);

  doc.rect(left, curY, tableWidth, 15).lineWidth(0.75).strokeColor("#000000").stroke();
  doc.fillColor("#000000").font("Helvetica-Bold").fontSize(8).text("Amount (Pre-tax Subtotal)", left + 8, curY + 3.5);
  doc.moveTo(right - amountW, curY).lineTo(right - amountW, curY + 15).stroke("#000000");
  doc.text(moneyRaw(taxable), right - amountW + 1, curY + 3.5, { width: amountW - 4, align: "right" });
  curY += 15;

  doc.rect(left, curY, tableWidth, 15).lineWidth(0.75).strokeColor("#000000").stroke();
  doc.fillColor("#000000").font("Helvetica").fontSize(7.5).text(`Including TAX: CGST (${halfPct}%)`, left + 180, curY + 3.5, { width: 200, align: "right" });
  doc.moveTo(right - amountW, curY).lineTo(right - amountW, curY + 15).stroke("#000000");
  doc.font("Helvetica-Bold").text(moneyRaw(halfGst), right - amountW + 1, curY + 3.5, { width: amountW - 4, align: "right" });
  curY += 15;

  doc.rect(left, curY, tableWidth, 15).lineWidth(0.75).strokeColor("#000000").stroke();
  doc.fillColor("#000000").font("Helvetica").fontSize(7.5).text(`SGST (${halfPct}%)`, left + 180, curY + 3.5, { width: 200, align: "right" });
  doc.moveTo(right - amountW, curY).lineTo(right - amountW, curY + 15).stroke("#000000");
  doc.font("Helvetica-Bold").text(moneyRaw(halfGst), right - amountW + 1, curY + 3.5, { width: amountW - 4, align: "right" });
  curY += 15;

  doc.rect(left, curY, tableWidth, 20).lineWidth(1).strokeColor("#000000").fillAndStroke("#6ee7b7", "#000000");
  doc.fillColor("#000000").font("Helvetica-Bold").fontSize(10).text("GRAND TOTAL", left + 8, curY + 5);
  doc.fontSize(10).text(`₹  ${moneyRaw(inv.grandTotal)}  Rs`, right - 200, curY + 5, { width: 195, align: "right" });
  curY += 24;

  const latestPay = Array.isArray(inv.payments) && inv.payments.length > 0
    ? [...inv.payments].sort((a, b) => new Date(b.paidAt || 0) - new Date(a.paidAt || 0))[0]
    : null;
  if (inv.status === "PAID" || latestPay) {
    const pDate = inv.paidAt || latestPay?.paidAt;
    const pMethod = latestPay?.method || inv.paymentMethod || "—";
    const pRef = inv.paymentReference || latestPay?.reference || "—";
    const pAmt = latestPay?.amount != null ? latestPay.amount : inv.grandTotal;
    doc.rect(left, curY, tableWidth, 18).lineWidth(0.75).strokeColor("#0f766e").fillAndStroke("#ecfdf5", "#0f766e");
    doc.fillColor("#065f46").font("Helvetica-Bold").fontSize(7.5).text(
      `PAID ON: ${fmtDate(pDate)}   |   MODE: ${pMethod}   |   REF: ${pRef}   |   AMOUNT PAID: ₹ ${moneyRaw(pAmt)}`,
      left + 8,
      curY + 5,
      { width: tableWidth - 16, align: "left" }
    );
    curY += 24;
  } else {
    curY += 4;
  }

  // ==================== 8. FOOTER: TERMS & SIGNATURE ====================
  if (curY > 740) {
    doc.addPage();
    curY = 35;
  }

  doc.font("Helvetica").fontSize(7).fillColor("#64748b");
  doc.text("Terms & Conditions: Storage fee calculated on completed weekly billing cycles. Interest @ 18% p.a. charged on overdue invoices.", left, curY, { width: 320 });

  doc.font("Helvetica-Bold").fontSize(8).fillColor("#000000");
  doc.text(`For ${biz.name}`, right - 220, curY, { width: 220, align: "right" });
  doc.font("Helvetica").fontSize(7).fillColor("#64748b");
  doc.text("Authorized Signatory", right - 220, curY + 22, { width: 220, align: "right" });

  doc.end();
}

module.exports = { streamInvoicePdf };