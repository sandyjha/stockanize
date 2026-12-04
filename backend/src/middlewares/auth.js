const ApiError = require('../utils/ApiError');
const { verifyAccessToken } = require('../utils/jwt');
const prisma = require('../config/prisma');

/**
 * Auth middleware — verifies JWT, loads user, ensures active & not deleted.
 * Attaches req.user = { id, email, role, warehouseId, customerId, fullName }
 */
async function requireAuth(req, res, next) {
  try {
    const auth = req.headers.authorization || '';
    const token = auth.startsWith('Bearer ') ? auth.slice(7) : null;
    if (!token) throw ApiError.unauthorized('Missing Bearer token');

    const decoded = verifyAccessToken(token);
    const user = await prisma.user.findUnique({
      where: { id: decoded.sub },
      include: { role: true },
    });

    if (!user || user.isDeleted) throw ApiError.unauthorized('User no longer exists');
    if (user.status !== 'ACTIVE') throw ApiError.forbidden('Account is disabled');

    req.user = {
      id: user.id,
      email: user.email,
      fullName: user.fullName,
      role: user.role.name,
      warehouseId: user.warehouseId,
      customerId: user.customerId,
      mustChangePassword: user.mustChangePassword,
    };
    return next();
  } catch (err) {
    return next(err);
  }
}

/**
 * Role guard — accepts a list of allowed roles.
 * Usage: requireRole('SUPER_ADMIN'), requireRole('WAREHOUSE_ADMIN', 'CUSTOMER')
 */
function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.user) return next(ApiError.unauthorized());
    if (!roles.includes(req.user.role)) {
      return next(ApiError.forbidden(`Access restricted to: ${roles.join(', ')}`));
    }
    return next();
  };
}

module.exports = { requireAuth, requireRole };
