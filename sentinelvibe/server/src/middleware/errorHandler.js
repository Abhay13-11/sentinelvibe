import { AppError } from '../lib/errors.js';
import { sendError } from '../lib/response.js';

export function notFoundHandler(_req, res) {
  return sendError(res, 404, 'NOT_FOUND', 'API endpoint not found.');
}

export function buildErrorHandler(logger) {
  // eslint-disable-next-line no-unused-vars
  return (err, req, res, _next) => {
    if (err instanceof AppError) {
      return sendError(res, err.statusCode, err.code, err.message, err.details);
    }
    if (err?.type === 'entity.parse.failed') {
      return sendError(res, 400, 'INVALID_JSON', 'Malformed JSON request body.');
    }
    if (err?.type === 'entity.too.large') {
      return sendError(res, 413, 'PAYLOAD_TOO_LARGE', 'Request body exceeds allowed size limit.');
    }
    // Prisma unique constraint error fallback
    if (err?.code === 'P2002') {
      return sendError(res, 409, 'CONFLICT', 'A record with these unique details already exists.');
    }
    logger.error({ err: { name: err?.name, message: err?.message, code: err?.code }, path: req.path }, 'Unhandled server error');
    return sendError(res, 500, 'INTERNAL_ERROR', 'An unexpected error occurred.');
  };
}
