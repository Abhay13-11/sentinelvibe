# SentinelVibe API Reference (`/api/v1`)

All responses use a consistent JSON envelope:
- Success: `{ "success": true, "data": { ... } }`
- Error: `{ "success": false, "error": { "code": "...", "message": "...", "details?": [...] } }`

Cookie-authenticated state-changing requests (`POST`, `PATCH`, `DELETE`) require header `X-CSRF-Token` matching the `sv_csrf` cookie.

## Health
- `GET /api/v1/health`

## Authentication
- `POST /api/v1/auth/register` — `{ email, password, displayName }`
- `POST /api/v1/auth/login` — `{ email, password }`
- `POST /api/v1/auth/logout`
- `GET /api/v1/auth/me`
- `PATCH /api/v1/auth/me` — `{ displayName?, aiConsentGranted? }`
- `DELETE /api/v1/auth/me` — deletes user account and cascading data
- `POST /api/v1/auth/password/forgot` — `{ email }` (neutral response)
- `POST /api/v1/auth/password/reset` — `{ token, newPassword }`

## Projects & Verification
- `POST /api/v1/projects` — `{ name, primaryDomain }`
- `GET /api/v1/projects`
- `GET /api/v1/projects/:id`
- `DELETE /api/v1/projects/:id`
- `POST /api/v1/projects/:id/verify` — `{ method: "DNS_TXT" | "HTTP_WELL_KNOWN" }`
- `GET /api/v1/projects/:id/verify/status`
- `POST /api/v1/projects/:id/verify/complete`
- `POST /api/v1/projects/:id/verify/revoke`

## Scans & Reports
- `POST /api/v1/projects/:id/scans` — `{ targetUrl?, scanProfile: "passive_safe", aiEnabled }` → `202`
- `GET /api/v1/scans` — optional `?projectId=&status=`
- `GET /api/v1/scans/:id`
- `POST /api/v1/scans/:id/cancel`
- `POST /api/v1/scans/:id/retry`
- `GET /api/v1/scans/:id/events` — JSON or SSE when `Accept: text/event-stream` or `?stream=true`
- `GET /api/v1/scans/:id/findings` — optional `?severity=&status=`
- `GET /api/v1/scans/:id/compare/:otherScanId`
- `GET /api/v1/scans/:id/report` — JSON report separating confirmed evidence vs advisory AI
- `GET /api/v1/scans/:id/report/pdf` — downloads PDF report

## Findings
- `GET /api/v1/findings/:id`
- `PATCH /api/v1/findings/:id/status` — `{ status: "OPEN" | "DISPUTED" | "FALSE_POSITIVE" | "RESOLVED" }`
- `GET /api/v1/findings/:id/evidence`
- `GET /api/v1/findings/:id/analysis`

## Dashboard, Usage & Admin
- `GET /api/v1/dashboard/overview`
- `GET /api/v1/usage`
- `GET /api/v1/usage/history`
- `GET /api/v1/admin/quotas` (`ADMIN` only)
- `PATCH /api/v1/admin/quotas` (`ADMIN` only) — `{ freeScanQuota, maxScanConcurrency }`
