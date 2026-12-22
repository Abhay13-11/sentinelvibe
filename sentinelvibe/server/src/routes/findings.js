import { Router } from 'express';
import { sendSuccess } from '../lib/response.js';
import { updateFindingStatusSchema, validate } from '../lib/validation.js';

export function createFindingsRouter({ findingService, authMiddleware }) {
  const router = Router();
  router.use(authMiddleware.requireAuth);

  router.get('/:id', async (req, res, next) => {
    try {
      const finding = await findingService.getFinding(req.user.id, req.params.id);
      return sendSuccess(res, { finding });
    } catch (err) {
      return next(err);
    }
  });

  router.patch('/:id/status', validate(updateFindingStatusSchema), async (req, res, next) => {
    try {
      const finding = await findingService.updateFindingStatus(req.user.id, req.params.id, req.body.status);
      return sendSuccess(res, { finding });
    } catch (err) {
      return next(err);
    }
  });

  router.get('/:id/evidence', async (req, res, next) => {
    try {
      const result = await findingService.getEvidence(req.user.id, req.params.id);
      return sendSuccess(res, result);
    } catch (err) {
      return next(err);
    }
  });

  router.get('/:id/analysis', async (req, res, next) => {
    try {
      const result = await findingService.getAnalysis(req.user.id, req.params.id);
      return sendSuccess(res, result);
    } catch (err) {
      return next(err);
    }
  });

  return router;
}
