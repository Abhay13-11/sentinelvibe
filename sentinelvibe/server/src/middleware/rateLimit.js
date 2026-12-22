import rateLimit from 'express-rate-limit';
import { sendError } from '../lib/response.js';

function createLimiter({ windowMs, max, code, message, skip }) {
  return rateLimit({
    windowMs,
    max,
    standardHeaders: true,
    legacyHeaders: false,
    skip,
    handler: (_req, res) => sendError(res, 429, code, message),
  });
}

export function buildRateLimiters({ isTest = false } = {}) {
  const skip = isTest ? () => true : undefined;
  return {
    api: createLimiter({
      windowMs: 15 * 60 * 1000,
      max: 300,
      code: 'RATE_LIMITED',
      message: 'Too many requests. Please slow down.',
      skip,
    }),
    auth: createLimiter({
      windowMs: 15 * 60 * 1000,
      max: 15,
      code: 'AUTH_RATE_LIMITED',
      message: 'Too many authentication attempts. Please try again in 15 minutes.',
      skip,
    }),
    scan: createLimiter({
      windowMs: 60 * 60 * 1000,
      max: 20,
      code: 'SCAN_RATE_LIMITED',
      message: 'Too many scan requests. Please try again later.',
      skip,
    }),
  };
}
