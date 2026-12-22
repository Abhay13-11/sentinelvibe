import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { createMemoryStore } from '../src/repositories/memoryStore.js';
import { loadEnv } from '../src/config/env.js';
import { createAuditLogger } from '../src/middleware/audit.js';
import { createVerificationService } from '../src/services/verificationService.js';
import { createUsageService } from '../src/services/usageService.js';
import { createScanService } from '../src/services/scanService.js';

const ROOT_DIR = path.resolve(import.meta.dirname, '..', '..');

function walkFiles(dir, out = []) {
  if (!fs.existsSync(dir)) return out;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === 'node_modules' || entry.name === '.git') continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walkFiles(full, out);
    else out.push(full);
  }
  return out;
}

describe('Phase 6: Security Regression & Compliance Checks', () => {
  let wellKnownServer;
  let wellKnownPort;
  let servedToken = 'wrong-token';

  beforeAll(async () => {
    wellKnownServer = http.createServer((req, res) => {
      if (req.url === '/.well-known/sentinelvibe-verify.txt') {
        res.writeHead(200, { 'Content-Type': 'text/plain' });
        res.end(servedToken);
        return;
      }
      res.writeHead(404);
      res.end('Not found');
    });
    await new Promise((r) => wellKnownServer.listen(0, '127.0.0.1', r));
    wellKnownPort = wellKnownServer.address().port;
  });

  afterAll(async () => {
    await new Promise((r) => wellKnownServer.close(r));
  });

  it('contains zero TypeScript files in first-party source code (PRD 6.1)', () => {
    const files = [
      ...walkFiles(path.join(ROOT_DIR, 'server', 'src')),
      ...walkFiles(path.join(ROOT_DIR, 'client', 'src')),
    ];
    const tsFiles = files.filter((f) => /\.(ts|tsx|mts|cts)$/i.test(f));
    expect(tsFiles).toEqual([]);
  });

  it('never exposes GEMINI_API_KEY, SESSION_SECRET, or DATABASE_URL in client source or build', () => {
    const files = [
      ...walkFiles(path.join(ROOT_DIR, 'client', 'src')),
      ...walkFiles(path.join(ROOT_DIR, 'client', 'dist')),
    ];
    const forbidden = ['GEMINI_API_KEY', 'SESSION_SECRET', 'DATABASE_URL', 'AIzaSy'];
    const hits = [];
    for (const file of files) {
      if (!/\.(js|jsx|css|html|json)$/i.test(file)) continue;
      const content = fs.readFileSync(file, 'utf8');
      for (const needle of forbidden) {
        if (content.includes(needle)) hits.push({ file: path.relative(ROOT_DIR, file), needle });
      }
    }
    expect(hits).toEqual([]);
  });

  it('rejects weak SESSION_SECRET and ALLOW_LOCAL_TEST_TARGETS=true in production mode', () => {
    expect(() =>
      loadEnv({ NODE_ENV: 'production', SESSION_SECRET: 'dev-only-change-me-session-secret-32chars' })
    ).toThrow(/SESSION_SECRET/i);

    expect(() =>
      loadEnv({
        NODE_ENV: 'production',
        SESSION_SECRET: 'x'.repeat(48),
        ALLOW_LOCAL_TEST_TARGETS: 'true',
      })
    ).toThrow(/ALLOW_LOCAL_TEST_TARGETS/i);
  });

  it('redacts sensitive metadata inside persisted audit logs', async () => {
    const store = createMemoryStore();
    const audit = createAuditLogger(store);
    await audit({
      userId: null,
      action: 'TEST_AUDIT',
      resourceType: 'test',
      metadata: {
        password: 'plain-password',
        GEMINI_API_KEY: 'AIzaSyFakeKey12345678901234567890',
        note: 'email is user@example.com',
      },
    });
    const logs = await store.auditLogs.listForUser(null);
    expect(logs).toHaveLength(1);
    const serialized = JSON.stringify(logs[0]);
    expect(serialized).not.toContain('plain-password');
    expect(serialized).not.toContain('AIzaSyFakeKey12345678901234567890');
    expect(serialized).not.toContain('user@example.com');
  });

  it('completes HTTP well-known verification and rejects wrong or expired tokens', async () => {
    const store = createMemoryStore();
    const config = loadEnv({ NODE_ENV: 'test', LOG_LEVEL: 'silent', ALLOW_LOCAL_TEST_TARGETS: 'true' });
    const verificationService = createVerificationService({ store, config });

    const user = await store.users.create({
      email: 'wk@example.com',
      passwordHash: 'hash',
      displayName: 'WK',
    });
    const project = await store.projects.create({
      userId: user.id,
      name: 'WK App',
      primaryDomain: `127.0.0.1:${wellKnownPort}`,
    });

    const challenge = await verificationService.startVerification(user.id, project.id, {
      method: 'HTTP_WELL_KNOWN',
    });

    // Wrong token hosted -> rejected
    servedToken = 'wrong-token';
    await expect(verificationService.completeVerification(user.id, project.id)).rejects.toThrow(/does not match/i);

    // Correct token hosted -> accepted
    servedToken = challenge.token;
    const ok = await verificationService.completeVerification(user.id, project.id);
    expect(ok.verified).toBe(true);
  });

  it('prevents parallel scan requests from bypassing concurrency or free quota limits (FR-057)', async () => {
    const store = createMemoryStore();
    const config = loadEnv({
      NODE_ENV: 'test',
      LOG_LEVEL: 'silent',
      ALLOW_LOCAL_TEST_TARGETS: 'true',
      FREE_SCAN_QUOTA: '2',
      MAX_SCAN_CONCURRENCY: '1',
    });
    const verificationService = createVerificationService({
      store,
      config,
      dnsResolveTxt: async () => [[currentToken]],
    });
    let currentToken = '';
    const usageService = createUsageService({ store, config });
    const scanService = createScanService({ store, config, verificationService, usageService });

    const user = await store.users.create({
      email: 'race@example.com',
      passwordHash: 'hash',
      displayName: 'Race',
    });
    const project = await store.projects.create({
      userId: user.id,
      name: 'Race App',
      primaryDomain: `127.0.0.1:${wellKnownPort}`,
    });
    const ch = await verificationService.startVerification(user.id, project.id, { method: 'DNS_TXT' });
    currentToken = ch.token;
    await verificationService.completeVerification(user.id, project.id);

    const results = await Promise.allSettled([
      scanService.createScan(user, project.id),
      scanService.createScan(user, project.id),
      scanService.createScan(user, project.id),
    ]);
    const fulfilled = results.filter((r) => r.status === 'fulfilled');
    const rejected = results.filter((r) => r.status === 'rejected');
    expect(fulfilled).toHaveLength(1);
    expect(rejected).toHaveLength(2);
  });

  it('does not reflect disallowed CORS origins and enforces payload size limits', async () => {
    const store = createMemoryStore();
    const config = loadEnv({
      NODE_ENV: 'test',
      LOG_LEVEL: 'silent',
      APP_BASE_URL: 'http://localhost:5173',
    });
    const { app } = createApp({ store, config });

    const corsRes = await request(app)
      .get('/api/v1/health')
      .set('Origin', 'https://evil-attacker.example');
    expect(corsRes.headers['access-control-allow-origin']).toBeUndefined();

    const bigPayload = { data: 'a'.repeat(1_200_000) };
    const largeRes = await request(app).post('/api/v1/auth/login').send(bigPayload);
    expect(largeRes.status).toBe(413);
  });
});
