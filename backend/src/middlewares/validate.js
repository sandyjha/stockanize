const ApiError = require('../utils/ApiError');

/**
 * validate(schemas) — validates req.body / req.query / req.params using Zod.
 * schemas = { body?, query?, params? }
 * On failure returns 422 with an array of field errors.
 */
module.exports = (schemas) => (req, res, next) => {
  try {
    for (const key of ['body', 'query', 'params']) {
      if (schemas[key]) {
        const result = schemas[key].safeParse(req[key]);
        if (!result.success) {
          const details = result.error.issues.map((i) => ({
            field: [key, ...i.path].join('.'),
            message: i.message,
            code: i.code,
          }));
          throw ApiError.unprocessable('Validation failed', details);
        }
        // Do NOT reassign req.query in Express 5 (getter-only). Replace properties in-place.
        if (key === 'query') {
          for (const k of Object.keys(req.query)) delete req.query[k];
          Object.assign(req.query, result.data);
        } else {
          req[key] = result.data;
        }
      }
    }
    return next();
  } catch (err) {
    return next(err);
  }
};
