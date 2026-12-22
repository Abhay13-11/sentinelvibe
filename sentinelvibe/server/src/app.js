import express from 'express';
import { env as defaultEnv } from './config/env.js';
import { createLogger } from './config/logger.js';
import { createPrismaStore } from './repositories/prismaStore.js';
import { buildSecurityMiddleware, csrfCookieInitializer, csrfProtection } from './middleware/security.js';
import { buildRateLimiters } from './middleware/rateLimit.js';
import { buildAuthMiddleware } from './middleware/auth.js';
import { buildErrorHandler, notFoundHandler } from './middleware/errorHandler.js';
import { createAuditLogger } from './middleware/audit.js';
import { createAuthService } from './services/authService.js';
import { createProjectService } from './services/projectService.js';
import { createAuthRouter } from './routes/auth.js';
import { createProjectsRouter } from './routes/projects.js';
import { createHealthRouter } from './routes/health.js';

export function createApp({
  store = createPrismaStore(),
  config = defaultEnv,
  logger = createLogger(config.LOG_LEVEL),
  services = {},
} = {}) {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1);

  const isProduction = config.NODE_ENV === 'production';
  const isTest = config.NODE_ENV === 'test';

  app.use(...buildSecurityMiddleware({ appBaseUrl: config.APP_BASE_URL, isProduction }));
  app.use(csrfCookieInitializer(isProduction));

  const rateLimiters = buildRateLimiters({ isTest });
  const authMiddleware = buildAuthMiddleware(store);
  const audit = createAuditLogger(store, logger);

  const authService = services.authService || createAuthService({ store, config, audit });
  const projectService = services.projectService || createProjectService({ store, audit });

  const api = express.Router();
  api.use(rateLimiters.api);
  api.use(authMiddleware.attachSession);
  api.use(csrfProtection());

  api.use('/health', createHealthRouter({ store, config }));
  api.use('/auth', createAuthRouter({ authService, authMiddleware, rateLimiters, config }));
  api.use(
    '/projects',
    createProjectsRouter({
      projectService,
      verificationService: services.verificationService,
      scanService: services.scanService,
      authMiddleware,
      rateLimiters,
    })
  );

  if (services.extraRouters) {
    for (const [mountPath, routerFactory] of Object.entries(services.extraRouters)) {
      api.use(mountPath, routerFactory({ authMiddleware, rateLimiters, config, store, audit }));
    }
  }

  app.use('/api/v1', api);
  app.use(notFoundHandler);
  app.use(buildErrorHandler(logger));

  return {
    app,
    store,
    config,
    logger,
    audit,
    services: {
      authService,
      projectService,
      ...services,
    },
  };
}
