/**
 * ApiError — thrown from services/controllers, caught by errorHandler middleware.
 */
class ApiError extends Error {
  constructor(status, code, message, details = null) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
    Error.captureStackTrace(this, this.constructor);
  }

  static badRequest(message = 'Bad request', details = null) {
    return new ApiError(400, 'BAD_REQUEST', message, details);
  }
  static unauthorized(message = 'Unauthorized', details = null) {
    return new ApiError(401, 'UNAUTHORIZED', message, details);
  }
  static forbidden(message = 'Forbidden', details = null) {
    return new ApiError(403, 'FORBIDDEN', message, details);
  }
  static notFound(message = 'Not found', details = null) {
    return new ApiError(404, 'NOT_FOUND', message, details);
  }
  static conflict(message = 'Conflict', details = null) {
    return new ApiError(409, 'CONFLICT', message, details);
  }
  static unprocessable(message = 'Unprocessable entity', details = null) {
    return new ApiError(422, 'UNPROCESSABLE_ENTITY', message, details);
  }
  static tooManyRequests(message = 'Too many requests', details = null) {
    return new ApiError(429, 'TOO_MANY_REQUESTS', message, details);
  }
  static internal(message = 'Internal server error', details = null) {
    return new ApiError(500, 'INTERNAL_ERROR', message, details);
  }
}

module.exports = ApiError;
