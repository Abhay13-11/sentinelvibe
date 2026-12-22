# SentinelVibe Architecture

## Overview

SentinelVibe separates user-facing API handling, untrusted network scanning, and AI analysis into clear modules so the deterministic scanner remains the single source of truth.

```mermaid
flowchart TD
    UI[React + Vite Frontend] -->|Cookie Session + CSRF| API[Express API Server]
    API --> DB[(PostgreSQL via Prisma 6)]
    API -->|SSE Event Stream| UI
    DB -->|Atomic Lease Claim| WORKER[Standalone Scan Worker]
    WORKER --> SSRF[SSRF Guard & DNS Pinning]
    SSRF --> ENGINE[Deterministic Scanner Rules]
    SSRF -.optional.-> ZAP[Isolated OWASP ZAP Passive Daemon]
    ENGINE --> DEDUPE[Redaction & Deduplication]
    ZAP --> DEDUPE
    DEDUPE --> DB
    WORKER -->|If consented & configured| AI[GeminiProvider via AIProvider Interface]
    AI -->|Strict Zod Schema| DB
```

## Layers

- **Frontend (`client/src/`):** React 19, Vite, Tailwind CSS v4, React Router, Recharts, Lucide React. Pure JS/JSX. Communicates exclusively with `/api/v1` using cookie credentials and double-submit `X-CSRF-Token`. Zero secrets or AI keys exist in client bundles.
- **API Server (`server/src/`):** Express ES Modules, Helmet CSP/headers, strict CORS allowlist, cookie-backed server sessions (`sv_session`), rate limiters, centralized safe error handler, Zod validation, and Pino log redaction.
- **Persistence (`server/src/repositories/`):** `prismaStore.js` implements all PostgreSQL queries via Prisma 6 (including transactional scan+job+usage creation and `FOR UPDATE SKIP LOCKED` job claiming). `memoryStore.js` mirrors the exact contract for deterministic automated tests without requiring a running database.
- **Worker (`server/src/worker/`):** Separate Node.js process polling `scan_jobs` with lease-based locking, retry backoff, cancellation checks, and stale lease recovery. Revalidates domain ownership before every scan.
- **Scanner (`server/src/scanner/`):** `ssrfGuard.js` + `httpClient.js` + deterministic rule modules (`headers`, `cookies`, `cors`, `tls`, `publicResources`) + `dedupe.js` + optional passive `zapAdapter.js`.
- **AI Layer (`server/src/ai/`):** Replaceable `AIProvider` interface implemented by `GeminiProvider`. Sends only redacted normalized findings fenced in `<UNTRUSTED_FINDING_DATA>`, validates JSON strictly with Zod, and writes only to `ai_analyses` (never mutating `findings` or `finding_evidence`).
