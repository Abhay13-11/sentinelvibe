# SentinelVibe

> **Build fast. Ship securely.**
> AI-assisted web application security assessment platform for developers and AI-generated applications.
> Built in **pure JavaScript (ES Modules)** — React + Vite + Tailwind CSS v4, Express, PostgreSQL (Docker), Prisma 6, optional OWASP ZAP passive scanning, and server-side Google Gemini API.

The project source code and documentation live inside the [`sentinelvibe/`](./sentinelvibe) directory:

- **[Project README & Setup Guide](./sentinelvibe/README.md)**
- **[Product Requirements Document (PRD)](./sentinelvibe/PRD.md)**
- **[Architecture](./sentinelvibe/ARCHITECTURE.md)** · **[API Reference](./sentinelvibe/API.md)** · **[Database](./sentinelvibe/DATABASE.md)** · **[Security](./sentinelvibe/SECURITY.md)**
- **[Environment Variables](./sentinelvibe/ENVIRONMENT.md)** · **[Deployment](./sentinelvibe/DEPLOYMENT.md)** · **[Progress Log](./sentinelvibe/PROGRESS.md)**

## Quick Start

```powershell
cd sentinelvibe
Copy-Item .env.example .env
npm --prefix server install
npm --prefix client install
docker compose up -d postgres
npm --prefix server run db:generate
npm --prefix server run db:migrate:deploy
npm test
```

See [sentinelvibe/README.md](./sentinelvibe/README.md) for full configuration and `.env` setup details.
