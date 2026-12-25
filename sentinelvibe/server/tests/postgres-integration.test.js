import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import http from 'node:http';
import request from 'supertest';
import dotenv from 'dotenv';
import { PrismaClient } from '@prisma/client';
import { createPrismaStore } from '../src/repositories/prismaStore.js';
import { createApp } from '../src/app.js';
import { loadEnv } from '../src/config/env.js';
import { createVerificationService } from '../src/services/verificationService.js';
import { createScannerEngine } from '../src/scanner/engine.js';
import { createJobProcessor } from '../src/worker/jobQueue.js';

dotenv.config({ path: new URL('../../.env', import.meta.url) });

const TEST_PREFIX = `pgtest-${Date.now()}`;
const ALICE_EMAIL = `${TEST_PREFIX}-alice@example.com`;
const BOB_EMAIL = `${TEST_PREFIX}-bob@example.com`;
const ADMIN_EMAIL = `${TEST_PREFIX}-admin@example.com`;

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

describe('Live PostgreSQL + Prisma 6 Integration Tests', () => {
  let prisma;
  let store;
  let targetServer;
  let targetPort;

  beforeAll(async () => {
    if (!process.env.DATABASE_URL) {
      throw new Error('DATABASE_URL must be set to run live PostgreSQL integration tests.');
    }
    prisma = new PrismaClient();
    await prisma.$connect();
    store = createPrismaStore(prisma);

    targetServer = http.createServer((_req, res) => {
      res.setHeader('X-Powered-By', 'Express');
      res.setHeader('Set-Cookie', 'pg_sess=RAW_PG_SECRET_TOKEN; Path=/');
      res.writeHead(200, { 'Content-Type': 'text/html' });
      res.end('<html><body>Postgres integration target</body></html>');
    });
    await new Promise((r) => targetServer.listen(0, '127.0.0.1', r));
    targetPort = targetServer.address().port;
  });

  afterAll(async () => {
    if (prisma) {
      await prisma.user.deleteMany({
        where: { email: { startsWith: TEST_PREFIX } },
      });
      await prisma.systemConfig.deleteMany({
        where: { key: `${TEST_PREFIX}_cfg` },
      });
      await prisma.$disconnect();
    }
    if (targetServer) {
      await new Promise((r) => targetServer.close(r));
    }
  });

  it('persists auth, sessions, projects, verification, transactional scan, findings, evidence, AI, PDF, and isolation in PostgreSQL', async () => {
    const config = loadEnv({
      NODE_ENV: 'test',
      LOG_LEVEL: 'silent',
      ALLOW_LOCAL_TEST_TARGETS: 'true',
      SESSION_SECRET: 'pg-test-session-secret-at-least-32-characters',
      FREE_SCAN_QUOTA: '5',
      MAX_SCAN_CONCURRENCY: '2',
    });

    const txtRecords = new Map();
    const verificationService = createVerificationService({
      store,
      config,
      dnsResolveTxt: async (host) => txtRecords.get(host) || [],
    });

    const { app, services } = createApp({ store, config, services: { verificationService } });
    const processor = createJobProcessor({
      store,
      config,
      scannerEngine: createScannerEngine({ config }),
      verificationService,
      usageService: services.usageService,
      eventHub: services.eventHub,
    });

    // 1. Register Alice & Bob in real PostgreSQL
    const aliceReg = await request(app).post('/api/v1/auth/register').send({
      email: ALICE_EMAIL,
      password: 'StrongPassword123',
      displayName: 'PG Alice',
    });
    expect(aliceReg.status).toBe(201);
    const alice = getCookies(aliceReg);

    const bobReg = await request(app).post('/api/v1/auth/register').send({
      email: BOB_EMAIL,
      password: 'StrongPassword123',
      displayName: 'PG Bob',
    });
    expect(bobReg.status).toBe(201);
    const bob = getCookies(bobReg);

    // Duplicate email throws P2002 -> 409
    const dup = await request(app).post('/api/v1/auth/register').send({
      email: ALICE_EMAIL,
      password: 'StrongPassword123',
      displayName: 'Dup',
    });
    expect(dup.status).toBe(409);

    // 2. Create project & verify ownership
    const projRes = await request(app)
      .post('/api/v1/projects')
      .set('Cookie', alice.header)
      .set('X-CSRF-Token', alice.map.sv_csrf)
      .send({ name: 'PG App', primaryDomain: `127.0.0.1:${targetPort}` });
    expect(projRes.status).toBe(201);
    const projectId = projRes.body.data.project.id;

    // Bob cannot see Alice's project in PostgreSQL
    const bobProj = await request(app)
      .get(`/api/v1/projects/${projectId}`)
      .set('Cookie', bob.header);
    expect(bobProj.status).toBe(404);

    // DNS TXT verification
    const ch = await request(app)
      .post(`/api/v1/projects/${projectId}/verify`)
      .set('Cookie', alice.header)
      .set('X-CSRF-Token', alice.map.sv_csrf)
      .send({ method: 'DNS_TXT' });
    expect(ch.status).toBe(201);
    txtRecords.set(ch.body.data.instructions.host, [[ch.body.data.token]]);

    const ver = await request(app)
      .post(`/api/v1/projects/${projectId}/verify/complete`)
      .set('Cookie', alice.header)
      .set('X-CSRF-Token', alice.map.sv_csrf)
      .send({});
    expect(ver.status).toBe(200);
    expect(ver.body.data.verified).toBe(true);

    // 3. Create two scans and test FOR UPDATE SKIP LOCKED atomic job claiming
    const scan1 = await request(app)
      .post(`/api/v1/projects/${projectId}/scans`)
      .set('Cookie', alice.header)
      .set('X-CSRF-Token', alice.map.sv_csrf)
      .send({ targetUrl: `http://127.0.0.1:${targetPort}/` });
    const scan2 = await request(app)
      .post(`/api/v1/projects/${projectId}/scans`)
      .set('Cookie', alice.header)
      .set('X-CSRF-Token', alice.map.sv_csrf)
      .send({ targetUrl: `http://127.0.0.1:${targetPort}/` });
    expect(scan1.status).toBe(202);
    expect(scan2.status).toBe(202);

    const [claimA, claimB] = await Promise.all([
      store.jobs.claimNextJob({ workerId: 'pg-worker-a', leaseMs: 60_000 }),
      store.jobs.claimNextJob({ workerId: 'pg-worker-b', leaseMs: 60_000 }),
    ]);
    expect(claimA).not.toBeNull();
    expect(claimB).not.toBeNull();
    expect(claimA.id).not.toBe(claimB.id);

    // Test stale job recovery back to PENDING
    await store.jobs.update(claimA.id, {
      status: 'PROCESSING',
      attempts: 1,
      maxAttempts: 2,
      leaseUntil: new Date(Date.now() - 5000),
    });
    await store.jobs.update(claimB.id, {
      status: 'PROCESSING',
      attempts: 2,
      maxAttempts: 2,
      leaseUntil: new Date(Date.now() - 5000),
    });
    const rec = await store.jobs.recoverStaleJobs(new Date());
    expect(rec.recovered).toBe(1);
    expect(rec.failed).toBe(1);

    // Process the recovered job against real local test server -> persist findings + evidence in Postgres
    const done = await processor.processOneJob({ workerId: 'pg-worker-c' });
    expect(done.status).toBe('COMPLETED');
    expect(done.findingCount).toBeGreaterThan(0);

    // 4. Verify persisted findings, redaction, AI analysis upsert, and PDF export
    const findingsRes = await request(app)
      .get(`/api/v1/scans/${done.scanId}/findings`)
      .set('Cookie', alice.header);
    expect(findingsRes.status).toBe(200);
    const findings = findingsRes.body.data.findings;
    expect(findings.length).toBe(done.findingCount);
    expect(JSON.stringify(findings)).not.toContain('RAW_PG_SECRET_TOKEN');

    const first = findings[0];
    await store.findings.upsertAiAnalysis(first.id, {
      provider: 'gemini',
      model: 'gemini-3.8-flash',
      summary: 'Advisory PG test summary',
      explanation: 'Stored cleanly in ai_analyses table.',
      impact: 'Test impact',
      remediation: ['Fix header'],
      fixPrompt: 'Add Helmet middleware',
      status: 'COMPLETED',
    });

    // Update status -> raw evidence unchanged
    const updated = await request(app)
      .patch(`/api/v1/findings/${first.id}/status`)
      .set('Cookie', alice.header)
      .set('X-CSRF-Token', alice.map.sv_csrf)
      .send({ status: 'DISPUTED' });
    expect(updated.status).toBe(200);
    expect(updated.body.data.finding.evidence).toEqual(first.evidence);
    expect(updated.body.data.finding.aiAnalysis.status).toBe('COMPLETED');

    // PDF report
    const pdfRes = await request(app)
      .get(`/api/v1/scans/${done.scanId}/report/pdf`)
      .set('Cookie', alice.header)
      .buffer(true)
      .parse((res, cb) => {
        const chunks = [];
        res.on('data', (c) => chunks.push(c));
        res.on('end', () => cb(null, Buffer.concat(chunks)));
      });
    expect(pdfRes.status).toBe(200);
    expect(pdfRes.body.slice(0, 5).toString('utf8')).toBe('%PDF-');

    // Dashboard overview & usage aggregation
    const dash = await request(app).get('/api/v1/dashboard/overview').set('Cookie', alice.header);
    expect(dash.status).toBe(200);
    expect(dash.body.data.metrics.totalScans).toBe(2);
    expect(dash.body.data.metrics.successfulScans).toBe(1);

    // Bob cannot access Alice's scan or finding
    expect((await request(app).get(`/api/v1/scans/${done.scanId}`).set('Cookie', bob.header)).status).toBe(404);
    expect((await request(app).get(`/api/v1/findings/${first.id}`).set('Cookie', bob.header)).status).toBe(404);

    // Admin config persistence
    const adminUser = await store.users.create({
      email: ADMIN_EMAIL,
      passwordHash: 'hash',
      displayName: 'PG Admin',
      role: 'ADMIN',
    });
    await store.config.set(`${TEST_PREFIX}_cfg`, { freeScanQuota: 10 });
    expect(await store.config.get(`${TEST_PREFIX}_cfg`)).toEqual({ freeScanQuota: 10 });
    expect(adminUser.role).toBe('ADMIN');
  });
});
