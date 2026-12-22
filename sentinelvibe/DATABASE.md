# Database Design (PostgreSQL + Prisma 6)

Schema source of truth: [server/prisma/schema.prisma](./server/prisma/schema.prisma)  
Initial SQL migration: [server/prisma/migrations/20261223000000_init/migration.sql](./server/prisma/migrations/20261223000000_init/migration.sql)

## Core Tables

| Table | Purpose |
|---|---|
| `users` | Account credentials (`password_hash`), role (`USER`/`ADMIN`), `ai_consent_granted` flag |
| `sessions` | Revocable server-side sessions (`token_hash` SHA-256 only, expiry, revocation timestamp) |
| `password_reset_tokens` | Single-use hashed reset tokens with expiry |
| `projects` | Registered exact hostnames scoped per user (`UNIQUE (user_id, primary_domain)`) |
| `domain_verifications` | CSPRNG token hash, method (`DNS_TXT`/`HTTP_WELL_KNOWN`), exact verified hostname, expiry, revocation |
| `scans` | Scan header, target URL, profile, status, failure stage/reason, timestamps, cancel flag |
| `scan_jobs` | PostgreSQL job queue (`status`, `attempts`, `max_attempts`, `locked_at`, `locked_by`, `lease_until`, `available_at`) |
| `scan_events` | Real worker progress events streamed via SSE |
| `findings` | Normalized deterministic findings (`UNIQUE (scan_id, fingerprint)` prevents duplicates) |
| `finding_evidence` | Immutable redacted raw scanner evidence separated from AI interpretations |
| `ai_analyses` | Advisory AI explanations keyed 1:1 to `findings` |
| `usage_records` | Separate records for `SCAN_QUOTA_CONSUMED`, `SCAN_ATTEMPT`, `SCAN_COMPLETED`, `SCAN_FAILED` |
| `audit_logs` | Security-relevant events with redacted metadata |
| `system_configs` | Dynamic admin-editable configuration (e.g., global quota & concurrency limits) |

## Backup & Recovery

PowerShell (Windows):
```powershell
.\scripts\backup-db.ps1
.\scripts\restore-db.ps1 -BackupFile .\backups\sentinelvibe-YYYYMMDD-HHMMSS.sql
```

Bash (Linux/macOS):
```bash
./scripts/backup-db.sh
./scripts/restore-db.sh ./backups/sentinelvibe-YYYYMMDD-HHMMSS.sql.gz
```
