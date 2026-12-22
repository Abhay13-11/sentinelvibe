import { Router } from 'express';
import { sendSuccess } from '../lib/response.js';
import {
  forgotPasswordSchema,
  loginSchema,
  registerSchema,
  resetPasswordSchema,
  updateProfileSchema,
  validate,
} from '../lib/validation.js';
import { SESSION_COOKIE_NAME, setCsrfCookie } from '../middleware/security.js';

export function createAuthRouter({ authService, authMiddleware, rateLimiters, config }) {
  const router = Router();
  const sessionMaxAge = (config.SESSION_TTL_HOURS || 168) * 60 * 60 * 1000;

  function attachCookies(res, rawToken) {
    res.cookie(SESSION_COOKIE_NAME, rawToken, {
      httpOnly: true,
      sameSite: 'lax',
      secure: config.COOKIE_SECURE,
      maxAge: sessionMaxAge,
      path: '/',
    });
    const csrfToken = setCsrfCookie(res, config.COOKIE_SECURE);
    return csrfToken;
  }

  router.post('/register', rateLimiters.auth, validate(registerSchema), async (req, res, next) => {
    try {
      const { user, rawToken } = await authService.register(req.body, req.get('user-agent'));
      const csrfToken = attachCookies(res, rawToken);
      return sendSuccess(res, { user, csrfToken }, 201);
    } catch (err) {
      return next(err);
    }
  });

  router.post('/login', rateLimiters.auth, validate(loginSchema), async (req, res, next) => {
    try {
      const { user, rawToken } = await authService.login(req.body, req.get('user-agent'));
      const csrfToken = attachCookies(res, rawToken);
      return sendSuccess(res, { user, csrfToken });
    } catch (err) {
      return next(err);
    }
  });

  router.post('/logout', authMiddleware.requireAuth, async (req, res, next) => {
    try {
      await authService.logout(req.session?.id, req.user.id);
      res.clearCookie(SESSION_COOKIE_NAME, { path: '/' });
      return sendSuccess(res, { loggedOut: true });
    } catch (err) {
      return next(err);
    }
  });

  router.get('/me', authMiddleware.requireAuth, (req, res) => {
    const csrfToken = req.cookies?.sv_csrf || setCsrfCookie(res, config.COOKIE_SECURE);
    return sendSuccess(res, { user: req.user, csrfToken });
  });

  router.patch('/me', authMiddleware.requireAuth, validate(updateProfileSchema), async (req, res, next) => {
    try {
      const user = await authService.updateProfile(req.user.id, req.body);
      return sendSuccess(res, { user });
    } catch (err) {
      return next(err);
    }
  });

  router.delete('/me', authMiddleware.requireAuth, async (req, res, next) => {
    try {
      await authService.deleteAccount(req.user.id);
      res.clearCookie(SESSION_COOKIE_NAME, { path: '/' });
      return sendSuccess(res, { deleted: true });
    } catch (err) {
      return next(err);
    }
  });

  router.post('/password/forgot', rateLimiters.auth, validate(forgotPasswordSchema), async (req, res, next) => {
    try {
      await authService.requestPasswordReset(req.body.email);
      return sendSuccess(res, {
        message: 'If an account matches that email, password reset instructions have been prepared.',
      });
    } catch (err) {
      return next(err);
    }
  });

  router.post('/password/reset', rateLimiters.auth, validate(resetPasswordSchema), async (req, res, next) => {
    try {
      const result = await authService.resetPassword(req.body);
      return sendSuccess(res, result);
    } catch (err) {
      return next(err);
    }
  });

  return router;
}
