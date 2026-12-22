import http from 'node:http';
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { buildIsolatedScannerEnv, createZapAdapter, normalizeZapAlert } from '../src/scanner/zapAdapter.js';
import { deduplicateFindings } from '../src/scanner/dedupe.js';

describe('Phase 3: OWASP ZAP Passive Integration & Isolation', () => {
  let mockZapServer;
  let mockZapPort;
  let calledPaths = [];

  beforeAll(async () => {
    mockZapServer = http.createServer((req, res) => {
      const url = new URL(req.url, 'http://127.0.0.1');
      calledPaths.push(url.pathname);
      res.writeHead(200, { 'Content-Type': 'application/json' });

      if (url.pathname === '/JSON/core/view/version/') {
        res.end(JSON.stringify({ version: '2.16.0' }));
        return;
      }
      if (url.pathname === '/JSON/ascan/action/stopAllScans/') {
        res.end(JSON.stringify({ Result: 'OK' }));
        return;
      }
      if (url.pathname === '/JSON/core/action/accessUrl/') {
        res.end(JSON.stringify({ Result: 'OK' }));
        return;
      }
      if (url.pathname === '/JSON/pscan/view/recordsToScan/') {
        res.end(JSON.stringify({ recordsToScan: '0' }));
        return;
      }
      if (url.pathname === '/JSON/core/view/alerts/') {
        res.end(
          JSON.stringify({
            alerts: [
              {
                pluginId: '10038',
                alert: 'Content Security Policy (CSP) Header Not Set',
                riskcode: '2',
                confidence: '3',
                cweid: '693',
                url: 'https://app.example.com/',
                desc: 'CSP is not configured.',
                solution: 'Configure Content-Security-Policy.',
                evidence: 'api_key=RAW_ZAP_SECRET_SHOULD_REDACT',
                reference: 'https://owasp.org/www-project-secure-headers/',
              },
              {
                // Duplicate alert on same normalized URL
                pluginId: '10038',
                alert: 'Content Security Policy (CSP) Header Not Set',
                riskcode: '2',
                confidence: '3',
                url: 'https://app.example.com/#dup',
                evidence: 'api_key=RAW_ZAP_SECRET_SHOULD_REDACT',
              },
              {
                // Out-of-scope alert MUST be dropped
                pluginId: '10099',
                alert: 'Third-party CDN Alert',
                riskcode: '1',
                confidence: '2',
                url: 'https://other-domain.example.net/script.js',
              },
            ],
          })
        );
        return;
      }
      res.end(JSON.stringify({}));
    });
    await new Promise((r) => mockZapServer.listen(0, '127.0.0.1', r));
    mockZapPort = mockZapServer.address().port;
  });

  afterAll(async () => {
    await new Promise((r) => mockZapServer.close(r));
  });

  it('strips GEMINI_API_KEY, SESSION_SECRET, and DATABASE_URL from isolated scanner env', () => {
    const clean = buildIsolatedScannerEnv({
      PATH: '/usr/bin',
      HOME: '/home/scanner',
      GEMINI_API_KEY: 'AIzaSecretShouldNeverLeak',
      SESSION_SECRET: 'super-secret',
      DATABASE_URL: 'postgres://secret',
    });
    expect(clean.PATH).toBe('/usr/bin');
    expect(clean.GEMINI_API_KEY).toBeUndefined();
    expect(clean.SESSION_SECRET).toBeUndefined();
    expect(clean.DATABASE_URL).toBeUndefined();
  });

  it('executes passive-only ZAP scan, drops out-of-scope alerts, redacts evidence, and deduplicates', async () => {
    calledPaths = [];
    const adapter = createZapAdapter({
      config: {
        ZAP_ENABLED: true,
        ZAP_API_URL: `http://127.0.0.1:${mockZapPort}`,
        ZAP_API_KEY: 'local-test-key',
        ZAP_POLL_DELAY_MS: 0,
      },
    });

    const result = await adapter.runPassiveScan({
      targetUrl: 'https://app.example.com/',
      expectedScope: 'app.example.com',
    });

    expect(result.executed).toBe(true);
    // Active scan start endpoint MUST NEVER be invoked
    expect(calledPaths.some((p) => p.includes('/ascan/action/scan'))).toBe(false);
    // Out-of-scope alert dropped -> 2 in-scope before dedupe
    expect(result.findings).toHaveLength(2);
    // Evidence secret redacted
    expect(JSON.stringify(result.findings)).not.toContain('RAW_ZAP_SECRET_SHOULD_REDACT');
    // Deduplication collapses duplicate ZAP pluginId + asset
    const deduped = deduplicateFindings(result.findings);
    expect(deduped).toHaveLength(1);
    expect(deduped[0].ruleId).toBe('ZAP-10038');
    expect(deduped[0].severity).toBe('MEDIUM');
    expect(deduped[0].confidence).toBe('CONFIRMED');
  });

  it('fails gracefully when ZAP is disabled or unreachable', async () => {
    const disabled = createZapAdapter({ config: { ZAP_ENABLED: false } });
    expect(await disabled.runPassiveScan({ targetUrl: 'https://app.example.com/' })).toEqual({
      executed: false,
      reason: 'ZAP_DISABLED',
      findings: [],
    });

    const offline = createZapAdapter({
      config: { ZAP_ENABLED: true, ZAP_API_URL: 'http://127.0.0.1:1', ZAP_TIMEOUT_MS: 1000 },
    });
    const res = await offline.runPassiveScan({ targetUrl: 'https://app.example.com/' });
    expect(res.executed).toBe(false);
    expect(res.reason).toBe('ZAP_UNAVAILABLE');
    expect(res.findings).toEqual([]);
  });

  it('rejects out-of-scope or malformed ZAP alerts during normalization', () => {
    expect(normalizeZapAlert({ url: 'javascript:alert(1)', pluginId: '1' }, 'app.example.com')).toBeNull();
    expect(normalizeZapAlert({ url: 'https://evil.example.com/', pluginId: '1' }, 'app.example.com')).toBeNull();
  });
});
