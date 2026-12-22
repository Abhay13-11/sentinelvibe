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
import { createVerificationService } from './services/verificationService.js';
import { createUsageService } from './services/usageService.js';
import { createScanEventHub, createScanService } from './services/scanService.js';
import { createFindingService } from './services/findingService.js';
import { createReportService } from './services/reportService.js';
import { createAuthRouter } from './routes/auth.js';
import { createProjectsRouter } from './routes/projects.js';
import { createScansRouter } from './routes/scans.js';
import { createFindingsRouter } from './routes/findings.js';
import { createUsageRouter } from './routes/usage.js';
import { createAdminRouter } from './routes/admin.js';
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

  const eventHub = services.eventHub || createScanEventHub();
  const authService = services.authService || createAuthService({ store, config, audit });
  const projectService = services.projectService || createProjectService({ store, audit });
  const verificationService = services.verificationService || createVerificationService({ store, config, audit });
  const usageService = services.usageService || createUsageService({ store, config, audit });
  const scanService =
    services.scanService ||
    createScanService({ store, config, verificationService, usageService, eventHub, audit });
  const findingService = services.findingService || createFindingService({ store, audit });
  const reportService = services.reportService || createReportService({ store });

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
      verificationService,
      scanService,
      authMiddleware,
      rateLimiters,
    })
  );
  api.use(
    '/scans',
    createScansRouter({
      scanService,
      findingService,
      reportService,
      authMiddleware,
    })
  );
  api.use('/findings', createFindingsRouter({ findingService, authMiddleware }));
  api.use('/usage', createUsageRouter({ usageService, authMiddleware }));
  api.use('/admin', createAdminRouter({ usageService, authMiddleware }));

  // Aggregated dashboard summary endpoint (FR-049)
  api.get('/dashboard/overview', authMiddleware.requireAuth, async (req, res, next) => {
    try {
      const [projects, scans, usage] = await Promise.all([
        projectService.listProjects(req.user.id),
        scanService.listScans(req.user.id, { limit: 50 }),
        usageService.getUsageSummary(req.user.id),
      ]);
      const severityBreakdown = { CRITICAL: 0, HIGH: 0, MEDIUM: 0, LOW: 0, INFORMATIONAL: 0 };
      let totalFindings = 0;
      for (const s of scans) {
        totalFindings += s.findingCount;
        for (const [k, v] of Object.entries(s.severityCounts)) {
          severityBreakdown[k] += v;
        }
      }
      return res.json({
        success: true,
        data: {
          metrics: {
            totalProjects: projects.length,
            verifiedProjects: projects.filter((p) => p.verification?.isVerified).length,
            totalScans: scans.length,
            successfulScans: scans.filter((s) => s.status === 'COMPLETED').length,
            totalFindings,
          },
          severityBreakdown,
          recentScans: scans.slice(0, 6),
          usage,
        },
      });
    } catch (err) {
      return next(err);
    }
  });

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
      eventHub,
      authService,
      projectService,
      verificationService,
      usageService,
      scanService,
      findingService,
      reportService,
    },
  };
}
