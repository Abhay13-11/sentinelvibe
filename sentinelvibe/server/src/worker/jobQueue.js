export function createJobProcessor({
  store,
  config,
  scannerEngine,
  verificationService,
  analysisService = null,
  usageService = null,
  eventHub = null,
  logger,
}) {
  async function emit(scanId, stage, message, data = null) {
    const ev = await store.scans.addEvent(scanId, stage, message, data);
    eventHub?.publish(scanId, ev);
    return ev;
  }

  async function processOneJob({ workerId = config.SCAN_WORKER_ID || 'worker-1' } = {}) {
    const job = await store.jobs.claimNextJob({
      workerId,
      leaseMs: config.SCAN_LEASE_MS || 120_000,
    });
    if (!job) return null;

    const scan = await store.scans.findById(job.scanId);
    if (!scan || scan.cancelRequested || scan.status === 'CANCELLED') {
      await store.jobs.update(job.id, { status: 'CANCELLED', lockedAt: null, lockedBy: null, leaseUntil: null });
      if (scan && scan.status !== 'CANCELLED') {
        await store.scans.update(scan.id, { status: 'CANCELLED', completedAt: new Date() });
      }
      return { jobId: job.id, scanId: job.scanId, status: 'CANCELLED' };
    }

    try {
      await store.jobs.update(job.id, { status: 'PROCESSING' });
      await store.scans.update(scan.id, { status: 'VALIDATING', startedAt: scan.startedAt || new Date() });

      // Re-verify domain ownership at execution time (PRD 16.2)
      await verificationService.assertAuthorizedForScan(scan.projectId, scan.project.primaryDomain);

      await store.scans.update(scan.id, { status: 'RUNNING' });

      const result = await scannerEngine.runScan({
        targetUrl: scan.targetUrl,
        expectedScope: scan.project.primaryDomain,
        allowLocalTestTargets: config.ALLOW_LOCAL_TEST_TARGETS,
        nodeEnv: config.NODE_ENV,
        onEvent: (stage, message, data) => emit(scan.id, stage, message, data),
      });

      // Check cancellation after scanning
      const latestScan = await store.scans.findById(scan.id);
      if (latestScan?.cancelRequested) {
        await store.scans.update(scan.id, { status: 'CANCELLED', completedAt: new Date() });
        await store.jobs.update(job.id, { status: 'CANCELLED', lockedAt: null, lockedBy: null, leaseUntil: null });
        return { jobId: job.id, scanId: scan.id, status: 'CANCELLED' };
      }

      // Persist raw deterministic findings & independent evidence first (PRD 15.2, FR-035)
      const persistedFindings = [];
      for (const finding of result.findings) {
        const saved = await store.findings.upsertWithEvidence(
          {
            scanId: scan.id,
            ruleId: finding.ruleId,
            fingerprint: finding.fingerprint,
            title: finding.title,
            category: finding.category,
            severity: finding.severity,
            confidence: finding.confidence,
            asset: finding.asset,
            description: finding.description,
            remediationHint: finding.remediationHint,
            detectionMethod: finding.detectionMethod,
            references: finding.references || [],
          },
          finding.evidence || []
        );
        persistedFindings.push(saved);
      }

      // Optional AI analysis (never modifies raw findings or evidence; failures do NOT fail the scan)
      if (scan.aiEnabled && scan.user?.aiConsentGranted && analysisService && persistedFindings.length > 0) {
        await store.scans.update(scan.id, { status: 'ANALYZING' });
        await emit(scan.id, 'AI_ANALYSIS_STARTED', `Requesting advisory AI explanations for ${persistedFindings.length} finding(s).`);
        try {
          await analysisService.analyzeScanFindings(persistedFindings, { user: scan.user });
        } catch (aiErr) {
          logger?.warn({ scanId: scan.id, err: aiErr?.message }, 'AI analysis degraded; preserving raw findings');
          await emit(scan.id, 'AI_ANALYSIS_DEGRADED', 'AI analysis unavailable; deterministic findings and remediation hints preserved.');
        }
      }

      await store.scans.update(scan.id, {
        status: 'COMPLETED',
        completedAt: new Date(),
        metadata: result.metadata,
      });
      await store.jobs.update(job.id, {
        status: 'COMPLETED',
        lockedAt: null,
        lockedBy: null,
        leaseUntil: null,
      });
      await store.usage.create({
        userId: scan.userId,
        scanId: scan.id,
        usageType: 'SCAN_COMPLETED',
        quantity: 1,
      });
      await emit(scan.id, 'SCAN_COMPLETED', `Scan completed with ${persistedFindings.length} finding(s).`, {
        findingCount: persistedFindings.length,
      });

      return { jobId: job.id, scanId: scan.id, status: 'COMPLETED', findingCount: persistedFindings.length };
    } catch (err) {
      const safeReason = err?.isOperational ? err.message : 'Scan could not be completed due to an internal error.';
      const stage = err?.code?.startsWith('DOMAIN_') || err?.code?.startsWith('SSRF_') ? 'VALIDATION_FAILED' : 'SCANNER_FAILED';
      const canRetry = stage === 'SCANNER_FAILED' && job.attempts < job.maxAttempts;

      logger?.warn({ scanId: scan.id, jobId: job.id, stage, code: err?.code }, 'Scan job failed');

      if (canRetry) {
        const backoffMs = Math.min(30_000, 1000 * 2 ** job.attempts);
        await store.jobs.update(job.id, {
          status: 'PENDING',
          lockedAt: null,
          lockedBy: null,
          leaseUntil: null,
          availableAt: new Date(Date.now() + backoffMs),
          lastError: safeReason,
        });
        await emit(scan.id, 'SCAN_RETRY_SCHEDULED', 'Temporary scan error; retrying automatically.');
        return { jobId: job.id, scanId: scan.id, status: 'RETRYING' };
      }

      await store.scans.update(scan.id, {
        status: 'FAILED',
        failureStage: stage,
        failureReason: safeReason,
        completedAt: new Date(),
      });
      await store.jobs.update(job.id, {
        status: 'FAILED',
        lockedAt: null,
        lockedBy: null,
        leaseUntil: null,
        lastError: safeReason,
      });
      await store.usage.create({
        userId: scan.userId,
        scanId: scan.id,
        usageType: 'SCAN_FAILED',
        quantity: 1,
      });
      // Do not charge quota for infrastructure failures (PRD 9.3)
      if (!err?.isOperational && usageService) {
        await usageService.refundQuotaForInfraFailure(scan.id);
      }
      await emit(scan.id, 'SCAN_FAILED', safeReason, { stage });
      return { jobId: job.id, scanId: scan.id, status: 'FAILED', stage, reason: safeReason };
    }
  }

  return {
    processOneJob,
    recoverStaleJobs: () => store.jobs.recoverStaleJobs(new Date()),
  };
}
