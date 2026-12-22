import { Router } from 'express';
import { sendSuccess } from '../lib/response.js';
import { updateQuotaConfigSchema, validate } from '../lib/validation.js';

export function createAdminRouter({ usageService, authMiddleware }) {
  const router = Router();
  router.use(authMiddleware.requireAdmin);

  router.get('/quotas', async (_req, res, next) => {
    try {
      const settings = await usageService.getQuotaSettings();
      return sendSuccess(res, { settings });
    } catch (err) {
      return next(err);
    }
  });

  router.patch('/quotas', validate(updateQuotaConfigSchema), async (req, res, next) => {
    try {
      const settings = await usageService.updateQuotaSettings(req.user.id, req.body);
      return sendSuccess(res, { settings });
    } catch (err) {
      return next(err);
    }
  });

  return router;
}
