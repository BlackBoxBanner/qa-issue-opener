---
description: Local-only Prisma by default; destructive CLI requires explicit developer consent
---

# Database Safety

Local Docker Postgres runs on `localhost:5433` (`docker compose up -d`).

## Target Database

Before running any Prisma CLI command or `npm run db:seed`, verify `DATABASE_URL`:
- **Safe by default:** host `localhost` or `127.0.0.1` and port `5433`.
- **Remote** (Neon, Vercel, cloud hostnames): stop and ask the developer to confirm **production** or **UAT**, or to switch env to local.

## Blocked Without Explicit Consent

- `prisma migrate reset`
- `db push --force-reset` or `--accept-data-loss`
- Deleting migration folders or editing applied migration SQL in place
- Fabricating `PRISMA_USER_CONSENT_FOR_DANGEROUS_AI_ACTION`

For schema fixes on local, add a new migration via `npm run db:migrate`. `prisma migrate deploy` belongs in `vercel-build` unless the developer explicitly asks to migrate a remote DB.
