const path = require('path');
const XLSX = require('xlsx');
const ApiError = require('./ApiError');

const ALLOWED_EXTENSIONS = new Set(['.csv', '.xlsx', '.xls']);

function normalizeHeader(h) {
  return String(h || '')
    .replace(/^\uFEFF/, '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');
}

function cellToString(val) {
  if (val === undefined || val === null) return '';
  if (val instanceof Date && !Number.isNaN(val.getTime())) {
    return val.toISOString().slice(0, 10);
  }
  return String(val).trim();
}

/**
 * Parse and validate an uploaded CSV/XLS/XLSX buffer against column definitions.
 * @param {Buffer} buffer
 * @param {string} originalName
 * @param {Array<{ key: string, label: string, aliases?: string[], required?: boolean }>} columnDefs
 * @returns {Array<Record<string, any>>} rows with `__rowNum` (1-based spreadsheet row)
 */
function parseTabularUpload(buffer, originalName = '', columnDefs = []) {
  if (!buffer || buffer.length === 0) {
    throw ApiError.badRequest('Uploaded file is empty');
  }

  const ext = path.extname(String(originalName || '')).toLowerCase();
  if (ext && !ALLOWED_EXTENSIONS.has(ext)) {
    throw ApiError.badRequest('Unsupported file format. Please upload a .csv, .xlsx, or .xls file.');
  }

  let wb;
  try {
    const isCsv = ext === '.csv';
    wb = XLSX.read(buffer, { type: 'buffer', raw: isCsv });
  } catch (err) {
    throw ApiError.badRequest(`Unable to read spreadsheet file: ${err.message}`);
  }

  const firstSheetName = wb.SheetNames && wb.SheetNames[0];
  if (!firstSheetName || !wb.Sheets[firstSheetName]) {
    throw ApiError.badRequest('Uploaded file contains no worksheets');
  }

  const sheet = wb.Sheets[firstSheetName];
  const matrix = XLSX.utils.sheet_to_json(sheet, { header: 1, defval: '', blankrows: false, raw: false });

  if (!matrix || matrix.length === 0) {
    throw ApiError.badRequest('Uploaded file is empty');
  }

  const rawHeaders = matrix[0] || [];
  const headerToKey = new Map();
  for (const col of columnDefs) {
    headerToKey.set(normalizeHeader(col.key), col.key);
    headerToKey.set(normalizeHeader(col.label), col.key);
    for (const alias of col.aliases || []) {
      headerToKey.set(normalizeHeader(alias), col.key);
    }
  }

  const colIndexToKey = new Map();
  const matchedKeys = new Set();
  rawHeaders.forEach((h, idx) => {
    const norm = normalizeHeader(h);
    if (!norm) return;
    const key = headerToKey.get(norm);
    if (key) {
      colIndexToKey.set(idx, key);
      matchedKeys.add(key);
    }
  });

  const missingRequired = columnDefs
    .filter((c) => c.required && !matchedKeys.has(c.key))
    .map((c) => c.label || c.key);

  if (missingRequired.length > 0) {
    throw ApiError.badRequest(
      `Missing required column(s): ${missingRequired.join(', ')}. Please download and use the sample template.`,
      missingRequired.map((col) => ({ field: col, message: `Missing required column "${col}"` }))
    );
  }

  const rows = [];
  for (let i = 1; i < matrix.length; i++) {
    const rawRow = matrix[i] || [];
    const record = { __rowNum: i + 1 };
    let hasValue = false;

    for (const [colIdx, key] of colIndexToKey.entries()) {
      const val = cellToString(rawRow[colIdx]);
      if (val !== '') hasValue = true;
      record[key] = val;
    }

    if (hasValue) {
      rows.push(record);
    }
  }

  if (rows.length === 0) {
    throw ApiError.badRequest('Uploaded file has headers but no data rows');
  }

  return rows;
}

/**
 * Build a CSV or XLSX download buffer from objects.
 */
function buildTabularBuffer(rows, columns, { format = 'xlsx', sheetName = 'Data' } = {}) {
  const fmt = String(format || 'xlsx').toLowerCase() === 'csv' ? 'csv' : 'xlsx';
  const headerRow = columns.map((c) => c.header);
  const bodyRows = rows.map((r) => columns.map((c) => (r[c.key] !== undefined && r[c.key] !== null ? r[c.key] : '')));
  const aoa = [headerRow, ...bodyRows];
  const ws = XLSX.utils.aoa_to_sheet(aoa);

  if (fmt === 'csv') {
    const csv = XLSX.utils.sheet_to_csv(ws);
    return {
      buffer: Buffer.from(csv, 'utf8'),
      contentType: 'text/csv; charset=utf-8',
      extension: 'csv',
    };
  }

  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, sheetName.slice(0, 31));
  return {
    buffer: XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' }),
    contentType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    extension: 'xlsx',
  };
}

function sendTabularResponse(res, filenameBase, rows, columns, { format = 'xlsx', sheetName = 'Data' } = {}) {
  const { buffer, contentType, extension } = buildTabularBuffer(rows, columns, { format, sheetName });
  res.setHeader('Content-Type', contentType);
  res.setHeader('Content-Disposition', `attachment; filename="${filenameBase}.${extension}"`);
  return res.send(buffer);
}

function normalizeStatusInput(val, defaultValue = 'ACTIVE') {
  const s = cellToString(val).toUpperCase();
  if (!s) return { valid: true, value: defaultValue };
  if (s === 'ACTIVE' || s === 'ENABLED') return { valid: true, value: 'ACTIVE' };
  if (s === 'DISABLED' || s === 'INACTIVE') return { valid: true, value: 'DISABLED' };
  return { valid: false, message: `Invalid status "${val}". Allowed: ACTIVE or DISABLED` };
}

function resolveWarehouseId(req) {
  if (req.user?.warehouseId) return req.user.warehouseId;
  if (req.user?.role === 'SUPER_ADMIN') {
    const fromReq = req.query?.warehouseId || req.body?.warehouseId;
    if (fromReq) return String(fromReq);
  }
  throw ApiError.forbidden('Warehouse context is required');
}

module.exports = {
  parseTabularUpload,
  buildTabularBuffer,
  sendTabularResponse,
  normalizeStatusInput,
  resolveWarehouseId,
};
