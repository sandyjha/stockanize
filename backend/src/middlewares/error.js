const ApiError = require('../utils/ApiError');
const { fail } = require('../utils/apiResponse');

// eslint-disable-next-line no-unused-vars
function errorHandler(err, req, res, next) {
  if (err instanceof ApiError) {
    return fail(res, err.status, err.code, err.message, err.details);
  }

  // Prisma known request errors
  if (err && err.code && String(err.code).startsWith('P')) {
    if (err.code === 'P2002') {
      const target = err.meta && err.meta.target;
      return fail(res, 409, 'DUPLICATE', 'Duplicate value violates unique constraint', { target });
    }
    if (err.code === 'P2025') {
      return fail(res, 404, 'NOT_FOUND', err.meta?.cause || 'Record not found');
    }
    if (err.code === 'P2003') {
      return fail(res, 409, 'FK_CONSTRAINT', 'Foreign key constraint failed', err.meta || null);
    }
  }

  if (err && err.type === 'entity.parse.failed') {
    return fail(res, 400, 'INVALID_JSON', 'Malformed JSON body');
  }

  if (err && err.name === 'PayloadTooLargeError') {
    return fail(res, 413, 'PAYLOAD_TOO_LARGE', 'Request body too large');
  }

  // Fallback
  const isDev = process.env.NODE_ENV !== 'production';
  // eslint-disable-next-line no-console
  console.error('[UnhandledError]', err);
  return fail(
    res,
    500,
    'INTERNAL_ERROR',
    'Internal server error',
    isDev ? { message: err && err.message, stack: err && err.stack } : null
  );
}

function notFoundHandler(req, res) {
  return fail(res, 404, 'ROUTE_NOT_FOUND', `Route ${req.method} ${req.originalUrl} not found`);
}

module.exports = { errorHandler, notFoundHandler };
