import http from 'node:http';
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { createMemoryStore } from '../src/repositories/memoryStore.js';
import { loadEnv } from '../src/config/env.js';
import { createVerificationService } from '../src/services/verificationService.js';
import { createScannerEngine } from '../src/scanner/engine.js';
import { createGeminiProvider } from '../src/ai/geminiProvider.js';
import { createAnalysisService } from '../src/ai/analysisService.js';
import { createJobProcessor } from '../src/worker/jobQueue.js';

function getCookies(res) {
  const map = {};
  for (const line of res.headers['set-cookie'] || []) {
    const [pair] = line.split(';');
    const eq = pair.indexOf('=');
    map[pair.slice(0, eq)] = pair.slice(eq + 1);
  }
  return {
    map,
    header: Object.entries(map).map(([k, v]) => `${k}=${v}`).join('; '),
  };
}

describe('Phase 5: End-to-End Dashboard, Findings, Comparison, Usage, Admin & PDF Reports', () => {
  let targetServer;
  let targetPort;

  beforeAll(async () => {
    targetServer = http.createServer((_req, res) => {
      res.setHeader('X-Powered-By', 'Express');
      res.writeHead(200, { 'Content-Type': 'text/html' });
      res.end('<html><body>Local test app</body></html>');
    });
    await new Promise((r) => targetServer.listen(0, '127.0.0.1', r));
    targetPort = targetServer.address().port;
  });

  afterAll(async () => {
    await new Promise((r) => targetServer.close(r));
  });

  it('completes full register -> verify -> scan -> AI explain -> inspector -> compare -> PDF download workflow', async () => {
    const store = createMemoryStore();
    const config = loadEnv({
      NODE_ENV: 'test',
      LOG_LEVEL: 'silent',
      ALLOW_LOCAL_TEST_TARGETS: 'true',
      SESSION_SECRET: 'test-session-secret-at-least-32-characters-long',
      FREE_SCAN_QUOTA: '5',
    });
    const txt = new Map();
    const verificationService = createVerificationService({
      store,
      config,
      dnsResolveTxt: async (host) => txt.get(host) || [],
    });

    const { app, services } = createApp({ store, config, services: { verificationService } });

    const provider = createGeminiProvider({
      config: { GEMINI_API_KEY: 'mock-key', GEMINI_MODEL: 'gemini-3.8-flash' },
      fetchImpl: async () => ({
        ok: true,
        status: 200,
        json: async () => ({
          candidates: [
            {
              content: {
                parts: [
                  {
                    text: JSON.stringify({
                      summary: 'Advisory summary of deterministic finding.',
                      technical_explanation: 'Explains why the observed header or flag matters.',
                      potential_impact: 'Could increase exposure to client-side attacks.',
                      remediation: ['Configure strict headers in Helmet'],
                      fix_prompt: 'Enable strict security headers in Express middleware.',
                    }),
                  },
                ],
              },
            },
          ],
        }),
      }),
    });
    const analysisService = createAnalysisService({ store, provider });
    const processor = createJobProcessor({
      store,
      config,
      scannerEngine: createScannerEngine({ config }),
      verificationService,
      analysisService,
      usageService: services.usageService,
      eventHub: services.eventHub,
    });

    // 1. Register Alice & Bob
    const aliceReg = await request(app).post('/api/v1/auth/register').send({
      email: 'alice-e2e@example.com',
      password: 'StrongPassword123',
      displayName: 'Alice',
    });
    const alice = getCookies(aliceReg);

    const bobReg = await request(app).post('/api/v1/auth/register').send({
      email: 'bob-e2e@example.com',
      password: 'StrongPassword123',
      displayName: 'Bob',
    });
    const bob = getCookies(bobReg);

    // 2. Alice grants AI consent via Settings
    const consentRes = await request(app)
      .patch('/api/v1/auth/me')
      .set('Cookie', alice.header)
      .set('X-CSRF-Token', alice.map.sv_csrf)
      .send({ aiConsentGranted: true });
    expect(consentRes.status).toBe(200);
    expect(consentRes.body.data.user.aiConsentGranted).toBe(true);

    // 3. Create project & verify ownership via DNS TXT
    const projRes = await request(app)
      .post('/api/v1/projects')
      .set('Cookie', alice.header)
      .set('X-CSRF-Token', alice.map.sv_csrf)
      .send({ name: 'Local Target', primaryDomain: `127.0.0.1:${targetPort}` });
    const projectId = projRes.body.data.project.id;

    const challengeRes = await request(app)
      .post(`/api/v1/projects/${projectId}/verify`)
      .set('Cookie', alice.header)
      .set('X-CSRF-Token', alice.map.sv_csrf)
      .send({ method: 'DNS_TXT' });
    txt.set(challengeRes.body.data.instructions.host, [[challengeRes.body.data.token]]);

    const verifyRes = await request(app)
      .post(`/api/v1/projects/${projectId}/verify/complete`)
      .set('Cookie', alice.header)
      .set('X-CSRF-Token', alice.map.sv_csrf)
      .send({});
    expect(verifyRes.status).toBe(200);
    expect(verifyRes.body.data.verified).toBe(true);

    // 4. Launch scan 1 (AI enabled) & run worker
    const scan1Res = await request(app)
      .post(`/api/v1/projects/${projectId}/scans`)
      .set('Cookie', alice.header)
      .set('X-CSRF-Token', alice.map.sv_csrf)
      .send({ targetUrl: `http://127.0.0.1:${targetPort}/`, aiEnabled: true });
    expect(scan1Res.status).toBe(202);
    const scan1Id = scan1Res.body.data.scanId;

    const processed1 = await processor.processOneJob({ workerId: 'e2e-worker' });
    expect(processed1.status).toBe('COMPLETED');
    expect(processed1.findingCount).toBeGreaterThan(0);

    // 5. Inspect findings & mark one as DISPUTED (raw evidence must stay intact!)
    const findingsRes = await request(app)
      .get(`/api/v1/scans/${scan1Id}/findings`)
      .set('Cookie', alice.header);
    expect(findingsRes.status).toBe(200);
    const first = findingsRes.body.data.findings[0];
    expect(first.aiAnalysis.status).toBe('COMPLETED');
    expect(first.evidence.length).toBeGreaterThan(0);

    const statusRes = await request(app)
      .patch(`/api/v1/findings/${first.id}/status`)
      .set('Cookie', alice.header)
      .set('X-CSRF-Token', alice.map.sv_csrf)
      .send({ status: 'DISPUTED' });
    expect(statusRes.status).toBe(200);
    expect(statusRes.body.data.finding.status).toBe('DISPUTED');
    expect(statusRes.body.data.finding.evidence).toEqual(first.evidence);

    // 6. Verify JSON report separates confirmed evidence vs advisory AI & includes limitations
    const repRes = await request(app)
      .get(`/api/v1/scans/${scan1Id}/report`)
      .set('Cookie', alice.header);
    expect(repRes.status).toBe(200);
    expect(repRes.body.data.report.findings[0].confirmedTechnicalEvidence).toBeDefined();
    expect(repRes.body.data.report.findings[0].advisoryAiInterpretation.advisoryNotice).toContain('AI-generated');
    expect(repRes.body.data.report.limitations.length).toBeGreaterThan(0);

    // 7. Verify PDF report download returns valid PDF bytes (%PDF-)
    const pdfRes = await request(app)
      .get(`/api/v1/scans/${scan1Id}/report/pdf`)
      .set('Cookie', alice.header)
      .buffer(true)
      .parse((res, cb) => {
        const chunks = [];
        res.on('data', (c) => chunks.push(c));
        res.on('end', () => cb(null, Buffer.concat(chunks)));
      });
    expect(pdfRes.status).toBe(200);
    expect(pdfRes.headers['content-type']).toContain('application/pdf');
    expect(pdfRes.body.slice(0, 5).toString('utf8')).toBe('%PDF-');

    // 8. Bob cannot access Alice's scan, finding, or report (IDOR check)
    expect((await request(app).get(`/api/v1/scans/${scan1Id}`).set('Cookie', bob.header)).status).toBe(404);
    expect((await request(app).get(`/api/v1/scans/${scan1Id}/report/pdf`).set('Cookie', bob.header)).status).toBe(404);
    expect((await request(app).get(`/api/v1/findings/${first.id}`).set('Cookie', bob.header)).status).toBe(404);

    // 9. Run scan 2 & test historical comparison endpoint
    const scan2Res = await request(app)
      .post(`/api/v1/projects/${projectId}/scans`)
      .set('Cookie', alice.header)
      .set('X-CSRF-Token', alice.map.sv_csrf)
      .send({ targetUrl: `http://127.0.0.1:${targetPort}/`, aiEnabled: false });
    const scan2Id = scan2Res.body.data.scanId;
    await processor.processOneJob({ workerId: 'e2e-worker' });

    const cmpRes = await request(app)
      .get(`/api/v1/scans/${scan1Id}/compare/${scan2Id}`)
      .set('Cookie', alice.header);
    expect(cmpRes.status).toBe(200);
    expect(cmpRes.body.data.comparison.summary.persistingCount).toBe(processed1.findingCount);

    // 10. Dashboard overview & Usage endpoints
    const dashRes = await request(app).get('/api/v1/dashboard/overview').set('Cookie', alice.header);
    expect(dashRes.status).toBe(200);
    expect(dashRes.body.data.metrics.totalScans).toBe(2);

    // 11. Non-admin cannot modify global quotas (403)
    const adminDeny = await request(app)
      .patch('/api/v1/admin/quotas')
      .set('Cookie', alice.header)
      .set('X-CSRF-Token', alice.map.sv_csrf)
      .send({ freeScanQuota: 100, maxScanConcurrency: 5 });
    expect(adminDeny.status).toBe(403);
  });
});
