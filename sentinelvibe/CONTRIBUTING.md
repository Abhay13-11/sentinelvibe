# Contributing to SentinelVibe

## Rules
- **JavaScript (ES Modules) only** — no TypeScript in first-party code.
- Never commit `.env`, API keys, certificates, or `node_modules/`.
- Never weaken SSRF, CSRF, authentication, authorization, or redaction tests.
- Scan only local test apps you own or created for testing.

## Branch & Commit Workflow
- Branch per feature/phase: `feature/phase-N-name`.
- Commit prefixes: `feat:`, `fix:`, `test:`, `docs:`, `chore:`.
- Run `npm test` and `npm run build` before committing or merging.

## Running Verification Locally
```powershell
npm test
npm run build
npm run lint
```
