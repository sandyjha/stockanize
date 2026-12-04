/**
 * Wrap async route/controller handlers so thrown errors reach the errorHandler.
 * Usage: router.get('/x', asyncHandler(async (req, res) => { ... }))
 */
module.exports = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
