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
   npm test             # Server unit, SSRF, ZAP mock, AI mock, E2E & security tests
   npm run build        # Client production build
   npm run lint         # Client ESLint check
   ```

## Honest Verification Status

- Tested & verified on this machine: all Vitest suites (using injectable `memoryStore`, local ephemeral HTTP test servers, mock ZAP REST server, mocked Gemini API), Prisma schema validation & client generation, and Vite production build.
- **Not verified live on this machine** (tools not installed locally): Docker Compose startup, live PostgreSQL migrations/queries via `prismaStore.js`, live OWASP ZAP daemon scanning, and live Gemini API requests with a real API key.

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
