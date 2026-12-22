import helmet from 'helmet';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import express from 'express';
import { generateToken, timingSafeEqualHex } from '../lib/crypto.js';
import { sendError } from '../lib/response.js';

export const CSRF_COOKIE_NAME = 'sv_csrf';
export const SESSION_COOKIE_NAME = 'sv_session';

export function buildSecurityMiddleware({ appBaseUrl, isProduction = false }) {
  const allowedOrigins = new Set([appBaseUrl]);
  if (!isProduction) {
    allowedOrigins.add('http://localhost:5173');
    allowedOrigins.add('http://127.0.0.1:5173');
  }

  return [
    helmet({
      contentSecurityPolicy: {
        useDefaults: true,
        directives: {
          defaultSrc: ["'self'"],
          scriptSrc: ["'self'"],
          styleSrc: ["'self'", "'unsafe-inline'"],
          imgSrc: ["'self'", 'data:'],
          connectSrc: ["'self'"],
          frameAncestors: ["'none'"],
        },
      },
      crossOriginResourcePolicy: { policy: 'same-origin' },
      referrerPolicy: { policy: 'strict-origin-when-cross-origin' },
    }),
    cors({
      origin(origin, callback) {
        if (!origin || allowedOrigins.has(origin)) {
          return callback(null, true);
        }
        return callback(null, false);
      },
      credentials: true,
      methods: ['GET', 'POST', 'PATCH', 'PUT', 'DELETE', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'X-CSRF-Token', 'Authorization'],
    }),
    express.json({ limit: '1mb' }),
    express.urlencoded({ extended: false, limit: '1mb' }),
    cookieParser(),
  ];
}

export function setCsrfCookie(res, isProduction = false) {
  const token = generateToken(24);
  res.cookie(CSRF_COOKIE_NAME, token, {
    httpOnly: false,
    sameSite: 'lax',
    secure: isProduction,
    path: '/',
  });
  return token;
}

export function csrfCookieInitializer(isProduction = false) {
  return (req, res, next) => {
    if (!req.cookies?.[CSRF_COOKIE_NAME]) {
      setCsrfCookie(res, isProduction);
    }
    return next();
  };
}

// Double-submit CSRF check for state-changing requests authenticated via cookies (PRD 16.4)
const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);
const CSRF_EXEMPT_PATHS = new Set([
  '/auth/register',
  '/auth/login',
  '/auth/password/forgot',
  '/auth/password/reset',
]);

export function csrfProtection() {
  return (req, res, next) => {
    if (SAFE_METHODS.has(req.method)) return next();
    const sessionCookie = req.cookies?.[SESSION_COOKIE_NAME];
    // Only enforce CSRF when authenticating with a session cookie
    if (!sessionCookie) return next();
    if (CSRF_EXEMPT_PATHS.has(req.path)) return next();

    const cookieToken = req.cookies?.[CSRF_COOKIE_NAME];
    const headerToken = req.get('x-csrf-token');
    if (!cookieToken || !headerToken || !timingSafeEqualHex(cookieToken, headerToken)) {
      return sendError(res, 403, 'CSRF_INVALID', 'Invalid or missing CSRF token.');
    }
    return next();
  };
}
