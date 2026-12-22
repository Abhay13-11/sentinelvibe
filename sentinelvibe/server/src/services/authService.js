import { generateToken, hashPassword, hashToken, verifyPassword } from '../lib/crypto.js';
import { Errors } from '../lib/errors.js';

function sanitizeUser(user) {
  return {
    id: user.id,
    email: user.email,
    displayName: user.displayName,
    role: user.role,
    emailVerified: user.emailVerified,
    aiConsentGranted: user.aiConsentGranted,
    aiConsentAt: user.aiConsentAt,
    createdAt: user.createdAt,
  };
}

export function createAuthService({ store, config, audit }) {
  const sessionTtlMs = (config.SESSION_TTL_HOURS || 168) * 60 * 60 * 1000;
  const resetTtlMs = 30 * 60 * 1000;

  async function issueSession(userId, userAgent = null) {
    const rawToken = generateToken(32);
    const tokenHash = hashToken(rawToken);
    const expiresAt = new Date(Date.now() + sessionTtlMs);
    const session = await store.sessions.create({
      userId,
      tokenHash,
      expiresAt,
      userAgent: userAgent ? String(userAgent).slice(0, 255) : null,
    });
    return { rawToken, session };
  }

  return {
    async register({ email, password, displayName }, userAgent = null) {
      const existing = await store.users.findByEmail(email);
      if (existing) {
        throw Errors.conflict('An account with this email already exists.', 'EMAIL_IN_USE');
      }
      const passwordHash = await hashPassword(password);
      const user = await store.users.create({
        email,
        passwordHash,
        displayName,
        role: 'USER',
        emailVerified: false,
        aiConsentGranted: false,
      });
      const { rawToken, session } = await issueSession(user.id, userAgent);
      await audit?.({
        userId: user.id,
        action: 'AUTH_REGISTER',
        resourceType: 'user',
        resourceId: user.id,
      });
      return { user: sanitizeUser(user), rawToken, expiresAt: session.expiresAt };
    },

    async login({ email, password }, userAgent = null) {
      const user = await store.users.findByEmail(email);
      if (!user) {
        // Constant-ish work to reduce user enumeration timing side channel
        await verifyPassword(password, '$2b$12$CwTycUXWue0Thq9StjUM0uJ8uY2lG.yK1vY6l0oY1m2K9G5w8L8mO');
        throw Errors.unauthorized('Invalid email or password.', 'INVALID_CREDENTIALS');
      }
      const valid = await verifyPassword(password, user.passwordHash);
      if (!valid) {
        await audit?.({
          userId: user.id,
          action: 'AUTH_LOGIN_FAILED',
          resourceType: 'user',
          resourceId: user.id,
        });
        throw Errors.unauthorized('Invalid email or password.', 'INVALID_CREDENTIALS');
      }
      const { rawToken, session } = await issueSession(user.id, userAgent);
      await audit?.({
        userId: user.id,
        action: 'AUTH_LOGIN',
        resourceType: 'session',
        resourceId: session.id,
      });
      return { user: sanitizeUser(user), rawToken, expiresAt: session.expiresAt };
    },

    async logout(sessionId, userId) {
      if (sessionId) {
        await store.sessions.revoke(sessionId);
        await audit?.({
          userId,
          action: 'AUTH_LOGOUT',
          resourceType: 'session',
          resourceId: sessionId,
        });
      }
    },

    async requestPasswordReset(email) {
      const user = await store.users.findByEmail(email);
      // Always return neutral response to prevent account enumeration
      if (!user) {
        return { accepted: true };
      }
      const rawToken = generateToken(32);
      const tokenHash = hashToken(rawToken);
      const expiresAt = new Date(Date.now() + resetTtlMs);
      await store.passwordResets.create({
        userId: user.id,
        tokenHash,
        expiresAt,
      });
      await audit?.({
        userId: user.id,
        action: 'AUTH_PASSWORD_RESET_REQUESTED',
        resourceType: 'user',
        resourceId: user.id,
      });
      // Never return or log reset tokens in HTTP responses or production logs.
      return { accepted: true };
    },

    async resetPassword({ token, newPassword }) {
      const tokenHash = hashToken(token);
      const resetRec = await store.passwordResets.findValidByTokenHash(tokenHash);
      if (!resetRec) {
        throw Errors.badRequest('Invalid or expired password reset token.', 'INVALID_RESET_TOKEN');
      }
      const passwordHash = await hashPassword(newPassword);
      await store.users.update(resetRec.userId, { passwordHash });
      await store.passwordResets.markUsed(resetRec.id);
      await store.sessions.revokeAllForUser(resetRec.userId);
      await audit?.({
        userId: resetRec.userId,
        action: 'AUTH_PASSWORD_RESET_COMPLETED',
        resourceType: 'user',
        resourceId: resetRec.userId,
      });
      return { reset: true };
    },

    async updateProfile(userId, { displayName, aiConsentGranted }) {
      const update = {};
      if (displayName !== undefined) update.displayName = displayName;
      if (aiConsentGranted !== undefined) {
        update.aiConsentGranted = aiConsentGranted;
        update.aiConsentAt = aiConsentGranted ? new Date() : null;
      }
      const updated = await store.users.update(userId, update);
      await audit?.({
        userId,
        action: 'USER_PROFILE_UPDATED',
        resourceType: 'user',
        resourceId: userId,
        metadata: { updatedFields: Object.keys(update) },
      });
      return sanitizeUser(updated);
    },

    async deleteAccount(userId) {
      await audit?.({
        userId: null,
        action: 'USER_ACCOUNT_DELETED',
        resourceType: 'user',
        resourceId: userId,
      });
      await store.users.delete(userId);
      return { deleted: true };
    },
  };
}
