# Environment Variables

Copy `.env.example` to `.env` and fill in values locally. **Never commit `.env`.**

| Variable | Default | Required | Notes |
|---|---|---|---|
| `DATABASE_URL` | — | Yes (runtime) | PostgreSQL connection string for Prisma 6 |
| `POSTGRES_USER` | `sentinelvibe` | Docker | Local Postgres username |
| `POSTGRES_PASSWORD` | — | Docker | Local Postgres password |
| `POSTGRES_DB` | `sentinelvibe` | Docker | Local Postgres database name |
| `NODE_ENV` | `development` | No | `development`, `test`, or `production` |
| `PORT` | `4000` | No | Express API port |
| `APP_BASE_URL` | `http://localhost:5173` | No | Allowed CORS origin for frontend |
| `API_BASE_URL` | `http://localhost:4000` | No | Backend base URL |
| `SESSION_SECRET` | dev placeholder | **Yes (prod)** | Min 32 random chars in production |
| `SESSION_TTL_HOURS` | `168` | No | Session lifetime |
| `COOKIE_SECURE` | `false` | Prod: `true` | Automatically forced `true` in production |
| `GEMINI_API_KEY` | empty | Optional | Server/worker only — never expose to client |
| `GEMINI_MODEL` | `gemini-3.8-flash` | No | Gemini model identifier |
| `GEMINI_TIMEOUT_MS` | `20000` | No | AI request timeout |
| `GEMINI_MAX_RETRIES` | `2` | No | Bounded retry attempts on 429/5xx |
| `SCAN_WORKER_ID` | `worker-1` | No | Worker lease identifier |
| `SCAN_TIMEOUT_MS` | `60000` | No | Per-scan timeout |
| `SCAN_POLL_INTERVAL_MS` | `2000` | No | Worker polling interval |
| `SCAN_LEASE_MS` | `120000` | No | Job lease duration before stale recovery |
| `SCAN_MAX_RETRIES` | `2` | No | Retries on transient scanner errors |
| `MAX_SCAN_CONCURRENCY` | `1` | No | Active scans per user |
| `FREE_SCAN_QUOTA` | `2` | No | Free scans per account |
| `ALLOWED_SCAN_PROFILE` | `passive_safe` | No | Only passive safe profile supported |
| `ZAP_ENABLED` | `false` | No | Enable optional passive ZAP daemon |
| `ZAP_API_URL` | `http://127.0.0.1:8080` | No | Isolated ZAP daemon URL |
| `ZAP_API_KEY` | empty | If ZAP enabled | ZAP daemon API key |
| `ZAP_TIMEOUT_MS` | `45000` | No | ZAP passive scan timeout |
| `ALLOW_LOCAL_TEST_TARGETS` | `false` | No | Local test only; hard-blocked in production |
| `LOG_LEVEL` | `info` | No | Pino log level |
