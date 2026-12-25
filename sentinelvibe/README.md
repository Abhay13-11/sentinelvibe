# SentinelVibe

> **Build fast. Ship securely.**
> AI-assisted web application security assessment platform for developers and AI-generated applications.
> Built in **pure JavaScript (ES Modules)** — React + Vite + Tailwind CSS v4, Express, PostgreSQL (Docker), Prisma 6, optional OWASP ZAP passive scanning, and server-side Google Gemini API.

## Scope Implemented

PRD Section 23, **Phases 1–6** (Phase 7 GitHub repository scanning is intentionally skipped per current scope):

- **Phase 1 — Foundation:** Express API (Helmet, CORS, double-submit CSRF, rate limiting, Pino redaction, Zod validation), Prisma 6 PostgreSQL schema + SQL migration, cookie-session auth (`bcrypt` cost 12), password reset flow, project CRUD with user isolation, React + Vite + Tailwind CSS v4 shell.
- **Phase 2 — Domain Verification & Scanner:** DNS TXT and HTTP `/.well-known/sentinelvibe-verify.txt` ownership verification (CSPRNG hashed tokens, expiry, revocation), SSRF guard (`ssrfGuard.js` blocking private/loopback/link-local/CGNAT/metadata IPv4 & IPv6 + obfuscated encodings + DNS pinning + redirect checks), deterministic rules (HTTP headers, cookies, nuanced CORS, TLS, safe exposure checks), secret redaction, deduplication, background worker with lease locks & stale job recovery.
- **Phase 3 — OWASP ZAP Passive Integration:** Isolated passive-only ZAP adapter (`zapAdapter.js`) with active scanning explicitly disabled, scope filtering, secret redaction, and `buildIsolatedScannerEnv()`.
- **Phase 4 — AI Integration:** Server/worker-only Gemini REST integration reading `GEMINI_MODEL` (default `gemini-3.8-flash`), API key sent via header (never URL/logs), strict Zod schema validation, `<UNTRUSTED_FINDING_DATA>` prompt-injection fence, redaction before AI requests, explicit free-tier consent toggle (PRD 16.8), graceful fallback preserving raw deterministic findings.
- **Phase 5 — Dashboard & Reports:** Full React UI (Landing, Register, Login, Overview with Recharts, Projects, Project Detail & Verification, Scan Progress with SSE, Split-pane Vulnerability Inspector with **Copy Fix Prompt**, Scan Report with historical comparison & PDF download, Scan History, Usage Management with admin controls, Settings with AI consent disclosure).
- **Phase 6 — Testing & Release:** Security regression tests, backup/restore scripts, and complete documentation (`ARCHITECTURE.md`, `DATABASE.md`, `API.md`, `SECURITY.md`, `CONTRIBUTING.md`, `DEPLOYMENT.md`, `ENVIRONMENT.md`).

## Prerequisites

- **Node.js** 20+ (tested on `v24.17.0`)
- **Docker Desktop** (for local PostgreSQL 16 and optional OWASP ZAP daemon)
- Optional: **Google AI Studio API Key** (free tier) for advisory Gemini explanations

## Setup Steps

1. **Create `.env` from `.env.example`:**
   ```powershell
   Copy-Item .env.example .env
   ```
   Fill in these values inside `.env` (never commit `.env`!):
   - `POSTGRES_PASSWORD`: a strong local database password
   - `DATABASE_URL`: update password to match `POSTGRES_PASSWORD`
   - `SESSION_SECRET`: generate with `node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"`
   - `GEMINI_API_KEY`: (optional) your Google AI Studio key — leave blank to run scans with AI disabled
   - `GEMINI_MODEL`: defaults to `gemini-3.8-flash`
   - `ZAP_ENABLED` / `ZAP_API_KEY`: set `true` and a random key only if running the optional ZAP container

2. **Install dependencies:**
   ```powershell
   npm --prefix server install
   npm --prefix client install
   ```

3. **Start PostgreSQL via Docker Compose:**
   ```powershell
   docker compose up -d postgres
   ```
   *(Optional passive OWASP ZAP container: `docker compose --profile zap up -d zap`)*

4. **Generate Prisma client and apply migrations:**
   ```powershell
   npm --prefix server run db:generate
   npm --prefix server run db:migrate:deploy
   ```

5. **Run the three local services (separate terminals):**
   ```powershell
   npm run dev:server   # Express API on http://localhost:4000
   npm run dev:worker   # Background scan worker
   npm run dev:client   # React + Vite on http://localhost:5173
   ```

6. **Run tests & build:**
   ```powershell
   npm test                                 # 61 unit, SSRF, ZAP mock, AI mock, E2E & security tests
   npm --prefix server run test:integration # Live PostgreSQL + Prisma 6 integration suite (requires Docker Postgres)
   npm run build                            # Client production build
   npm run lint                             # Client ESLint check
   ```

## Honest Verification Status

- **Verified live on this machine:**
  - All 61 Vitest unit/mock/E2E/security regression tests passing
  - `npm --prefix server run test:integration` passing against live `postgres:16-alpine` (Prisma 6 migration `20261223000000_init`, `FOR UPDATE SKIP LOCKED` atomic claiming, stale lease recovery, findings/evidence/AI/PDF/IDOR)
  - Live Express API server (`store: "prisma"`) and standalone `worker.js` smoke tests against PostgreSQL
  - Live `scripts/backup-db.ps1` and `scripts/restore-db.ps1` backup/restore cycle
  - Live `sentinelvibe-zap` (`ghcr.io/zaproxy/zaproxy:stable`) isolated passive scan (zero app secrets in container env, 7 real passive alerts normalized, cookie secret redacted)
  - Client ESLint (0 errors, 0 warnings) and Vite production build
- **Not verified live on this machine:**
  - Live Google Gemini API calls — `GEMINI_API_KEY` is blank in `.env` (Gemini is mocked in automated tests; add your Google AI Studio key to `.env` to enable live explanations)

## Security & Product Limitations

- Scan **only** domains you own or have explicit written authorization to assess.
- Passive scanning cannot detect all vulnerabilities; a clean scan does not prove an application is secure.
- Raw technical evidence is stored independently from advisory AI interpretations.
- Never paste API keys or `.env` values into chat or commit them to Git.

## Documentation

- [ARCHITECTURE.md](./ARCHITECTURE.md)
- [DATABASE.md](./DATABASE.md)
- [API.md](./API.md)
- [SECURITY.md](./SECURITY.md)
- [ENVIRONMENT.md](./ENVIRONMENT.md)
- [DEPLOYMENT.md](./DEPLOYMENT.md)
- [CONTRIBUTING.md](./CONTRIBUTING.md)
- [PROGRESS.md](./PROGRESS.md)
