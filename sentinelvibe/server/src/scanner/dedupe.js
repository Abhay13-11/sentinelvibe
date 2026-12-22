import crypto from 'node:crypto';
import { redactValue } from '../lib/redactor.js';

export function normalizeAsset(asset) {
  try {
    const u = new URL(asset);
    u.hash = '';
    const pathname = u.pathname === '/' ? '/' : u.pathname.replace(/\/+$/, '');
    return `${u.protocol}//${u.host.toLowerCase()}${pathname}${u.search}`;
  } catch {
    return String(asset || '').trim().toLowerCase();
  }
}

export function buildFingerprint(ruleId, asset) {
  const normalized = `${String(ruleId).toUpperCase()}::${normalizeAsset(asset)}`;
  return crypto.createHash('sha256').update(normalized).digest('hex').slice(0, 32);
}

export function deduplicateFindings(rawFindings) {
  const byFingerprint = new Map();

  for (const finding of rawFindings) {
    const asset = normalizeAsset(finding.asset);
    const fingerprint = buildFingerprint(finding.ruleId, asset);
    const redactedEvidence = (finding.evidence || []).map((ev) => ({
      evidenceType: ev.evidenceType,
      sourceTool: ev.sourceTool || 'custom_js_scanner',
      evidenceData: redactValue(ev.evidenceData),
    }));

    if (!byFingerprint.has(fingerprint)) {
      byFingerprint.set(fingerprint, {
        ruleId: finding.ruleId,
        fingerprint,
        title: finding.title,
        category: finding.category,
        severity: finding.severity,
        confidence: finding.confidence,
        asset,
        description: finding.description,
        remediationHint: finding.remediationHint,
        detectionMethod: finding.detectionMethod || 'deterministic_rule',
        references: finding.references || [],
        evidence: redactedEvidence,
      });
    } else {
      // Merge unique evidence entries without duplicating the finding
      const existing = byFingerprint.get(fingerprint);
      const existingKeys = new Set(existing.evidence.map((e) => JSON.stringify(e)));
      for (const ev of redactedEvidence) {
        const key = JSON.stringify(ev);
        if (!existingKeys.has(key)) {
          existing.evidence.push(ev);
          existingKeys.add(key);
        }
      }
    }
  }

  return [...byFingerprint.values()];
}
