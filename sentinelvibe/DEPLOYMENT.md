# Deployment Guide

SentinelVibe is designed **local-first** (zero mandatory paid infrastructure).

## Local Development Deployment
1. Start PostgreSQL via `docker compose up -d postgres`.
2. Copy `.env.example` → `.env` and fill in `POSTGRES_PASSWORD`, `DATABASE_URL`, `SESSION_SECRET`, and optionally `GEMINI_API_KEY`.
3. Run `npm --prefix server run db:generate && npm --prefix server run db:migrate:deploy`.
4. Start `npm run dev:server`, `npm run dev:worker`, and `npm run dev:client`.
5. Optionally start the isolated passive ZAP daemon: `docker compose --profile zap up -d zap`.

## Production Checklist (if ever deployed publicly)
- Use HTTPS everywhere (`COOKIE_SECURE=true`, `NODE_ENV=production`).
- Set a cryptographically strong `SESSION_SECRET` (48+ random bytes).
- Keep `ALLOW_LOCAL_TEST_TARGETS=false`.
- Run the scan worker in a network-isolated container with outbound egress rules blocking RFC1918/metadata networks.
- Do **not** pass `GEMINI_API_KEY` to the frontend or ZAP containers.
- Move off the Gemini free tier before processing confidential customer data (PRD 16.8).
- Configure automated encrypted PostgreSQL backups using `scripts/backup-db.*`.
- Configure legitimate transactional email delivery for password resets.
- Monitor dependency advisories (`npm audit`) and patch promptly.
