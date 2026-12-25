# SentinelVibe Progress Log

Updated continuously during development across PRD Section 23, Phases 1–6 (Phase 7 skipped by scope).

## Environment Check
- Node.js: `v24.17.0`
- npm: `12.2.3`
- Git: `2.54.0.windows.1`
- Docker Desktop: `29.10.2` / Docker Compose `v5.8.1` (installed & verified using Sailor/libkrun backend)
- Local PostgreSQL container: `postgres:16-alpine` (**healthy**, migration `20261223000000_init` applied cleanly)
- OWASP ZAP container: `ghcr.io/zaproxy/zaproxy:stable` (**healthy**, passive scan verified against local test HTTP server)
- `GEMINI_API_KEY`: Not configured in `.env` (Gemini calls are mocked in automated tests; user adds key to local `.env` if desired)

## Git Note / Decision
- The existing `.git` directory is at `C:/Users/singh/OneDrive/Desktop/.git` (parent folder of `sentinelvibe/`), with commit `214182a docs: add PRD and gitignore` tracking `sentinelvibe/.gitignore` and `sentinelvibe/PRD.md`, and remote `origin = https://github.com/Abhay13-11/sentinelvibe.git`.
- Decision: Do NOT touch or reinitialize `Desktop/.git` (hard limit: no changing anything outside this repo, no force push / history rewrite). Always stage explicit paths inside `sentinelvibe/` and verify with `git diff --cached --name-only` before every commit.

## Phases Status

### Phase 1: Project Foundation (`feature/phase-1-foundation`) — COMPLETE
- [x] Read `PRD.md` completely and inspect repo/git state
- [x] Harden `.gitignore`, add `.env.example`, `docker-compose.yml`, root `package.json`, `PROGRESS.md`
- [x] Express API server scaffold (ES Modules, Helmet, CORS, CSRF, rate limits, Pino redaction, Zod, error handling)
- [x] Prisma 6 schema + PostgreSQL initial migration SQL (`prisma/schema.prisma`, `migration.sql`) — validated with `prisma validate` & generated client
- [x] Auth service & routes (`/api/v1/auth/*`) with bcrypt cost 12, HttpOnly cookie sessions, reset flow, user isolation, AI consent toggle
- [x] Project management service & routes (`/api/v1/projects/*`)
- [x] React + Vite + Tailwind CSS v4 frontend shell + Swiss Tactical / Industrial Terminal theme
- [x] Phase 1 unit & API tests passing (8/8) + client production build passing

### Phase 2: Domain Verification and Scanner (`feature/phase-2-scanner`) — COMPLETE
- [x] `ssrfGuard.js` — strict IPv4/IPv6/mapped-IPv6/octal/hex/decimal/short/metadata/private blocking, DNS pre-resolution, socket IP pinning, redirect validation, prod bypass block
- [x] `httpClient.js` — bounded HTTP/HTTPS client (timeout, max bytes, max redirects, TLS cert & protocol inspection)
- [x] Deterministic rules: HTTP headers, cookies (with raw value redaction), CORS (nuanced wildcard vs reflection), TLS, safe public exposure checks (`.env`, `.git/HEAD`, `/backup.sql`, directory listing)
- [x] Fixed secret redaction bug caught by Phase 2 tests (`SECRET_KEY=...`, `postgres://user:pass@`, and all `.env` key=value lines redacted)
- [x] `dedupe.js` — stable fingerprint deduplication by `ruleId + normalized asset`
- [x] `verificationService.js` (DNS TXT & HTTP well-known, CSPRNG hashed tokens, expiry, revocation)
- [x] `usageService.js` (configurable quota & concurrency, attempt/success/failure tracking)
- [x] `scanService.js` + `jobQueue.js` + `worker.js` + `/api/v1/scans` (SSE progress events, cancellation, retry, stale lease recovery)
- [x] Phase 2 tests passing (43/43 total tests across Phases 1–2)

### Phase 3: OWASP ZAP Integration (`feature/phase-3-zap`) — COMPLETE
- [x] `zapAdapter.js` — passive-only REST integration, active scan explicitly stopped/never invoked, bounded scope, out-of-scope alert dropping, secret redaction, graceful unavailable fallback
- [x] `buildIsolatedScannerEnv()` — strips `GEMINI_API_KEY`, `SESSION_SECRET`, `DATABASE_URL` before spawning any external scanner
- [x] Phase 3 tests passing against local mock ZAP daemon (47/47 total tests passing)
- [ ] Note: Real ZAP daemon testing skipped locally because Java / Docker / OWASP ZAP are not installed on this machine

### Phase 4: AI Integration (`feature/phase-4-ai`) — COMPLETE
- [x] `aiProvider.js` — replaceable AI provider abstraction
- [x] `outputSchema.js` — strict Zod validation schema rejecting unknown keys (prevents AI modifying severity/evidence)
- [x] `promptBuilder.js` — secret/cookie/PII redaction + `<UNTRUSTED_FINDING_DATA>` prompt-injection boundary
- [x] `geminiProvider.js` — server/worker-only REST integration reading `GEMINI_MODEL`, key passed via `x-goog-api-key` header (never URL/logs), bounded timeout & exponential backoff retry on 429/5xx
- [x] `analysisService.js` — explicit `aiConsentGranted` enforcement (PRD 16.8), separate `AiAnalysis` storage (raw evidence immutable), graceful fallback
- [x] Phase 4 mocked Gemini tests passing (53/53 total tests passing)

### Phase 5: Dashboard and Reports (`feature/phase-5-dashboard`) — COMPLETE
- [x] `findingService.js`, `reportService.js` (JSON + PDFKit PDF separating confirmed evidence vs advisory AI + limitations)
- [x] Routes wired in `app.js`: `/scans`, `/findings`, `/usage`, `/admin`, `/dashboard/overview`
- [x] React screens (Swiss Tactical / Industrial Terminal): Landing, Register, Login, Dashboard (Recharts), Projects, Project Detail (DNS TXT/HTTP verification + scan launch), Scan Progress (SSE), Vulnerability Inspector (split-pane + Copy Fix Prompt + status updates), Scan Report (comparison + PDF download), Scan History, Usage (quota bar + admin config), Settings (AI free-tier consent disclosure + delete account)
- [x] Phase 5 end-to-end workflow test passing (54/54 total tests) + client production build passing

### Phase 6: Testing and Release (`feature/phase-6-release`) — COMPLETE
- [x] Security regression suite (`phase6-security-regression.test.js`): zero TS files, zero client secrets, prod env hardening, audit log redaction, HTTP well-known verification, parallel scan race/quota check, CORS & body limit check
- [x] Backup & restore scripts (`scripts/backup-db.*`, `scripts/restore-db.*`)
- [x] Full PRD Section 26 docs: `README.md`, `ARCHITECTURE.md`, `DATABASE.md`, `API.md`, `SECURITY.md`, `CONTRIBUTING.md`, `DEPLOYMENT.md`, `ENVIRONMENT.md`
- [x] All 61/61 server tests passing, client production build passing, client ESLint clean (0 errors, 0 warnings)
- [x] Dependency audit run: client 0 prod vulnerabilities; server has 5 high advisories (`prisma` 6.x → `@prisma/config` → `deepmerge-ts`/`effect`, and `zod` v3 vs v4 breaking change — documented rather than force-upgrading past Prisma 6 requirement)

### Phase 7: GitHub Security Integration
- Skipped per requested scope.

## Live Docker Verification (`feature/docker-live-verification`) — COMPLETE
- [x] Generated local gitignored `.env` with random local credentials (confirmed excluded by `.gitignore`)
- [x] Started `sentinelvibe-postgres` (`postgres:16-alpine`) via `docker compose up -d --wait postgres` (healthy)
- [x] Applied Prisma 6 migration `20261223000000_init/migration.sql` cleanly (`15` tables created)
- [x] Added `server/tests/postgres-integration.test.js` (`npm --prefix server run test:integration`) — **1/1 passed** verifying `prismaStore.js`, P2002 duplicate email, `FOR UPDATE SKIP LOCKED` atomic job claiming, stale lease recovery, findings + immutable evidence + redaction, separate `ai_analyses`, IDOR isolation, PDF generation, dashboard aggregation, and `system_configs`
- [x] Live Express server smoke test (`store: "prisma"` health, register, CSRF project create, account deletion) — passed
- [x] Live standalone worker smoke test (`src/worker/worker.js` polling Postgres, scanning local target, 7 findings, 5 events, `COMPLETED`) — passed
- [x] Live backup & restore verified (`scripts/backup-db.ps1` → `68,966` bytes SQL dump, sentinel row inserted, `scripts/restore-db.ps1` restored cleanly, `before_restore=1` → `after_restore=0`)
- [x] Started `sentinelvibe-zap` (`ghcr.io/zaproxy/zaproxy:stable`), verified zero leaked `GEMINI`/`SESSION`/`DATABASE` env vars inside container, ran real `createZapAdapter` passive scan against local HTTP server → **7/7 passive alerts normalized, secret cookie redacted**

## Not Verified Live on This Machine
- Live Google Gemini API calls — `GEMINI_API_KEY` not set (all AI tests run with mocked Gemini responses).

## Decisions Log
1. **Parent `.git` preserved:** Because `origin/main` already stores files under `sentinelvibe/`, we keep working with explicit `sentinelvibe/` paths instead of creating a conflicting nested repo or rewriting history.
2. **Prisma 6 + PostgreSQL + testable store abstraction:** All persistence targets PostgreSQL via Prisma 6 (with full SQL migration). Services accept an injectable repository/db client so Vitest tests run end-to-end logic faithfully without requiring a running Docker daemon, while also supporting real PostgreSQL when `DATABASE_URL` is available.
3. **CSRF protection:** Double-submit cookie pattern (`sv_csrf` readable cookie paired with `x-csrf-token` header) on all state-changing cookie-authenticated requests, combined with `SameSite=Lax`, `HttpOnly`, and `Secure` (in production) session cookies.
4. **Password reset in local dev:** No paid email provider required. Reset tokens are CSPRNG, only SHA-256 hash stored, single-use, 30-minute expiry. In production, the flow records the event and awaits a configured email transport; tokens are never logged or leaked in API responses.
5. **AI consent (PRD 16.8):** `aiConsentGranted` defaults to `false`. The UI displays the free-tier Google data usage disclosure before enabling AI analysis. Scans always complete with deterministic findings even when AI is disabled or fails.
6. **SSRF defense (PRD 16.1):** `ssrfGuard.js` blocks all non-HTTP/HTTPS schemes, credentials in URLs, private/loopback/link-local/CGNAT/reserved/metadata IPs (IPv4 & IPv6 including `::ffff:` mapped addresses and alternate IP notations), resolves DNS pre-flight, pins the socket IP to defeat DNS rebinding, and revalidates every redirect hop. `allowLocalTestTargets` defaults to `false` and is hard-blocked in `NODE_ENV=production`.
