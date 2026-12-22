import { redactValue } from '../lib/redactor.js';
import { normalizeHostnamePort, parseAndValidateUrlSyntax } from './ssrfGuard.js';

const RISK_TO_SEVERITY = {
  '3': 'HIGH',
  '2': 'MEDIUM',
  '1': 'LOW',
  '0': 'INFORMATIONAL',
  high: 'HIGH',
  medium: 'MEDIUM',
  low: 'LOW',
  informational: 'INFORMATIONAL',
};

const CONFIDENCE_MAP = {
  '3': 'CONFIRMED',
  '2': 'SUSPECTED',
  '1': 'POTENTIAL',
  '0': 'INFORMATIONAL',
  high: 'CONFIRMED',
  medium: 'SUSPECTED',
  low: 'POTENTIAL',
};

// Strip all application secrets when invoking external scanner processes (PRD 16.3 & 16.8)
export function buildIsolatedScannerEnv(sourceEnv = process.env) {
  const allowList = ['PATH', 'HOME', 'USER', 'TMP', 'TEMP', 'TMPDIR', 'LANG', 'LC_ALL', 'SystemRoot', 'JAVA_HOME'];
  const clean = {};
  for (const key of allowList) {
    if (sourceEnv[key] !== undefined) {
      clean[key] = sourceEnv[key];
    }
  }
  // Explicitly guarantee secrets never leak even if renamed
  delete clean.GEMINI_API_KEY;
  delete clean.SESSION_SECRET;
  delete clean.DATABASE_URL;
  return clean;
}

export function normalizeZapAlert(alert, expectedScope) {
  const urlStr = String(alert.url || '').trim();
  if (!urlStr) return null;

  let parsed;
  try {
    parsed = parseAndValidateUrlSyntax(urlStr);
  } catch {
    return null;
  }

  // Enforce exact scope boundary: drop any out-of-scope ZAP alerts
  if (expectedScope) {
    const scopeLower = expectedScope.toLowerCase().replace(/\.$/, '');
    const actualWithPort = normalizeHostnamePort(parsed);
    const inScope = scopeLower.includes(':')
      ? actualWithPort === scopeLower
      : parsed.hostname.toLowerCase() === scopeLower;
    if (!inScope) return null;
  }

  const pluginId = String(alert.pluginId || alert.alertRef || 'unknown').replace(/[^a-zA-Z0-9_-]/g, '');
  const riskKey = String(alert.riskcode ?? alert.risk ?? '0').toLowerCase();
  const confKey = String(alert.confidence ?? '1').toLowerCase();

  return {
    ruleId: `ZAP-${pluginId}`,
    title: String(alert.alert || alert.name || 'OWASP ZAP Passive Alert').slice(0, 200),
    category: 'OWASP ZAP Passive',
    severity: RISK_TO_SEVERITY[riskKey] || 'INFORMATIONAL',
    confidence: CONFIDENCE_MAP[confKey] || 'POTENTIAL',
    asset: urlStr,
    description: String(alert.desc || alert.description || 'Passive observation reported by OWASP ZAP.').slice(0, 2000),
    remediationHint: String(alert.solution || 'Review the affected HTTP response and apply relevant OWASP hardening controls.').slice(0, 2000),
    detectionMethod: 'owasp_zap_passive',
    references: alert.reference
      ? String(alert.reference).split(/\s+/).filter((r) => /^https?:\/\//.test(r)).slice(0, 5)
      : [],
    evidence: [
      {
        evidenceType: 'zap_alert',
        sourceTool: 'owasp_zap',
        evidenceData: redactValue({
          pluginId,
          cweid: alert.cweid || null,
          wascid: alert.wascid || null,
          param: alert.param || null,
          evidence: alert.evidence ? String(alert.evidence).slice(0, 500) : null,
          other: alert.other ? String(alert.other).slice(0, 500) : null,
          rawRisk: alert.risk || alert.riskcode || null,
        }),
      },
    ],
  };
}

export function createZapAdapter({ config = {}, fetchImpl = globalThis.fetch, logger } = {}) {
  const apiUrl = String(config.ZAP_API_URL || 'http://127.0.0.1:8080').replace(/\/+$/, '');
  const apiKey = config.ZAP_API_KEY || '';
  const timeoutMs = config.ZAP_TIMEOUT_MS || 45_000;
  const maxPollAttempts = config.ZAP_MAX_POLL_ATTEMPTS || 15;
  const pollDelayMs = config.ZAP_POLL_DELAY_MS ?? 500;

  async function zapCall(endpoint, params = {}) {
    const url = new URL(`${apiUrl}${endpoint}`);
    if (apiKey) url.searchParams.set('apikey', apiKey);
    for (const [k, v] of Object.entries(params)) {
      url.searchParams.set(k, String(v));
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), Math.min(timeoutMs, 10_000));
    try {
      const res = await fetchImpl(url.toString(), {
        method: 'GET',
        signal: controller.signal,
        headers: { Accept: 'application/json' },
      });
      if (!res.ok) {
        throw new Error(`ZAP API returned HTTP ${res.status}`);
      }
      return await res.json();
    } finally {
      clearTimeout(timer);
    }
  }

  return {
    async isAvailable() {
      if (!config.ZAP_ENABLED) return false;
      try {
        const ver = await zapCall('/JSON/core/view/version/');
        return Boolean(ver?.version);
      } catch {
        return false;
      }
    },

    // Passive-only scan (active scanning is explicitly disabled per PRD 14.3)
    async runPassiveScan({ targetUrl, expectedScope, onEvent = () => {} }) {
      if (!config.ZAP_ENABLED) {
        return { executed: false, reason: 'ZAP_DISABLED', findings: [] };
      }

      const available = await this.isAvailable();
      if (!available) {
        logger?.warn({ apiUrl }, 'OWASP ZAP daemon unavailable; continuing with deterministic findings only');
        return { executed: false, reason: 'ZAP_UNAVAILABLE', findings: [] };
      }

      await onEvent('ZAP_PASSIVE_STARTED', 'Running isolated OWASP ZAP passive scan (active scan disabled).');

      // Ensure active scanning is explicitly disabled
      try {
        await zapCall('/JSON/ascan/action/stopAllScans/');
      } catch {
        // Non-fatal if ascan module disabled
      }

      // Access only the authorized seed URL (no unrestricted spidering)
      await zapCall('/JSON/core/action/accessUrl/', { url: targetUrl, followRedirects: 'false' });

      // Wait briefly for passive scanner queue to drain
      for (let i = 0; i < maxPollAttempts; i += 1) {
        const queue = await zapCall('/JSON/pscan/view/recordsToScan/');
        const remaining = Number(queue?.recordsToScan ?? 0);
        if (remaining === 0) break;
        if (pollDelayMs > 0) {
          await new Promise((r) => setTimeout(r, pollDelayMs));
        }
      }

      const raw = await zapCall('/JSON/core/view/alerts/', { baseurl: targetUrl, start: 0, count: 100 });
      const alerts = Array.isArray(raw?.alerts) ? raw.alerts : [];
      const findings = [];
      for (const alert of alerts) {
        const normalized = normalizeZapAlert(alert, expectedScope);
        if (normalized) findings.push(normalized);
      }

      await onEvent('ZAP_PASSIVE_COMPLETED', `OWASP ZAP passive scan completed with ${findings.length} in-scope alert(s).`);
      return { executed: true, reason: null, findings };
    },
  };
}
