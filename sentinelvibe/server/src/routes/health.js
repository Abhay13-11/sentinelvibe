import { Router } from 'express';
import { sendSuccess } from '../lib/response.js';

export function createHealthRouter({ store, config }) {
  const router = Router();
  router.get('/', (_req, res) => {
    return sendSuccess(res, {
      status: 'ok',
      service: 'sentinelvibe-api',
      store: store.type,
      profile: config.ALLOWED_SCAN_PROFILE,
      timestamp: new Date().toISOString(),
    });
  });
  return router;
}
