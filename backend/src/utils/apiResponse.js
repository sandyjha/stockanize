/**
 * Standard API response helpers.
 * All responses follow: { success, message, data, meta, error }
 */

function ok(res, data = null, message = 'OK', meta = null, status = 200) {
  const body = { success: true, message, data };
  if (meta) body.meta = meta;
  return res.status(status).json(body);
}

function created(res, data = null, message = 'Created') {
  return ok(res, data, message, null, 201);
}

function fail(res, status, code, message, details = null) {
  return res.status(status).json({
    success: false,
    error: { code, message, details },
  });
}

function paginated(res, items, { page, limit, total }, message = 'OK') {
  return ok(
    res,
    items,
    message,
    {
      pagination: {
        page,
        limit,
        total,
        totalPages: limit > 0 ? Math.ceil(total / limit) : 0,
      },
    },
    200
  );
}

module.exports = { ok, created, fail, paginated };
