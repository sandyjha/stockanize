const prisma = require('../config/prisma');

/**
 * Audit logger — writes an entry per request AFTER response is sent.
 * Skips GET/HEAD by default to avoid noise; logs write actions.
 */
function auditLogger({ logReads = false } = {}) {
  return (req, res, next) => {
    const start = Date.now();
    res.on('finish', () => {
      try {
        const method = req.method;
        if (!logReads && (method === 'GET' || method === 'HEAD' || method === 'OPTIONS')) return;

        // Only log within /api namespace
        if (!req.originalUrl.startsWith('/api')) return;

        // Derive entity from path segment after /api
        const pathParts = req.originalUrl.split('?')[0].split('/').filter(Boolean);
        const entity = pathParts[1] || 'unknown';

        // Do not block the response
        prisma.auditLog
          .create({
            data: {
              userId: req.user ? req.user.id : null,
              userEmail: req.user ? req.user.email : null,
              userRole: req.user ? req.user.role : null,
              action: `${method} ${req.route ? req.route.path : req.path}`,
              entity,
              entityId: (req.params && (req.params.id || req.params.customerId || req.params.warehouseId)) || null,
              method,
              path: req.originalUrl,
              ip: req.ip,
              userAgent: req.headers['user-agent'] || null,
              statusCode: res.statusCode,
              meta: JSON.stringify({ durationMs }),
            },
          })
          .catch((e) => {
            // eslint-disable-next-line no-console
            console.error('[AuditLog] failed:', e.message);
          });
      } catch (e) {
        // eslint-disable-next-line no-console
        console.error('[AuditLog] error:', e.message);
      }
    });
    next();
  };
}

module.exports = { auditLogger };
