import { EventEmitter } from 'node:events';
import { Errors } from '../lib/errors.js';
import { normalizeHostnamePort, parseAndValidateUrlSyntax } from '../scanner/ssrfGuard.js';

export function createScanEventHub() {
  const emitter = new EventEmitter();
  emitter.setMaxListeners(100);
  return {
    publish(scanId, event) {
      emitter.emit(`scan:${scanId}`, event);
    },
    subscribe(scanId, listener) {
      const channel = `scan:${scanId}`;
      emitter.on(channel, listener);
      return () => emitter.off(channel, listener);
    },
  };
}

export function createScanService({
  store,
  config,
  verificationService,
  usageService,
  eventHub = createScanEventHub(),
  audit,
}) {
  // Simple per-user lock to prevent parallel race conditions bypassing quota/concurrency limits (FR-057)
  const pendingUserLocks = new Map();

  async function withUserLock(userId, fn) {
    const prev = pendingUserLocks.get(userId) || Promise.resolve();
    let release;
    const current = new Promise((resolve) => {
      release = resolve;
    });
    pendingUserLocks.set(userId, prev.then(() => current));
    await prev;
    try {
      return await fn();
    } finally {
      release();
      if (pendingUserLocks.get(userId) === current) {
        pendingUserLocks.delete(userId);
      }
    }
  }

  return {
    eventHub,

    async createScan(user, projectId, { targetUrl, scanProfile = 'passive_safe', aiEnabled = false } = {}) {
      return withUserLock(user.id, async () => {
        const project = await store.projects.findByIdForUser(projectId, user.id);
        if (!project) throw Errors.notFound('Project not found.', 'PROJECT_NOT_FOUND');

        const defaultScheme = config.ALLOW_LOCAL_TEST_TARGETS && config.NODE_ENV !== 'production' ? 'http' : 'https';
        const resolvedUrl = targetUrl || `${defaultScheme}://${project.primaryDomain}/`;
        const parsed = parseAndValidateUrlSyntax(resolvedUrl);
        const actualScope = normalizeHostnamePort(parsed);
        const expectedScope = project.primaryDomain.toLowerCase();

        const scopeMatches = expectedScope.includes(':')
          ? actualScope === expectedScope
          : parsed.hostname.toLowerCase() === expectedScope;
        if (!scopeMatches) {
          throw Errors.forbidden(
            `Target URL host "${actualScope}" does not match verified project domain "${project.primaryDomain}".`,
            'OUT_OF_SCOPE'
          );
        }

        // Domain ownership must be verified & non-revoked
        await verificationService.assertAuthorizedForScan(project.id, project.primaryDomain);

        // Enforce quota and concurrency limits
        await usageService.checkCanStartScan(user.id);

        // Respect PRD 16.8: AI runs only when user has explicitly consented
        const effectiveAiEnabled = Boolean(aiEnabled && user.aiConsentGranted);

        const { scan, job } = await store.scans.createWithJobAndUsage({
          scanData: {
            projectId: project.id,
            userId: user.id,
            targetUrl: parsed.toString(),
            status: 'QUEUED',
            scanProfile,
            aiEnabled: effectiveAiEnabled,
          },
          jobData: {
            status: 'PENDING',
            maxAttempts: config.SCAN_MAX_RETRIES || 2,
          },
          usageData: {
            userId: user.id,
            usageType: 'SCAN_QUOTA_CONSUMED',
            quantity: 1,
          },
          eventData: {
            stage: 'SCAN_CREATED',
            message: 'Scan queued and awaiting background worker.',
            data: { scanProfile, aiEnabled: effectiveAiEnabled },
          },
        });

        await store.usage.create({
          userId: user.id,
          scanId: scan.id,
          usageType: 'SCAN_ATTEMPT',
          quantity: 1,
        });

        await audit?.({
          userId: user.id,
          action: 'SCAN_CREATED',
          resourceType: 'scan',
          resourceId: scan.id,
          metadata: { projectId: project.id, targetUrl: scan.targetUrl, aiEnabled: effectiveAiEnabled },
        });

        eventHub.publish(scan.id, {
          stage: 'SCAN_CREATED',
          message: 'Scan queued and awaiting background worker.',
          createdAt: scan.createdAt,
        });

        return {
          scanId: scan.id,
          jobId: job.id,
          status: scan.status,
          targetUrl: scan.targetUrl,
          aiEnabled: effectiveAiEnabled,
          aiSkippedReason: aiEnabled && !user.aiConsentGranted ? 'AI_CONSENT_REQUIRED' : null,
        };
      });
    },

    async listScans(userId, filters = {}) {
      const scans = await store.scans.findManyByUser(userId, filters);
      return scans.map((s) => {
        const counts = { CRITICAL: 0, HIGH: 0, MEDIUM: 0, LOW: 0, INFORMATIONAL: 0 };
        for (const f of s.findings || []) {
          if (counts[f.severity] !== undefined) counts[f.severity] += 1;
        }
        return {
          id: s.id,
          projectId: s.projectId,
          project: s.project,
          targetUrl: s.targetUrl,
          status: s.status,
          scanProfile: s.scanProfile,
          aiEnabled: s.aiEnabled,
          startedAt: s.startedAt,
          completedAt: s.completedAt,
          failureStage: s.failureStage,
          failureReason: s.failureReason,
          findingCount: s.findings?.length || 0,
          severityCounts: counts,
          createdAt: s.createdAt,
        };
      });
    },

    async getScan(userId, scanId) {
      const scan = await store.scans.findByIdForUser(scanId, userId);
      if (!scan) throw Errors.notFound('Scan not found.', 'SCAN_NOT_FOUND');
      return scan;
    },

    async cancelScan(userId, scanId) {
      const scan = await store.scans.findByIdForUser(scanId, userId);
      if (!scan) throw Errors.notFound('Scan not found.', 'SCAN_NOT_FOUND');
      if (['COMPLETED', 'FAILED', 'CANCELLED'].includes(scan.status)) {
        throw Errors.badRequest(`Scan in status ${scan.status} cannot be cancelled.`, 'SCAN_NOT_CANCELLABLE');
      }

      const isQueued = scan.status === 'QUEUED';
      await store.scans.update(scan.id, {
        cancelRequested: true,
        ...(isQueued ? { status: 'CANCELLED', completedAt: new Date() } : {}),
      });
      if (isQueued && scan.job) {
        await store.jobs.update(scan.job.id, { status: 'CANCELLED', lockedAt: null, lockedBy: null, leaseUntil: null });
        await usageService.refundQuotaForInfraFailure(scan.id);
      }
      const ev = await store.scans.addEvent(
        scan.id,
        'SCAN_CANCELLED',
        isQueued ? 'Scan cancelled before execution.' : 'Cancellation requested; worker will stop safely.'
      );
      eventHub.publish(scan.id, ev);
      await audit?.({
        userId,
        action: 'SCAN_CANCELLED',
        resourceType: 'scan',
        resourceId: scan.id,
      });
      return { scanId: scan.id, status: isQueued ? 'CANCELLED' : scan.status, cancelRequested: true };
    },

    async retryScan(userId, scanId) {
      const scan = await store.scans.findByIdForUser(scanId, userId);
      if (!scan) throw Errors.notFound('Scan not found.', 'SCAN_NOT_FOUND');
      if (!['FAILED', 'CANCELLED'].includes(scan.status)) {
        throw Errors.badRequest('Only failed or cancelled scans can be retried.', 'SCAN_NOT_RETRYABLE');
      }
      await verificationService.assertAuthorizedForScan(scan.projectId, scan.project.primaryDomain);

      await store.scans.update(scan.id, {
        status: 'QUEUED',
        cancelRequested: false,
        failureStage: null,
        failureReason: null,
        completedAt: null,
      });
      if (scan.job) {
        await store.jobs.update(scan.job.id, {
          status: 'PENDING',
          attempts: 0,
          lockedAt: null,
          lockedBy: null,
          leaseUntil: null,
          availableAt: new Date(),
          lastError: null,
        });
      }
      const ev = await store.scans.addEvent(scan.id, 'SCAN_RETRY_QUEUED', 'Scan re-queued for execution.');
      eventHub.publish(scan.id, ev);
      return { scanId: scan.id, status: 'QUEUED' };
    },

    async getEvents(userId, scanId) {
      const scan = await store.scans.findByIdForUser(scanId, userId);
      if (!scan) throw Errors.notFound('Scan not found.', 'SCAN_NOT_FOUND');
      return store.scans.getEvents(scanId);
    },
  };
}
