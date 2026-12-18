const fs = require("fs");
const path = require("path");
const PDFDocument = require("pdfkit");
const prisma = require("../config/prisma");
const ApiError = require("../utils/ApiError");

const WATERMARK_PATH = path.join(__dirname, "../assets/main_image.png");
const FONT_REGULAR_PATH = path.join(__dirname, "../assets/fonts/NotoSans-Regular.ttf");
const FONT_BOLD_PATH = path.join(__dirname, "../assets/fonts/NotoSans-Bold.ttf");

// Refined Stockanize color palette (royal navy + vibrant blue + warm gold + emerald)
const PALETTE = {
  navy: "#08205c",
  royal: "#2563eb",
  royalDark: "#143ba3",
  skyTint: "#dbeafe",
  skySoft: "#eff6ff",
  skyBorder: "#93c5fd",
  goldTint: "#fef3c7",
  goldHeader: "#fde68a",
  goldBorder: "#d97706",
  slateDark: "#0f172a",
  slate: "#334155",
  slateMuted: "#64748b",
  slateLine: "#cbd5e1",
  slateBg: "#f8fafc",
  slateRow: "#f1f5f9",
  emeraldBg: "#d1fae5",
  emeraldSoft: "#ecfdf5",
  emeraldBorder: "#059669",
  emeraldText: "#065f46",
  amberText: "#b45309",
};

function drawPageWatermark(doc) {
  const candidates = [
    WATERMARK_PATH,
    path.join(__dirname, "../assets/watermark_bg.png"),
    "/var/www/b323d085-fc2c-4c15-9375-ecac17bae6d3/api/src/assets/watermark_bg.png",
    "/var/www/b323d085-fc2c-4c15-9375-ecac17bae6d3/app.stockanize.com/stockanize-bg.png",
  ];
  const bgPath = candidates.find((p) => fs.existsSync(p));
  if (!bgPath) return;

  try {
    doc.save();
    doc.opacity(0.08);
    const pageWidth = doc.page.width;
    const pageHeight = doc.page.height;
    const imgWidth = pageWidth - 60;
    const imgHeight = imgWidth * (2 / 3);
    const x = (pageWidth - imgWidth) / 2;
    const y = (pageHeight - imgHeight) / 2 + 30;
    doc.image(bgPath, x, y, { width: imgWidth });
    doc.restore();
  } catch (err) {
    console.error("Failed to render watermark:", err.message);
  }
}

/**
 * Draw a convex polygon with smooth rounded corners in PDFKit.
 */
function fillRoundedPolygon(doc, points, radius, fillColor) {
  const n = points.length;
  if (n < 3) return;
  doc.save();
  for (let i = 0; i < n; i += 1) {
    const prev = points[(i - 1 + n) % n];
    const curr = points[i];
    const next = points[(i + 1) % n];

    const v1x = prev[0] - curr[0];
    const v1y = prev[1] - curr[1];
    const len1 = Math.hypot(v1x, v1y) || 1;
    const v2x = next[0] - curr[0];
    const v2y = next[1] - curr[1];
    const len2 = Math.hypot(v2x, v2y) || 1;

    const r = Math.min(radius, len1 * 0.35, len2 * 0.35);
    const pStart = [curr[0] + (v1x / len1) * r, curr[1] + (v1y / len1) * r];
    const pEnd = [curr[0] + (v2x / len2) * r, curr[1] + (v2y / len2) * r];

    if (i === 0) doc.moveTo(pStart[0], pStart[1]);
    else doc.lineTo(pStart[0], pStart[1]);
    doc.quadraticCurveTo(curr[0], curr[1], pEnd[0], pEnd[1]);
  }
  doc.closePath();
  doc.fillColor(fillColor).fill();
  doc.restore();
}

/**
 * Render the custom 3D Stockanize isometric parcel box icon with "S" on the right face.
 */
function drawStockanizeCubeLogo(doc, x, y, size, boldFont) {
  const top = [x + size * 0.5, y + size * 0.06];
  const vecR = [size * 0.41, size * 0.225];
  const vecL = [-size * 0.41, size * 0.225];
  const vecD = [0, size * 0.44];
  const cornerR = Math.max(1.8, size * 0.045);

  const ptTop = (u, v) => [
    top[0] + u * vecR[0] + v * vecL[0],
    top[1] + u * vecR[1] + v * vecL[1],
  ];
  const leftOrigin = ptTop(0, 1);
  const ptLeft = (u, w) => [
    leftOrigin[0] + u * vecR[0] + w * vecD[0],
    leftOrigin[1] + u * vecR[1] + w * vecD[1],
  ];
  const centerOrigin = ptTop(1, 1);
  const ptRight = (v, w) => [
    centerOrigin[0] - v * vecL[0] + w * vecD[0],
    centerOrigin[1] - v * vecL[1] + w * vecD[1],
  ];

  // Top-left and top-right bright royal blue flaps separated by crisp white diagonal seam
  fillRoundedPolygon(
    doc,
    [ptTop(0.02, 0.04), ptTop(0.425, 0.04), ptTop(0.425, 0.93), ptTop(0.02, 0.93)],
    cornerR,
    PALETTE.royal
  );
  fillRoundedPolygon(
    doc,
    [ptTop(0.575, 0.04), ptTop(0.98, 0.04), ptTop(0.98, 0.93), ptTop(0.575, 0.93)],
    cornerR,
    PALETTE.royal
  );

  // Left face (medium-dark royal blue) with vertical white tape notch aligned to the top seam
  fillRoundedPolygon(
    doc,
    [ptLeft(0.02, 0.05), ptLeft(0.945, 0.05), ptLeft(0.945, 0.97), ptLeft(0.02, 0.97)],
    cornerR,
    PALETTE.royalDark
  );
  fillRoundedPolygon(
    doc,
    [ptLeft(0.435, 0.03), ptLeft(0.565, 0.03), ptLeft(0.565, 0.34), ptLeft(0.435, 0.34)],
    cornerR * 0.45,
    "#ffffff"
  );

  // Right face (deep navy) + isometric white "S"
  fillRoundedPolygon(
    doc,
    [ptRight(0.055, 0.05), ptRight(0.98, 0.05), ptRight(0.98, 0.97), ptRight(0.055, 0.97)],
    cornerR,
    PALETTE.navy
  );

  // Project bold "S" centered along the right isometric plane
  doc.save();
  const sAnchor = ptRight(0.5, 0.54);
  doc.translate(sAnchor[0], sAnchor[1]);
  doc.transform(1, -vecL[1] / Math.abs(vecL[0]), -0.12, 1, 0, 0);
  doc
    .fillColor("#ffffff")
    .font(boldFont)
    .fontSize(size * 0.36)
    .text("S", -size * 0.22, -size * 0.25, { width: size * 0.44, align: "center", lineBreak: false });
  doc.restore();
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

function renderWarehouseLogoBox(doc, { x, y, width, height, logoUrl, fallbackName, fontBold }) {
  const logoSrc = parseLogoSource(logoUrl);

  if (logoSrc) {
    try {
      doc.save();
      doc.rect(x, y, width, height).fill("#ffffff");
      doc.image(logoSrc, x + 6, y + 6, {
        fit: [width - 12, height - 12],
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
  doc.rect(x, y, width, height).fill(PALETTE.navy);
  doc.rect(x + 4, y + 4, width - 8, height - 8).lineWidth(0.8).strokeColor("#f59e0b").stroke();

  const whInitial = (fallbackName || "W").trim().charAt(0).toUpperCase();
  doc.fillColor("#ffffff").font(fontBold).fontSize(26).text(whInitial, x, y + 14, {
    width,
    align: "center",
  });
  doc.fillColor("#fbbf24").font(fontBold).fontSize(6.2).text("WAREHOUSE", x, y + 48, {
    width,
    align: "center",
  });
  doc.restore();
}

function drawPageDecoration(doc) {
  const pw = doc.page.width;
  const ph = doc.page.height;
  // Top twin brand accent ribbon
  doc.rect(0, 0, pw * 0.65, 5).fill(PALETTE.navy);
  doc.rect(pw * 0.65, 0, pw * 0.35, 5).fill(PALETTE.royal);
  // Subtle framed page border
  doc.roundedRect(18, 12, pw - 36, ph - 24, 4).lineWidth(0.6).strokeColor(PALETTE.slateLine).stroke();
  // Bottom slim accent bar
  doc.rect(0, ph - 4, pw, 4).fill(PALETTE.navy);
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
  const hasRegFont = fs.existsSync(FONT_REGULAR_PATH);
  const hasBoldFont = fs.existsSync(FONT_BOLD_PATH);
  if (hasRegFont) doc.registerFont("BrandRegular", FONT_REGULAR_PATH);
  if (hasBoldFont) doc.registerFont("BrandBold", FONT_BOLD_PATH);
  const F_REG = hasRegFont ? "BrandRegular" : "Helvetica";
  const F_BOLD = hasBoldFont ? "BrandBold" : "Helvetica-Bold";

  drawPageDecoration(doc);
  drawPageWatermark(doc);
  doc.on("pageAdded", () => {
    drawPageDecoration(doc);
    drawPageWatermark(doc);
  });
  doc.pipe(res);

  const biz = resolveInvoiceWarehouseDetails(inv);
  const cust = inv.customer || {};
  const custp = cust.profile || {};

  const left = 30;
  const tableWidth = 535;
  const right = left + tableWidth;

  // ==================== 1. DECORATIVE TOP BRAND HEADER ====================
  const headerY = 20;
  const iconSize = 40;
  drawStockanizeCubeLogo(doc, left, headerY, iconSize, F_BOLD);

  const textStartX = left + iconSize + 10;
  // Two-tone decorative Stockanize wordmark + underline rule + tracked tagline
  doc.font(F_BOLD).fontSize(20);
  const stockW = doc.widthOfString("Stock");
  doc.fillColor(PALETTE.navy).text("Stock", textStartX, headerY + 1, { lineBreak: false });
  doc.fillColor(PALETTE.royal).text("anize", textStartX + stockW, headerY + 1, { lineBreak: false });

  doc.rect(textStartX, headerY + 25, 42, 1.8).fill(PALETTE.royal);
  doc.rect(textStartX + 45, headerY + 25, 16, 1.8).fill("#f59e0b");

  doc
    .fillColor(PALETTE.slateMuted)
    .font(F_BOLD)
    .fontSize(7.5)
    .text("MANAGE  •  TRACK  •  DELIVER", textStartX, headerY + 29, { lineBreak: false });

  // Right-aligned Tax Invoice badge + quick ref
  const badgeBoxW = 148;
  const badgeBoxX = right - badgeBoxW;
  doc
    .roundedRect(badgeBoxX, headerY + 2, badgeBoxW, 36, 4)
    .lineWidth(0.9)
    .fillAndStroke(PALETTE.skySoft, PALETTE.skyBorder);
  doc
    .fillColor(PALETTE.navy)
    .font(F_BOLD)
    .fontSize(9.5)
    .text("TAX INVOICE", badgeBoxX, headerY + 7, { width: badgeBoxW, align: "center", lineBreak: false });
  doc
    .fillColor(PALETTE.royalDark)
    .font(F_REG)
    .fontSize(7.5)
    .text(`${inv.invoiceNumber}  |  ${fmtDate(inv.issueDate || inv.createdAt || inv.invoiceDate)}`, badgeBoxX + 4, headerY + 22, {
      width: badgeBoxW - 8,
      align: "center",
      lineBreak: false,
    });

  // Divider line under brand header
  const divY = headerY + 46;
  doc.moveTo(left, divY).lineTo(right, divY).lineWidth(1).strokeColor(PALETTE.slateLine).stroke();
  doc.moveTo(left, divY).lineTo(left + 120, divY).lineWidth(1.5).strokeColor(PALETTE.royal).stroke();

  // ==================== 2. WAREHOUSE HEADER & LOGO ====================
  const startContentY = divY + 8;
  const badgeW = 76;
  const badgeH = 74;

  doc.save();
  doc.roundedRect(left, startContentY, tableWidth, badgeH, 4).clip();

  renderWarehouseLogoBox(doc, {
    x: left,
    y: startContentY,
    width: badgeW,
    height: badgeH,
    logoUrl: biz.logoUrl,
    fallbackName: biz.name,
    fontBold: F_BOLD,
  });

  const infoX = left + badgeW;
  const infoW = tableWidth - badgeW;
  doc.moveTo(infoX, startContentY).lineTo(infoX, startContentY + badgeH).lineWidth(0.9).strokeColor(PALETTE.slateLine).stroke();

  doc.rect(infoX, startContentY, infoW, 21).fill(PALETTE.goldTint);
  doc.moveTo(infoX, startContentY + 21).lineTo(right, startContentY + 21).lineWidth(0.8).strokeColor("#f59e0b").stroke();

  const whDisplayName =
    biz.companyName && biz.name && biz.companyName !== biz.name
      ? `${biz.name} (${biz.companyName})`
      : biz.name;
  doc.fillColor(PALETTE.slateDark).font(F_BOLD).fontSize(10).text(whDisplayName, infoX + 10, startContentY + 4, {
    width: infoW - 20,
    lineBreak: false,
    ellipsis: true,
  });

  doc.font(F_REG).fontSize(7.5).fillColor(PALETTE.slate);
  let hY = startContentY + 26;

  doc.text(biz.address || "Warehousing, Storage & Freight Dispatch Facility", infoX + 10, hY, {
    width: infoW - 20,
    lineBreak: false,
    ellipsis: true,
  });
  hY += 12.5;

  const contactText = [biz.email ? `Email: ${biz.email}` : "", biz.mobile ? `Mobile: ${biz.mobile}` : ""]
    .filter(Boolean)
    .join("   |   ");
  if (contactText) {
    doc.text(contactText, infoX + 10, hY, { width: infoW - 20, lineBreak: false, ellipsis: true });
    hY += 12.5;
  }

  doc
    .font(F_BOLD)
    .fontSize(7.8)
    .fillColor(PALETTE.navy)
    .text(`GSTIN: ${biz.gstNumber}     PAN: ${biz.panNumber}`, infoX + 10, hY, {
      width: infoW - 20,
      lineBreak: false,
      ellipsis: true,
    });
  doc.restore();
  doc.roundedRect(left, startContentY, tableWidth, badgeH, 4).lineWidth(0.9).strokeColor(PALETTE.slateLine).stroke();

  // ==================== 3. STRUCTURED BILL TO CONTAINER ====================
  const billToY = startContentY + badgeH + 8;
  const billToH = 68;
  doc.save();
  doc.roundedRect(left, billToY, tableWidth, billToH, 4).clip();
  // Left royal blue accent stripe
  doc.rect(left, billToY, 4, billToH).fill(PALETTE.royal);

  doc.fillColor(PALETTE.royal).font(F_BOLD).fontSize(7).text("BILL TO", left + 12, billToY + 6);
  doc.fillColor(PALETTE.slateDark).font(F_BOLD).fontSize(9.5).text(cust.businessName || "—", left + 12, billToY + 16, {
    width: 245,
    lineBreak: false,
    ellipsis: true,
  });

  if (cust.contactPerson) {
    doc.font(F_REG).fontSize(7.8).fillColor(PALETTE.slateMuted).text(`Attn: ${cust.contactPerson}`, left + 260, billToY + 17.5, {
      width: tableWidth - 270,
      align: "right",
      lineBreak: false,
      ellipsis: true,
    });
  }

  const fullAddr = [
    cust.address || "",
    custp.city || cust.city || "",
    custp.state || cust.state || "",
    custp.pincode || cust.pincode ? `PIN: ${custp.pincode || cust.pincode}` : "",
  ]
    .filter(Boolean)
    .join(", ");

  doc.font(F_REG).fontSize(7.3).fillColor(PALETTE.slate).text(fullAddr || "—", left + 12, billToY + 30, {
    width: tableWidth - 24,
    height: 18,
    lineGap: 1,
    ellipsis: true,
  });

  // Subtle compliance footer bar inside Bill To card
  doc.rect(left + 4, billToY + 50, tableWidth - 4, 18).fill(PALETTE.slateBg);
  doc.moveTo(left + 4, billToY + 50).lineTo(right, billToY + 50).lineWidth(0.6).strokeColor(PALETTE.slateLine).stroke();

  const compRow = [
    `GSTIN: ${custp.gstNumber || cust.gstNumber || "—"}`,
    custp.panNumber ? `PAN: ${custp.panNumber}` : "",
    cust.businessPhone ? `Phone: ${cust.businessPhone}` : "",
  ]
    .filter(Boolean)
    .join("   |   ");
  doc.font(F_BOLD).fontSize(7.3).fillColor(PALETTE.slateDark).text(compRow, left + 12, billToY + 54, {
    width: tableWidth - 24,
    lineBreak: false,
    ellipsis: true,
  });
  doc.restore();
  doc.roundedRect(left, billToY, tableWidth, billToH, 4).lineWidth(0.9).strokeColor(PALETTE.slateLine).stroke();

  // ==================== 4. 5-COLUMN METADATA BAR ====================
  let curY = billToY + billToH + 8;
  const colMetaW = tableWidth / 5;
  const invStatusUpper = String(inv.status || "UNPAID").toUpperCase();
  const metaCols = [
    { title: "Invoice No", val: inv.invoiceNumber },
    { title: "To Messers", val: cust.businessName || "—" },
    { title: "Location / Hub", val: biz.name || "Warehouse" },
    { title: "A/C (Status)", val: invStatusUpper, isStatus: true },
    { title: "Bill Date", val: fmtDate(inv.issueDate || inv.createdAt || inv.invoiceDate) },
  ];

  doc.rect(left, curY, tableWidth, 15).lineWidth(0.8).fillAndStroke(PALETTE.skyTint, PALETTE.slateLine);
  doc.fillColor(PALETTE.navy).font(F_BOLD).fontSize(7);
  metaCols.forEach((col, i) => {
    doc.text(col.title, left + i * colMetaW, curY + 3.5, { width: colMetaW, align: "center" });
    if (i > 0) doc.moveTo(left + i * colMetaW, curY).lineTo(left + i * colMetaW, curY + 15).strokeColor(PALETTE.skyBorder).stroke();
  });

  curY += 15;
  doc.rect(left, curY, tableWidth, 17).lineWidth(0.8).strokeColor(PALETTE.slateLine).stroke();
  metaCols.forEach((col, i) => {
    const valColor = col.isStatus
      ? invStatusUpper === "PAID"
        ? PALETTE.emeraldText
        : PALETTE.amberText
      : PALETTE.slateDark;
    doc
      .fillColor(valColor)
      .font(col.isStatus || i === 0 ? F_BOLD : F_REG)
      .fontSize(7.3)
      .text(String(col.val || "—"), left + i * colMetaW + 3, curY + 4, {
        width: colMetaW - 6,
        align: "center",
        lineBreak: false,
        ellipsis: true,
      });
    if (i > 0) doc.moveTo(left + i * colMetaW, curY).lineTo(left + i * colMetaW, curY + 17).strokeColor(PALETTE.slateLine).stroke();
  });

  // ==================== 5. MAIN BATCH TABLE (10 COLUMNS = 535px) ====================
  curY += 23;
  const colDefs = [
    { label: "Product Name", w: 78, align: "left" },
    { label: "Stock ID", w: 51, align: "center" },
    { label: "Dispatch / Inv #", w: 68, align: "center" },
    { label: "Qty / Unit", w: 46, align: "center" },
    { label: "Batch No", w: 47, align: "center" },
    { label: "In Date", w: 46, align: "center" },
    { label: "Out Date", w: 46, align: "center" },
    { label: "Weeks", w: 32, align: "center" },
    { label: "Rate / Week", w: 48, align: "right" },
    { label: "Amount (₹)", w: 73, align: "right" },
  ];

  const drawBatchHeader = (yPos) => {
    doc.rect(left, yPos, tableWidth, 18).lineWidth(0.9).fillAndStroke(PALETTE.goldHeader, PALETTE.goldBorder);
    doc.fillColor(PALETTE.slateDark).font(F_BOLD).fontSize(6.7);
    let cx = left;
    colDefs.forEach((col, i) => {
      doc.text(col.label, cx + 2, yPos + 5, { width: col.w - 4, align: col.align, lineBreak: false });
      if (i > 0) doc.moveTo(cx, yPos).lineTo(cx, yPos + 18).lineWidth(0.6).strokeColor("#eab308").stroke();
      cx += col.w;
    });
  };

  drawBatchHeader(curY);
  curY += 18;

  let totalQty = 0;
  let totalStorageSub = 0;
  const distinctUnits = new Set();
  const invItems = inv.items || [];

  for (let idx = 0; idx < invItems.length; idx += 1) {
    const it = invItems[idx];
    if (curY > 685) {
      doc.addPage();
      curY = 35;
      drawBatchHeader(curY);
      curY += 18;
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

    const rowH = dispInvNo ? 23 : 18;
    if (idx % 2 === 1) {
      doc.save();
      doc.opacity(0.75);
      doc.rect(left, curY, tableWidth, rowH).fill(PALETTE.slateBg);
      doc.restore();
    }
    doc.rect(left, curY, tableWidth, rowH).lineWidth(0.6).strokeColor(PALETTE.slateLine).stroke();

    const textY = dispInvNo ? curY + 7 : curY + 4.5;
    let rX = left;

    // 1. Product Name
    doc.fillColor(PALETTE.slateDark).font(F_BOLD).fontSize(6.8).text(it.productName || "—", rX + 3, textY, {
      width: colDefs[0].w - 6,
      align: "left",
      lineBreak: false,
      ellipsis: true,
    });
    rX += colDefs[0].w;
    doc.moveTo(rX, curY).lineTo(rX, curY + rowH).strokeColor(PALETTE.slateLine).stroke();

    // 2. Stock ID
    doc.fillColor(PALETTE.royalDark).font(F_BOLD).fontSize(6.2).text(stockId, rX + 2, textY + 0.5, {
      width: colDefs[1].w - 4,
      align: "center",
      lineBreak: false,
    });
    rX += colDefs[1].w;
    doc.moveTo(rX, curY).lineTo(rX, curY + rowH).strokeColor(PALETTE.slateLine).stroke();

    // 3. Dispatch ID + Dispatch Invoice Number
    if (dispInvNo) {
      doc.font(F_BOLD).fontSize(6.1).fillColor(PALETTE.slateDark).text(dispId, rX + 2, curY + 3, {
        width: colDefs[2].w - 4,
        align: "center",
        lineBreak: false,
      });
      doc.font(F_BOLD).fontSize(5.6).fillColor("#3730a3").text(`Inv: ${dispInvNo}`, rX + 2, curY + 12, {
        width: colDefs[2].w - 4,
        align: "center",
        lineBreak: false,
      });
    } else {
      doc.font(F_BOLD).fontSize(6.1).fillColor(PALETTE.slateDark).text(dispId, rX + 2, textY + 0.5, {
        width: colDefs[2].w - 4,
        align: "center",
        lineBreak: false,
      });
    }
    rX += colDefs[2].w;
    doc.moveTo(rX, curY).lineTo(rX, curY + rowH).strokeColor(PALETTE.slateLine).stroke();

    // 4. Qty + Panel Unit
    doc.fillColor(PALETTE.slateDark).font(F_BOLD).fontSize(6.5).text(`${qty} ${itemUnit}`, rX + 2, textY + 0.5, {
      width: colDefs[3].w - 4,
      align: "center",
      lineBreak: false,
    });
    rX += colDefs[3].w;
    doc.moveTo(rX, curY).lineTo(rX, curY + rowH).strokeColor(PALETTE.slateLine).stroke();

    // 5. Batch No
    doc.fillColor(PALETTE.slate).font(F_REG).fontSize(6).text(it.batchNumber || "—", rX + 2, textY + 0.8, {
      width: colDefs[4].w - 4,
      align: "center",
      lineBreak: false,
      ellipsis: true,
    });
    rX += colDefs[4].w;
    doc.moveTo(rX, curY).lineTo(rX, curY + rowH).strokeColor(PALETTE.slateLine).stroke();

    // 6. In Date
    doc.fillColor(PALETTE.slate).font(F_REG).fontSize(6.5).text(fmtDate(it.inDate), rX + 2, textY, {
      width: colDefs[5].w - 4,
      align: "center",
      lineBreak: false,
    });
    rX += colDefs[5].w;
    doc.moveTo(rX, curY).lineTo(rX, curY + rowH).strokeColor(PALETTE.slateLine).stroke();

    // 7. Out Date
    doc.text(fmtDate(it.dispatchDate || inv.dispatchDate), rX + 2, textY, {
      width: colDefs[6].w - 4,
      align: "center",
      lineBreak: false,
    });
    rX += colDefs[6].w;
    doc.moveTo(rX, curY).lineTo(rX, curY + rowH).strokeColor(PALETTE.slateLine).stroke();

    // 8. Weeks
    doc.text(String(weeks), rX + 2, textY, { width: colDefs[7].w - 4, align: "center", lineBreak: false });
    rX += colDefs[7].w;
    doc.moveTo(rX, curY).lineTo(rX, curY + rowH).strokeColor(PALETTE.slateLine).stroke();

    // 9. Rate / Week
    doc.text(moneyRaw(itemRate), rX + 2, textY, { width: colDefs[8].w - 5, align: "right", lineBreak: false });
    rX += colDefs[8].w;
    doc.moveTo(rX, curY).lineTo(rX, curY + rowH).strokeColor(PALETTE.slateLine).stroke();

    // 10. Amount
    doc.fillColor(PALETTE.slateDark).font(F_BOLD).fontSize(6.8).text(moneyRaw(sub), rX + 2, textY, {
      width: colDefs[9].w - 5,
      align: "right",
      lineBreak: false,
    });

    curY += rowH;
  }

  // Subtotal Total Row
  const wBeforeQty = colDefs[0].w + colDefs[1].w + colDefs[2].w;
  const qtyW = colDefs[3].w;
  const amountW = colDefs[9].w;
  const totalUnitSuffix = distinctUnits.size === 1 ? ` ${[...distinctUnits][0]}` : "";

  doc.rect(left, curY, tableWidth, 17).lineWidth(0.8).fillAndStroke(PALETTE.slateRow, PALETTE.slateLine);
  doc.fillColor(PALETTE.navy).font(F_BOLD).fontSize(7.8);

  doc.text("Total", left + 5, curY + 4, { width: wBeforeQty - 10, align: "left" });
  doc.moveTo(left + wBeforeQty, curY).lineTo(left + wBeforeQty, curY + 17).strokeColor(PALETTE.slateLine).stroke();

  doc.fontSize(7).text(`${totalQty}${totalUnitSuffix}`, left + wBeforeQty, curY + 4.5, { width: qtyW, align: "center" });
  doc.fontSize(7.8);
  doc.moveTo(left + wBeforeQty + qtyW, curY).lineTo(left + wBeforeQty + qtyW, curY + 17).strokeColor(PALETTE.slateLine).stroke();

  doc.moveTo(right - amountW, curY).lineTo(right - amountW, curY + 17).strokeColor(PALETTE.slateLine).stroke();
  doc.text(moneyRaw(totalStorageSub), right - amountW + 2, curY + 4, { width: amountW - 5, align: "right" });
  curY += 17;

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
    doc.rect(left, curY, tableWidth, 16).lineWidth(0.6).strokeColor(PALETTE.slateLine).stroke();
    doc.fillColor(PALETTE.slate).font(F_REG).fontSize(7.5).text(name, left + 8, curY + 3.5, { width: 350 });
    doc.moveTo(right - amountW, curY).lineTo(right - amountW, curY + 16).strokeColor(PALETTE.slateLine).stroke();
    doc.fillColor(PALETTE.slateDark).font(F_BOLD).text(moneyRaw(amt), right - amountW + 2, curY + 3.5, {
      width: amountW - 5,
      align: "right",
    });
    curY += 16;
  }

  // ==================== 7. TAX & GRAND TOTAL SUMMARY ====================
  if (curY > 665) {
    doc.addPage();
    curY = 35;
  }

  const taxable = Number(inv.subtotal || 0) + Number(inv.additionalChargesTotal || 0);
  const gstPct = Number(inv.gstPercent || 18);
  const halfPct = (gstPct / 2).toFixed(1);
  const halfGst = (Number(inv.gstAmount || 0) / 2).toFixed(2);

  doc.rect(left, curY, tableWidth, 16).lineWidth(0.6).fillAndStroke(PALETTE.slateBg, PALETTE.slateLine);
  doc.fillColor(PALETTE.slateDark).font(F_BOLD).fontSize(7.8).text("Amount (Pre-tax Subtotal)", left + 8, curY + 3.5);
  doc.moveTo(right - amountW, curY).lineTo(right - amountW, curY + 16).strokeColor(PALETTE.slateLine).stroke();
  doc.text(moneyRaw(taxable), right - amountW + 2, curY + 3.5, { width: amountW - 5, align: "right" });
  curY += 16;

  doc.rect(left, curY, tableWidth, 15).lineWidth(0.6).strokeColor(PALETTE.slateLine).stroke();
  doc.fillColor(PALETTE.slate).font(F_REG).fontSize(7.4).text(`Including TAX: CGST (${halfPct}%)`, left + 180, curY + 3.2, {
    width: right - amountW - left - 188,
    align: "right",
  });
  doc.moveTo(right - amountW, curY).lineTo(right - amountW, curY + 15).strokeColor(PALETTE.slateLine).stroke();
  doc.fillColor(PALETTE.slateDark).font(F_BOLD).text(moneyRaw(halfGst), right - amountW + 2, curY + 3.2, {
    width: amountW - 5,
    align: "right",
  });
  curY += 15;

  doc.rect(left, curY, tableWidth, 15).lineWidth(0.6).strokeColor(PALETTE.slateLine).stroke();
  doc.fillColor(PALETTE.slate).font(F_REG).fontSize(7.4).text(`SGST (${halfPct}%)`, left + 180, curY + 3.2, {
    width: right - amountW - left - 188,
    align: "right",
  });
  doc.moveTo(right - amountW, curY).lineTo(right - amountW, curY + 15).strokeColor(PALETTE.slateLine).stroke();
  doc.fillColor(PALETTE.slateDark).font(F_BOLD).text(moneyRaw(halfGst), right - amountW + 2, curY + 3.2, {
    width: amountW - 5,
    align: "right",
  });
  curY += 15;

  // Grand Total Banner with crisp Rupee glyph (₹)
  doc.rect(left, curY, tableWidth, 22).lineWidth(1).fillAndStroke(PALETTE.emeraldBg, PALETTE.emeraldBorder);
  doc.fillColor(PALETTE.emeraldText).font(F_BOLD).fontSize(10).text("GRAND TOTAL", left + 10, curY + 5);
  doc.text(`₹ ${moneyRaw(inv.grandTotal)}`, right - 210, curY + 5, { width: 202, align: "right" });
  curY += 26;

  const latestPay = Array.isArray(inv.payments) && inv.payments.length > 0
    ? [...inv.payments].sort((a, b) => new Date(b.paidAt || 0) - new Date(a.paidAt || 0))[0]
    : null;
  if (inv.status === "PAID" || latestPay) {
    const pDate = inv.paidAt || latestPay?.paidAt;
    const pMethod = latestPay?.method || inv.paymentMethod || "—";
    const pRef = inv.paymentReference || latestPay?.reference || "—";
    const pAmt = latestPay?.amount != null ? latestPay.amount : inv.grandTotal;
    doc.roundedRect(left, curY, tableWidth, 19, 3).lineWidth(0.8).fillAndStroke(PALETTE.emeraldSoft, PALETTE.emeraldBorder);
    doc.fillColor(PALETTE.emeraldText).font(F_BOLD).fontSize(7.5).text(
      `PAID ON: ${fmtDate(pDate)}   |   MODE: ${pMethod}   |   REF: ${pRef}   |   AMOUNT PAID: ₹ ${moneyRaw(pAmt)}`,
      left + 10,
      curY + 4.5,
      { width: tableWidth - 20, align: "left" }
    );
    curY += 26;
  } else {
    curY += 6;
  }

  // ==================== 8. FOOTER: TERMS & SIGNATURE ====================
  if (curY > 735) {
    doc.addPage();
    curY = 35;
  }

  doc.moveTo(left, curY).lineTo(right, curY).lineWidth(0.6).strokeColor(PALETTE.slateLine).stroke();
  curY += 8;

  doc.font(F_REG).fontSize(6.8).fillColor(PALETTE.slateMuted).text(
    "Terms & Conditions: Storage fee calculated on completed weekly billing cycles. Interest @ 18% p.a. charged on overdue invoices.",
    left,
    curY,
    { width: 310 }
  );

  doc.font(F_BOLD).fontSize(8).fillColor(PALETTE.slateDark).text(`For ${biz.name}`, right - 220, curY, {
    width: 220,
    align: "right",
  });
  doc.moveTo(right - 130, curY + 24).lineTo(right, curY + 24).lineWidth(0.6).strokeColor(PALETTE.slateLine).stroke();
  doc.font(F_REG).fontSize(6.8).fillColor(PALETTE.slateMuted).text("Authorized Signatory", right - 220, curY + 27, {
    width: 220,
    align: "right",
  });

  doc.end();
}

module.exports = { streamInvoicePdf };
