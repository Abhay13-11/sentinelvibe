# Security Architecture & Controls

SentinelVibe implements all mandatory requirements from PRD Section 16:

## 1. SSRF Prevention (`server/src/scanner/ssrfGuard.js`)
- Only `http:` and `https:` schemes allowed; embedded credentials rejected.
- Blocks localhost, `.localhost`, `.local`, `.internal`, IPv4 loopback/private/link-local/CGNAT/multicast/reserved/broadcast/cloud metadata (`169.254.169.254`, `100.100.100.200`), IPv6 loopback/unspecified/ULA/link-local/multicast/documentation, IPv4-mapped IPv6 (`::ffff:...`), NAT64, and obfuscated decimal/octal/hex/short IPv4 encodings.
- Pre-flight DNS resolution checks **all** returned A/AAAA records; pins resolved IP to socket lookup to defeat DNS rebinding.
- Revalidates every redirect hop (max 5) against protocol, IP, and exact authorized hostname scope.
- `ALLOW_LOCAL_TEST_TARGETS` is `false` by default and hard-blocked when `NODE_ENV=production`.

## 2. Domain Ownership Authorization
- Scans require active, non-expired, non-revoked verification tied to the exact hostname (no wildcard assumptions).
- Authorization is rechecked inside the worker at execution time.

## 3. Worker & Scanner Isolation
- Optional OWASP ZAP runs in a separate container with no `GEMINI_API_KEY`, `SESSION_SECRET`, or `DATABASE_URL`, active scanning disabled, CPU/memory limits, `no-new-privileges:true`, and tmpfs.
- `buildIsolatedScannerEnv()` strips secrets before spawning any external tool. Zero shell interpolation.

## 4. Authentication, CSRF & API Hardening
- Passwords hashed with `bcrypt` (cost 12). Sessions stored hashed (SHA-256) in PostgreSQL with `HttpOnly`, `SameSite=Lax`, and `Secure` (in production) cookies.
- Double-submit CSRF protection (`sv_csrf` cookie + `X-CSRF-Token` header) on cookie-authenticated mutations.
- Helmet CSP & security headers, strict CORS allowlist, 1 MB body limit, express-rate-limit on global/auth/scan endpoints, safe error responses (no stack traces), and redacted audit logs.
- Strict per-user ownership checks on all project, scan, finding, and report endpoints.

## 5. Gemini API Key & Data Handling (PRD 16.8)
- `GEMINI_API_KEY` exists only on the server/worker, passed via `x-goog-api-key` header (never URL query string, frontend bundle, logs, or Git).
- Redaction (`server/src/lib/redactor.js`) strips secrets, tokens, cookie values, emails, and `.env` key=value lines before storage and before AI requests.
- Explicit user consent (`aiConsentGranted`) is required before sending findings to Gemini; UI displays the free-tier Google data usage disclosure. Scans work fully with AI turned off.
- Untrusted finding data is wrapped in `<UNTRUSTED_FINDING_DATA>` tags; AI output is validated with `.strict()` Zod schema so AI cannot modify severity or invent evidence.

## Reporting Vulnerabilities
Do not scan public systems without authorization. Report security defects privately to the repository maintainer.
