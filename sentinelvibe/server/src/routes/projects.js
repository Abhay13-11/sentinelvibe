import { Router } from 'express';
import { sendSuccess } from '../lib/response.js';
import {
  createProjectSchema,
  createScanSchema,
  startVerificationSchema,
  validate,
} from '../lib/validation.js';

export function createProjectsRouter({
  projectService,
  verificationService,
  scanService,
  authMiddleware,
  rateLimiters,
}) {
  const router = Router();
  router.use(authMiddleware.requireAuth);

  router.post('/', validate(createProjectSchema), async (req, res, next) => {
    try {
      const project = await projectService.createProject(req.user.id, req.body);
      return sendSuccess(res, { project }, 201);
    } catch (err) {
      return next(err);
    }
  });

  router.get('/', async (req, res, next) => {
    try {
      const projects = await projectService.listProjects(req.user.id);
      return sendSuccess(res, { projects });
    } catch (err) {
      return next(err);
    }
  });

  router.get('/:id', async (req, res, next) => {
    try {
      const project = await projectService.getProject(req.user.id, req.params.id);
      return sendSuccess(res, { project });
    } catch (err) {
      return next(err);
    }
  });

  router.delete('/:id', async (req, res, next) => {
    try {
      const result = await projectService.deleteProject(req.user.id, req.params.id);
      return sendSuccess(res, result);
    } catch (err) {
      return next(err);
    }
  });

  if (verificationService) {
    router.post('/:id/verify', validate(startVerificationSchema), async (req, res, next) => {
      try {
        const challenge = await verificationService.startVerification(req.user.id, req.params.id, req.body);
        return sendSuccess(res, challenge, 201);
      } catch (err) {
        return next(err);
      }
    });

    router.get('/:id/verify/status', async (req, res, next) => {
      try {
        const status = await verificationService.getStatus(req.user.id, req.params.id);
        return sendSuccess(res, status);
      } catch (err) {
        return next(err);
      }
    });

    router.post('/:id/verify/complete', async (req, res, next) => {
      try {
        const token = typeof req.body?.token === 'string' ? req.body.token : undefined;
        const result = await verificationService.completeVerification(req.user.id, req.params.id, { token });
        return sendSuccess(res, result);
      } catch (err) {
        return next(err);
      }
    });

    router.post('/:id/verify/revoke', async (req, res, next) => {
      try {
        const result = await verificationService.revokeVerification(req.user.id, req.params.id);
        return sendSuccess(res, result);
      } catch (err) {
        return next(err);
      }
    });
  }

  if (scanService) {
    router.post('/:id/scans', rateLimiters.scan, validate(createScanSchema), async (req, res, next) => {
      try {
        const result = await scanService.createScan(req.user, req.params.id, req.body);
        return sendSuccess(res, result, 202);
      } catch (err) {
        return next(err);
      }
    });
  }

  return router;
}
