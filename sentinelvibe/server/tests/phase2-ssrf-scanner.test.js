import http from 'node:http';
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { isBlockedIp, validateTargetUrl } from '../src/scanner/ssrfGuard.js';
import { evaluateSecurityHeaders } from '../src/scanner/rules/headers.js';
import { evaluateCookies } from '../src/scanner/rules/cookies.js';
import { evaluateCors } from '../src/scanner/rules/cors.js';
import { evaluateTls } from '../src/scanner/rules/tls.js';
import { deduplicateFindings } from '../src/scanner/dedupe.js';
import { createScannerEngine } from '../src/scanner/engine.js';
import { createMemoryStore } from '../src/repositories/memoryStore.js';
import { loadEnv } from '../src/config/env.js';
import { createVerificationService } from '../src/services/verificationService.js';
import { createUsageService } from '../src/services/usageService.js';
import { createScanService } from '../src/services/scanService.js';
import { createJobProcessor } from '../src/worker/jobQueue.js';

describe('Phase 2: SSRF Guard Regression Suite (PRD 16.1)', () => {
  const blockedUrls = [
    'file:///etc/passwd',
    'ftp://example.com/file',
    'javascript:alert(1)',
    'https://user:pass@example.com/',
    'http://localhost/',
    'http://sub.localhost/',
    'http://printer.local/',
    'http://metadata.google.internal/computeMetadata/v1/',
    'http://127.0.0.1/',
    'http://127.0.0.5:8080/',
    'http://10.0.0.1/',
    'http://172.16.5.4/',
    'http://192.168.1.1/',
    'http://169.254.169.254/latest/meta-data/',
    'http://100.100.100.200/latest/meta-data/',
    'http://0.0.0.0/',
    'http://[::1]/',
    'http://[::]/',
    'http://[::ffff:127.0.0.1]/',
    'http://[::ffff:169.254.169.254]/',
    'http://[fc00::1]/',
    'http://[fe80::1]/',
    'http://0177.0.0.1/',
    'http://2130706433/',
    'http://0x7f000001/',
    'http://127.1/',
  ];

  for (const url of blockedUrls) {
    it(`blocks unsafe target URL: ${url}`, async () => {
      await expect(validateTargetUrl(url, { allowLocalTestTargets: false })).rejects.toThrow();
    });
  }

  it('rejects DNS names that resolve to private or mixed public+private IPs', async () => {
    const privateResolver = async () => [{ address: '10.10.0.5', family: 4 }];
    await expect(validateTargetUrl('https://evil.example', { resolver: privateResolver })).rejects.toThrow(/blocked/i);

    const mixedResolver = async () => [
      { address: '93.184.216.34', family: 4 },
      { address: '169.254.169.254', family: 4 },
    ];
    await expect(validateTargetUrl('https://rebind.example', { resolver: mixedResolver })).rejects.toThrow(/blocked/i);
  });

  it('blocks allowLocalTestTargets bypass when NODE_ENV=production', async () => {
    await expect(
      validateTargetUrl('http://127.0.0.1:3000/', {
        allowLocalTestTargets: true,
        nodeEnv: 'production',
      })
    ).rejects.toThrow(/blocked/i);
  });

  it('allows valid public IPs and enforces exact hostname scope', async () => {
    expect(isBlockedIp('93.184.216.34').blocked).toBe(false);
    const ok = await validateTargetUrl('https://app.example.com/login', {
      expectedScope: 'app.example.com',
      resolver: async () => [{ address: '93.184.216.34', family: 4 }],
    });
    expect(ok.pinnedIp).toBe('93.184.216.34');

    // Subdomain must NOT match exact scope
    await expect(
      validateTargetUrl('https://admin.app.example.com/', {
        expectedScope: 'app.example.com',
        resolver: async () => [{ address: '93.184.216.34', family: 4 }],
      })
    ).rejects.toThrow(/outside the authorized project scope/i);
  });
});

describe('Phase 2: Deterministic Rules & False Positive Prevention', () => {
  it('classifies wildcard CORS without credentials as INFORMATIONAL, not exploitable HIGH', () => {
    const wildcardPublic = evaluateCors({
      url: 'https://cdn.example.com/',
      probeOrigin: 'https://attacker.invalid',
      getResponse: { headers: { 'access-control-allow-origin': '*' } },
    });
    expect(wildcardPublic).toHaveLength(1);
    expect(wildcardPublic[0].severity).toBe('INFORMATIONAL');

    const reflectedCreds = evaluateCors({
      url: 'https://api.example.com/',
      probeOrigin: 'https://attacker.invalid',
      getResponse: {
        headers: {
          'access-control-allow-origin': 'https://attacker.invalid',
          'access-control-allow-credentials': 'true',
        },
      },
    });
    expect(reflectedCreds).toHaveLength(1);
    expect(reflectedCreds[0].severity).toBe('HIGH');
    expect(reflectedCreds[0].ruleId).toBe('CORS-001');
  });

  it('detects missing cookie flags and redacts raw cookie values', () => {
    const findings = evaluateCookies({
      finalUrl: 'https://app.example.com/',
      setCookies: ['session_id=SUPER_SECRET_RAW_TOKEN_VALUE; Path=/'],
    });
    expect(findings.length).toBeGreaterThanOrEqual(3);
    const serialized = JSON.stringify(findings);
    expect(serialized).not.toContain('SUPER_SECRET_RAW_TOKEN_VALUE');
    expect(serialized).toContain('session_id=[REDACTED]');
  });

  it('detects expired TLS certificate, hostname mismatch, and deprecated TLS protocol', () => {
    const expired = evaluateTls('https://old.example.com/', {
      supported: true,
      authorized: false,
      authorizationError: 'ERR_TLS_CERT_ALTNAME_INVALID',
      protocol: 'TLSv1.0',
      validTo: '2020-01-01T00:00:00Z',
    });
    const ruleIds = expired.map((f) => f.ruleId);
    expect(ruleIds).toContain('TLS-002');
    expect(ruleIds).toContain('TLS-005');
    expect(ruleIds).toContain('TLS-004');
  });

  it('deduplicates repeated findings with identical ruleId and normalized asset', () => {
    const a = evaluateSecurityHeaders({
      finalUrl: 'https://app.example.com/',
      statusCode: 200,
      headers: {},
    });
    const b = evaluateSecurityHeaders({
      finalUrl: 'https://app.example.com/#section',
      statusCode: 200,
      headers: {},
    });
    const deduped = deduplicateFindings([...a, ...b]);
    expect(deduped.length).toBe(a.length);
  });
});

describe('Phase 2: Live Local Test App Scan, Verification & Worker Lifecycle', () => {
  let vulnerableServer;
  let hardenedServer;
  let redirectToMetadataServer;
  let vulnPort;
  let hardPort;
  let redirPort;

  beforeAll(async () => {
    // 1. Intentionally misconfigured local test app
    vulnerableServer = http.createServer((req, res) => {
      if (req.url === '/.env') {
        res.writeHead(200, { 'Content-Type': 'text/plain' });
        res.end('SECRET_KEY=do_not_expose_this_raw_value_12345\nDATABASE_URL=postgres://user:pass@db/app\n');
        return;
      }
      if (req.url === '/.well-known/sentinelvibe-verify.txt') {
        res.writeHead(200, { 'Content-Type': 'text/plain' });
        res.end('placeholder');
        return;
      }
      const origin = req.headers.origin;
      if (origin) {
        res.setHeader('Access-Control-Allow-Origin', origin);
        res.setHeader('Access-Control-Allow-Credentials', 'true');
      }
      res.setHeader('X-Powered-By', 'Express 4.21');
      res.setHeader('Set-Cookie', 'sv_test_session=RAW_LOCAL_COOKIE_SECRET_999; Path=/');
      res.writeHead(200, { 'Content-Type': 'text/html' });
      res.end('<html><head><title>Index of /</title></head><body><h1>Index of /</h1></body></html>');
    });

    // 2. Hardened local test app (minimal false positives)
    hardenedServer = http.createServer((_req, res) => {
      res.setHeader('Content-Security-Policy', "default-src 'self'; frame-ancestors 'none'");
      res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
      res.setHeader('Permissions-Policy', 'camera=(), microphone=()');
      res.setHeader('X-Frame-Options', 'DENY');
      res.setHeader('Set-Cookie', 'sv_ok=val; Secure; HttpOnly; SameSite=Strict; Path=/');
      res.writeHead(200, { 'Content-Type': 'text/html' });
      res.end('<html><body>OK</body></html>');
    });

    // 3. Server attempting SSRF redirect to cloud metadata
    redirectToMetadataServer = http.createServer((_req, res) => {
      res.writeHead(302, { Location: 'http://169.254.169.254/latest/meta-data/' });
      res.end();
    });

    await Promise.all([
      new Promise((r) => vulnerableServer.listen(0, '127.0.0.1', r)),
      new Promise((r) => hardenedServer.listen(0, '127.0.0.1', r)),
      new Promise((r) => redirectToMetadataServer.listen(0, '127.0.0.1', r)),
    ]);
    vulnPort = vulnerableServer.address().port;
    hardPort = hardenedServer.address().port;
    redirPort = redirectToMetadataServer.address().port;
  });

  afterAll(async () => {
    await Promise.all([
      new Promise((r) => vulnerableServer.close(r)),
      new Promise((r) => hardenedServer.close(r)),
      new Promise((r) => redirectToMetadataServer.close(r)),
    ]);
  });

  it('scans the misconfigured local app accurately, redacts secrets, and blocks SSRF redirects', async () => {
    const engine = createScannerEngine({ config: { SCAN_TIMEOUT_MS: 10000 } });
    const result = await engine.runScan({
      targetUrl: `http://127.0.0.1:${vulnPort}/`,
      expectedScope: `127.0.0.1:${vulnPort}`,
      allowLocalTestTargets: true,
      nodeEnv: 'test',
    });

    const ruleIds = result.findings.map((f) => f.ruleId);
    expect(ruleIds).toContain('HTTP-HDR-001'); // Missing CSP
    expect(ruleIds).toContain('HTTP-HDR-003'); // Missing XCTO
    expect(ruleIds).toContain('HTTP-HDR-006'); // Missing frame protection
    expect(ruleIds).toContain('HTTP-HDR-008'); // X-Powered-By
    expect(ruleIds).toContain('COOKIE-001');   // Missing Secure
    expect(ruleIds).toContain('COOKIE-002');   // Missing HttpOnly
    expect(ruleIds).toContain('CORS-001');     // Reflected origin + creds
    expect(ruleIds).toContain('EXP-001');      // Exposed /.env
    expect(ruleIds).toContain('EXP-004');      // Directory listing

    // Confirm raw secret values were redacted from stored evidence
    const dump = JSON.stringify(result.findings);
    expect(dump).not.toContain('do_not_expose_this_raw_value_12345');
    expect(dump).not.toContain('RAW_LOCAL_COOKIE_SECRET_999');

    // Hardened app should report far fewer findings (only plaintext HTTP in local test)
    const cleanResult = await engine.runScan({
      targetUrl: `http://127.0.0.1:${hardPort}/`,
      expectedScope: `127.0.0.1:${hardPort}`,
      allowLocalTestTargets: true,
      nodeEnv: 'test',
    });
    expect(cleanResult.findings.map((f) => f.ruleId)).toEqual(['HTTP-TLS-000']);

    // Redirect to cloud metadata must be blocked!
    await expect(
      engine.runScan({
        targetUrl: `http://127.0.0.1:${redirPort}/`,
        expectedScope: `127.0.0.1:${redirPort}`,
        allowLocalTestTargets: true,
        nodeEnv: 'test',
      })
    ).rejects.toThrow();
  });

  it('runs full DNS verification, quota enforcement, worker scan, revocation check, and stale job recovery', async () => {
    const store = createMemoryStore();
    const config = loadEnv({
      NODE_ENV: 'test',
      LOG_LEVEL: 'silent',
      ALLOW_LOCAL_TEST_TARGETS: 'true',
      FREE_SCAN_QUOTA: '2',
      MAX_SCAN_CONCURRENCY: '1',
    });
    const txtRecords = new Map();
    const verificationService = createVerificationService({
      store,
      config,
      dnsResolveTxt: async (host) => txtRecords.get(host) || [],
    });
    const usageService = createUsageService({ store, config });
    const scanService = createScanService({ store, config, verificationService, usageService });
    const scannerEngine = createScannerEngine({ config });
    const processor = createJobProcessor({ store, config, scannerEngine, verificationService, usageService });

    const user = await store.users.create({
      email: 'scanner@example.com',
      passwordHash: 'hash',
      displayName: 'Scanner Tester',
    });
    const project = await store.projects.create({
      userId: user.id,
      name: 'Vuln Local App',
      primaryDomain: `127.0.0.1:${vulnPort}`,
    });

    // Unverified domain must be blocked
    await expect(scanService.createScan(user, project.id)).rejects.toThrow(/ownership verification/i);

    // Complete DNS TXT verification
    const challenge = await verificationService.startVerification(user.id, project.id, { method: 'DNS_TXT' });
    txtRecords.set(challenge.instructions.host, [[challenge.token]]);
    const verified = await verificationService.completeVerification(user.id, project.id);
    expect(verified.verified).toBe(true);

    // Queue scan and confirm concurrency blocks a second parallel scan
    const queued = await scanService.createScan(user, project.id);
    expect(queued.status).toBe('QUEUED');
    await expect(scanService.createScan(user, project.id)).rejects.toThrow(/active scan/i);

    // Run worker job
    const done = await processor.processOneJob({ workerId: 'test-worker' });
    expect(done.status).toBe('COMPLETED');
    expect(done.findingCount).toBeGreaterThanOrEqual(8);

    // Stale job recovery test
    const second = await scanService.createScan(user, project.id);
    const secondJob = await store.jobs.findByScanId(second.scanId);
    await store.jobs.update(secondJob.id, {
      status: 'PROCESSING',
      attempts: 1,
      maxAttempts: 2,
      leaseUntil: new Date(Date.now() - 10_000),
      lockedBy: 'crashed-worker',
    });
    const recovered = await processor.recoverStaleJobs();
    expect(recovered.recovered).toBe(1);

    // Quota exhaustion blocks 3rd scan (quota is 2)
    await processor.processOneJob({ workerId: 'test-worker' });
    await expect(scanService.createScan(user, project.id)).rejects.toThrow(/quota reached/i);

    // Revoking verification blocks future scans
    await verificationService.revokeVerification(user.id, project.id);
    await expect(verificationService.assertAuthorizedForScan(project.id, project.primaryDomain)).rejects.toThrow(/ownership verification/i);
  });
});
