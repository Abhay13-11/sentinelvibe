import { hashToken } from '../lib/crypto.js';
import { Errors } from '../lib/errors.js';
import { SESSION_COOKIE_NAME } from './security.js';

export function buildAuthMiddleware(store) {
  async function attachSession(req, _res, next) {
    try {
      const rawToken = req.cookies?.[SESSION_COOKIE_NAME];
      if (!rawToken || typeof rawToken !== 'string') {
        req.user = null;
        req.session = null;
        return next();
      }
      const tokenHash = hashToken(rawToken);
      const session = await store.sessions.findValidByTokenHash(tokenHash);
      if (!session || !session.user) {
        req.user = null;
        req.session = null;
        return next();
      }
      req.session = { id: session.id, expiresAt: session.expiresAt };
      req.user = {
        id: session.user.id,
        email: session.user.email,
        displayName: session.user.displayName,
        role: session.user.role,
        emailVerified: session.user.emailVerified,
        aiConsentGranted: session.user.aiConsentGranted,
        aiConsentAt: session.user.aiConsentAt,
        createdAt: session.user.createdAt,
      };
      return next();
    } catch (err) {
      return next(err);
    }
  }

  function requireAuth(req, _res, next) {
    if (!req.user) {
      return next(Errors.unauthorized('Please sign in to access this resource.'));
    }
    return next();
  }

  function requireAdmin(req, _res, next) {
    if (!req.user) {
      return next(Errors.unauthorized('Please sign in to access this resource.'));
    }
    if (req.user.role !== 'ADMIN') {
      return next(Errors.forbidden('Administrator access required.'));
    }
    return next();
  }

  return { attachSession, requireAuth, requireAdmin };
}
