export class AppError extends Error {
  constructor(statusCode, code, message, details = undefined) {
    super(message);
    this.name = 'AppError';
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
    this.isOperational = true;
  }
}

export const Errors = {
  badRequest: (message = 'Invalid request.', code = 'BAD_REQUEST', details) =>
    new AppError(400, code, message, details),
  unauthorized: (message = 'Authentication required.', code = 'UNAUTHORIZED') =>
    new AppError(401, code, message),
  forbidden: (message = 'You do not have permission to perform this action.', code = 'FORBIDDEN') =>
    new AppError(403, code, message),
  notFound: (message = 'Resource not found.', code = 'NOT_FOUND') =>
    new AppError(404, code, message),
  conflict: (message = 'Resource conflict.', code = 'CONFLICT') =>
    new AppError(409, code, message),
  tooManyRequests: (message = 'Too many requests. Please try again later.', code = 'RATE_LIMITED') =>
    new AppError(429, code, message),
  internal: (message = 'An unexpected error occurred.', code = 'INTERNAL_ERROR') =>
    new AppError(500, code, message),
};
