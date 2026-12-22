import { Router } from 'express';
import { sendSuccess } from '../lib/response.js';

export function createScansRouter({ scanService, findingService, reportService, authMiddleware }) {
  const router = Router();
  router.use(authMiddleware.requireAuth);

  router.get('/', async (req, res, next) => {
    try {
      const filters = {
        projectId: typeof req.query.projectId === 'string' ? req.query.projectId : undefined,
        status: typeof req.query.status === 'string' ? req.query.status : undefined,
      };
      const scans = await scanService.listScans(req.user.id, filters);
      return sendSuccess(res, { scans });
    } catch (err) {
      return next(err);
    }
  });

  router.get('/:id', async (req, res, next) => {
    try {
      const scan = await scanService.getScan(req.user.id, req.params.id);
      return sendSuccess(res, { scan });
    } catch (err) {
      return next(err);
    }
  });

  router.post('/:id/cancel', async (req, res, next) => {
    try {
      const result = await scanService.cancelScan(req.user.id, req.params.id);
      return sendSuccess(res, result);
    } catch (err) {
      return next(err);
    }
  });

  router.post('/:id/retry', async (req, res, next) => {
    try {
      const result = await scanService.retryScan(req.user.id, req.params.id);
      return sendSuccess(res, result);
    } catch (err) {
      return next(err);
    }
  });

  // Server-Sent Events progress stream (PRD 18.3)
  router.get('/:id/events', async (req, res, next) => {
    try {
      const existingEvents = await scanService.getEvents(req.user.id, req.params.id);
      if (req.get('accept')?.includes('text/event-stream') || req.query.stream === 'true') {
        res.setHeader('Content-Type', 'text/event-stream');
        res.setHeader('Cache-Control', 'no-cache');
        res.setHeader('Connection', 'keep-alive');
        res.flushHeaders?.();

        for (const ev of existingEvents) {
          res.write(`data: ${JSON.stringify(ev)}\n\n`);
        }

        const unsubscribe = scanService.eventHub.subscribe(req.params.id, (ev) => {
          res.write(`data: ${JSON.stringify(ev)}\n\n`);
        });
        req.on('close', () => {
          unsubscribe();
          res.end();
        });
        return;
      }
      return sendSuccess(res, { events: existingEvents });
    } catch (err) {
      return next(err);
    }
  });

  if (findingService) {
    router.get('/:id/findings', async (req, res, next) => {
      try {
        const filters = {
          severity: typeof req.query.severity === 'string' ? req.query.severity.toUpperCase() : undefined,
          status: typeof req.query.status === 'string' ? req.query.status.toUpperCase() : undefined,
        };
        const findings = await findingService.listFindingsForScan(req.user.id, req.params.id, filters);
        return sendSuccess(res, { findings });
      } catch (err) {
        return next(err);
      }
    });

    router.get('/:id/compare/:otherScanId', async (req, res, next) => {
      try {
        const diff = await findingService.compareScans(req.user.id, req.params.id, req.params.otherScanId);
        return sendSuccess(res, { comparison: diff });
      } catch (err) {
        return next(err);
      }
    });
  }

  if (reportService) {
    router.get('/:id/report', async (req, res, next) => {
      try {
        const report = await reportService.buildReportData(req.user.id, req.params.id);
        return sendSuccess(res, { report });
      } catch (err) {
        return next(err);
      }
    });

    router.get('/:id/report/pdf', async (req, res, next) => {
      try {
        const { buffer, filename } = await reportService.generatePdfBuffer(req.user.id, req.params.id);
        res.setHeader('Content-Type', 'application/pdf');
        res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
        return res.status(200).send(buffer);
      } catch (err) {
        return next(err);
      }
    });
  }

  return router;
}
