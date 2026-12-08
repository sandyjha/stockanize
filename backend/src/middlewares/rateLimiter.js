const rateLimit = require('express-rate-limit');
const config = require('../config');
const { fail } = require('../utils/apiResponse');

const globalMax = Math.max(Number(config.rateLimit?.max) || 0, 1000);

const globalLimiter = rateLimit({
  windowMs: config.rateLimit.windowMs,
  max: globalMax,
  standardHeaders: true,
  legacyHeaders: false,
  handler: (req, res) => fail(res, 429, 'TOO_MANY_REQUESTS', 'Too many requests, please try again later.'),
});

const authLimiter = rateLimit({
  windowMs: config.rateLimit.windowMs,
  max: config.rateLimit.authMax,
  standardHeaders: true,
  legacyHeaders: false,
  handler: (req, res) => fail(res, 429, 'TOO_MANY_REQUESTS', 'Too many authentication attempts, please try again later.'),
});

module.exports = { globalLimiter, authLimiter };