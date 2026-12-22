import { Errors } from '../lib/errors.js';

export function createFindingService({ store, audit }) {
  return {
    async listFindingsForScan(userId, scanId, filters = {}) {
      const scan = await store.scans.findByIdForUser(scanId, userId);
      if (!scan) throw Errors.notFound('Scan not found.', 'SCAN_NOT_FOUND');
      return store.findings.findManyByScanForUser(scanId, userId, filters);
    },

    async getFinding(userId, findingId) {
      const finding = await store.findings.findByIdForUser(findingId, userId);
      if (!finding) throw Errors.notFound('Finding not found.', 'FINDING_NOT_FOUND');
      return finding;
    },

    async getEvidence(userId, findingId) {
      const finding = await store.findings.findByIdForUser(findingId, userId);
      if (!finding) throw Errors.notFound('Finding not found.', 'FINDING_NOT_FOUND');
      return { findingId: finding.id, evidence: finding.evidence || [] };
    },

    async getAnalysis(userId, findingId) {
      const finding = await store.findings.findByIdForUser(findingId, userId);
      if (!finding) throw Errors.notFound('Finding not found.', 'FINDING_NOT_FOUND');
      return { findingId: finding.id, analysis: finding.aiAnalysis || null };
    },

    async updateFindingStatus(userId, findingId, status) {
      // Original raw evidence is NEVER modified when marking disputed / false positive (FR-038)
      const updated = await store.findings.updateStatusForUser(findingId, userId, status);
      if (!updated) throw Errors.notFound('Finding not found.', 'FINDING_NOT_FOUND');
      await audit?.({
        userId,
        action: 'FINDING_STATUS_UPDATED',
        resourceType: 'finding',
        resourceId: findingId,
        metadata: { status },
      });
      return updated;
    },

    async compareScans(userId, baseScanId, targetScanId) {
      const [baseScan, targetScan] = await Promise.all([
        store.scans.findByIdForUser(baseScanId, userId),
        store.scans.findByIdForUser(targetScanId, userId),
      ]);
      if (!baseScan || !targetScan) {
        throw Errors.notFound('One or both scans were not found.', 'SCAN_NOT_FOUND');
      }

      const baseMap = new Map((baseScan.findings || []).map((f) => [f.fingerprint, f]));
      const targetMap = new Map((targetScan.findings || []).map((f) => [f.fingerprint, f]));

      const added = [];
      const persisting = [];
      const resolved = [];

      for (const [fp, f] of targetMap.entries()) {
        if (baseMap.has(fp)) persisting.push(f);
        else added.push(f);
      }
      for (const [fp, f] of baseMap.entries()) {
        if (!targetMap.has(fp)) resolved.push(f);
      }

      return {
        baseScanId,
        targetScanId,
        summary: {
          addedCount: added.length,
          resolvedCount: resolved.length,
          persistingCount: persisting.length,
        },
        added,
        resolved,
        persisting,
      };
    },
  };
}
