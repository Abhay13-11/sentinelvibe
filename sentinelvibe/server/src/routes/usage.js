import { Router } from 'express';
import { sendSuccess } from '../lib/response.js';

export function createUsageRouter({ usageService, authMiddleware }) {
  const router = Router();
  router.use(authMiddleware.requireAuth);

  router.get('/', async (req, res, next) => {
    try {
      const usage = await usageService.getUsageSummary(req.user.id);
      return sendSuccess(res, { usage });
    } catch (err) {
      return next(err);
    }
  });

  router.get('/history', async (req, res, next) => {
    try {
      const history = await usageService.getUsageHistory(req.user.id);
      return sendSuccess(res, { history });
    } catch (err) {
      return next(err);
    }
  });

  return router;
}
