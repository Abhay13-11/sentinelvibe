import { describe, it, expect, beforeEach } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { createMemoryStore } from '../src/repositories/memoryStore.js';
import { loadEnv } from '../src/config/env.js';
import { hashToken } from '../src/lib/crypto.js';

function makeAgent() {
  const store = createMemoryStore();
  const config = loadEnv({
    NODE_ENV: 'test',
    LOG_LEVEL: 'silent',
    SESSION_SECRET: 'test-session-secret-at-least-32-characters-long',
    APP_BASE_URL: 'http://localhost:5173',
  });
  const { app } = createApp({ store, config });
  return { app, store, config };
}

function extractCookies(res) {
  const setCookies = res.headers['set-cookie'] || [];
  const map = {};
  for (const line of setCookies) {
    const [pair] = line.split(';');
    const eq = pair.indexOf('=');
    map[pair.slice(0, eq)] = pair.slice(eq + 1);
  }
  const header = Object.entries(map)
    .map(([k, v]) => `${k}=${v}`)
    .join('; ');
  return { map, header, raw: setCookies };
}

describe('Phase 1: Health, Auth, CSRF, and Project Management', () => {
  let ctx;

  beforeEach(() => {
    ctx = makeAgent();
  });

  it('returns health status and security headers via Helmet', async () => {
    const res = await request(ctx.app).get('/api/v1/health');
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.status).toBe('ok');
    expect(res.headers['x-powered-by']).toBeUndefined();
    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect(res.headers['content-security-policy']).toContain("default-src 'self'");
  });

  it('registers a user with bcrypt hash, HttpOnly session cookie, and rejects duplicates', async () => {
    const res = await request(ctx.app).post('/api/v1/auth/register').send({
      email: 'Alice@Example.com',
      password: 'StrongPassword123',
      displayName: 'Alice Dev',
    });

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data.user.email).toBe('alice@example.com');
    expect(res.body.data.user.passwordHash).toBeUndefined();
    expect(res.body.data.user.aiConsentGranted).toBe(false);

    const cookies = extractCookies(res);
    expect(cookies.raw.some((c) => c.startsWith('sv_session=') && c.includes('HttpOnly') && c.includes('SameSite=Lax'))).toBe(true);

    const stored = await ctx.store.users.findByEmail('alice@example.com');
    expect(stored.passwordHash).not.toBe('StrongPassword123');
    expect(stored.passwordHash).toMatch(/^\$2[ab]\$12\$/);

    const dup = await request(ctx.app).post('/api/v1/auth/register').send({
      email: 'alice@example.com',
      password: 'StrongPassword123',
      displayName: 'Alice 2',
    });
    expect(dup.status).toBe(409);
    expect(dup.body.error.code).toBe('EMAIL_IN_USE');
  });

  it('enforces weak password rejection and safe invalid credential responses', async () => {
    const weak = await request(ctx.app).post('/api/v1/auth/register').send({
      email: 'weak@example.com',
      password: 'short',
      displayName: 'Weak User',
    });
    expect(weak.status).toBe(400);
    expect(weak.body.error.code).toBe('VALIDATION_ERROR');

    const badLogin = await request(ctx.app).post('/api/v1/auth/login').send({
      email: 'nobody@example.com',
      password: 'WrongPassword123',
    });
    expect(badLogin.status).toBe(401);
    expect(badLogin.body.error.code).toBe('INVALID_CREDENTIALS');
  });

  it('enforces CSRF protection on cookie-authenticated state-changing requests', async () => {
    const reg = await request(ctx.app).post('/api/v1/auth/register').send({
      email: 'csrf@example.com',
      password: 'StrongPassword123',
      displayName: 'CSRF Tester',
    });
    const cookies = extractCookies(reg);

    // Missing CSRF header -> 403
    const blocked = await request(ctx.app)
      .post('/api/v1/projects')
      .set('Cookie', cookies.header)
      .send({ name: 'Demo', primaryDomain: 'example.com' });
    expect(blocked.status).toBe(403);
    expect(blocked.body.error.code).toBe('CSRF_INVALID');

    // Valid matching CSRF header -> 201
    const ok = await request(ctx.app)
      .post('/api/v1/projects')
      .set('Cookie', cookies.header)
      .set('X-CSRF-Token', cookies.map.sv_csrf)
      .send({ name: 'Demo', primaryDomain: 'https://Example.com/' });
    expect(ok.status).toBe(201);
    expect(ok.body.data.project.primaryDomain).toBe('example.com');
  });

  it('revokes session on logout and rejects revoked session tokens', async () => {
    const reg = await request(ctx.app).post('/api/v1/auth/register').send({
      email: 'logout@example.com',
      password: 'StrongPassword123',
      displayName: 'Logout User',
    });
    const cookies = extractCookies(reg);

    const meBefore = await request(ctx.app).get('/api/v1/auth/me').set('Cookie', cookies.header);
    expect(meBefore.status).toBe(200);

    const logout = await request(ctx.app)
      .post('/api/v1/auth/logout')
      .set('Cookie', cookies.header)
      .set('X-CSRF-Token', cookies.map.sv_csrf);
    expect(logout.status).toBe(200);

    const meAfter = await request(ctx.app).get('/api/v1/auth/me').set('Cookie', cookies.header);
    expect(meAfter.status).toBe(401);
  });

  it('supports single-use password reset token flow without leaking tokens', async () => {
    await request(ctx.app).post('/api/v1/auth/register').send({
      email: 'reset@example.com',
      password: 'OldPassword123',
      displayName: 'Reset User',
    });

    const forgot = await request(ctx.app)
      .post('/api/v1/auth/password/forgot')
      .send({ email: 'reset@example.com' });
    expect(forgot.status).toBe(200);
    expect(forgot.body.data.token).toBeUndefined();

    // Seed a known reset token hash directly as email delivery would
    const user = await ctx.store.users.findByEmail('reset@example.com');
    const rawReset = 'a'.repeat(64);
    await ctx.store.passwordResets.create({
      userId: user.id,
      tokenHash: hashToken(rawReset),
      expiresAt: new Date(Date.now() + 60_000),
    });

    const reset = await request(ctx.app)
      .post('/api/v1/auth/password/reset')
      .send({ token: rawReset, newPassword: 'NewPassword456' });
    expect(reset.status).toBe(200);

    // Reusing token must fail
    const reuse = await request(ctx.app)
      .post('/api/v1/auth/password/reset')
      .send({ token: rawReset, newPassword: 'AnotherPassword789' });
    expect(reuse.status).toBe(400);

    const loginNew = await request(ctx.app)
      .post('/api/v1/auth/login')
      .send({ email: 'reset@example.com', password: 'NewPassword456' });
    expect(loginNew.status).toBe(200);
  });

  it('enforces strict cross-user project isolation (IDOR prevention)', async () => {
    const aliceReg = await request(ctx.app).post('/api/v1/auth/register').send({
      email: 'alice@example.com',
      password: 'StrongPassword123',
      displayName: 'Alice',
    });
    const bobReg = await request(ctx.app).post('/api/v1/auth/register').send({
      email: 'bob@example.com',
      password: 'StrongPassword123',
      displayName: 'Bob',
    });
    const aliceCookies = extractCookies(aliceReg);
    const bobCookies = extractCookies(bobReg);

    const created = await request(ctx.app)
      .post('/api/v1/projects')
      .set('Cookie', aliceCookies.header)
      .set('X-CSRF-Token', aliceCookies.map.sv_csrf)
      .send({ name: 'Alice App', primaryDomain: 'app.alice.example' });
    const projectId = created.body.data.project.id;

    // Bob cannot read, list, or delete Alice's project
    const bobRead = await request(ctx.app)
      .get(`/api/v1/projects/${projectId}`)
      .set('Cookie', bobCookies.header);
    expect(bobRead.status).toBe(404);

    const bobList = await request(ctx.app)
      .get('/api/v1/projects')
      .set('Cookie', bobCookies.header);
    expect(bobList.body.data.projects).toHaveLength(0);

    const bobDelete = await request(ctx.app)
      .delete(`/api/v1/projects/${projectId}`)
      .set('Cookie', bobCookies.header)
      .set('X-CSRF-Token', bobCookies.map.sv_csrf);
    expect(bobDelete.status).toBe(404);

    // Reject wildcard domain registration
    const wildcard = await request(ctx.app)
      .post('/api/v1/projects')
      .set('Cookie', aliceCookies.header)
      .set('X-CSRF-Token', aliceCookies.map.sv_csrf)
      .send({ name: 'Bad', primaryDomain: '*.example.com' });
    expect(wildcard.status).toBe(400);

    // Alice can delete her own project
    const aliceDel = await request(ctx.app)
      .delete(`/api/v1/projects/${projectId}`)
      .set('Cookie', aliceCookies.header)
      .set('X-CSRF-Token', aliceCookies.map.sv_csrf);
    expect(aliceDel.status).toBe(200);
  });

  it('requires authentication on protected routes and rejects invalid JSON safely', async () => {
    const unauth = await request(ctx.app).get('/api/v1/projects');
    expect(unauth.status).toBe(401);

    const badJson = await request(ctx.app)
      .post('/api/v1/auth/login')
      .set('Content-Type', 'application/json')
      .send('{broken');
    expect(badJson.status).toBe(400);
    expect(badJson.body.error.code).toBe('INVALID_JSON');
  });
});
