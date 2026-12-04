const jwt = require('jsonwebtoken');
const config = require('../config');
const ApiError = require('./ApiError');

function signAccessToken(payload) {
  return jwt.sign(payload, config.jwt.accessSecret, { expiresIn: config.jwt.accessExpiresIn });
}

function signRefreshToken(payload) {
  return jwt.sign(payload, config.jwt.refreshSecret, { expiresIn: config.jwt.refreshExpiresIn });
}

function signResetToken(payload) {
  return jwt.sign(payload, config.jwt.resetSecret, { expiresIn: config.jwt.resetExpiresIn });
}

function verifyAccessToken(token) {
  try {
    return jwt.verify(token, config.jwt.accessSecret);
  } catch (err) {
    throw ApiError.unauthorized('Invalid or expired token');
  }
}

function verifyRefreshToken(token) {
  try {
    return jwt.verify(token, config.jwt.refreshSecret);
  } catch (err) {
    throw ApiError.unauthorized('Invalid or expired refresh token');
  }
}

function verifyResetToken(token) {
  try {
    return jwt.verify(token, config.jwt.resetSecret);
  } catch (err) {
    throw ApiError.unauthorized('Invalid or expired reset token');
  }
}

module.exports = {
  signAccessToken,
  signRefreshToken,
  signResetToken,
  verifyAccessToken,
  verifyRefreshToken,
  verifyResetToken,
};
