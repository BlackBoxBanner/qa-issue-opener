# Database (`prisma/`)

Relay uses **Prisma 7** with PostgreSQL (`@prisma/adapter-pg`).

## Files

- `schema.prisma` — Source of truth for models, enums, and indexes (outputs client to `src/generated/prisma`).
- `migrations/` — Committed SQL migrations applied in chronological order.
- `seed.ts` — Idempotent seed script for default workspace/project, users, and initial test cases.
- `data/home-store-test-cases.ts` — Seed dataset for QA test cases.

## Local database

Start PostgreSQL via Docker Compose (from repo root):

```bash
docker compose up -d
```

The container listens on `localhost:5433` (`postgresql://qa:qa@localhost:5433/qa_issue_opener?schema=public`).

## Common commands

```bash
npm run db:generate   # Regenerate Prisma client into src/generated/prisma
npm run db:migrate    # Create/apply a migration in development
npm run db:push       # Push schema changes directly (avoid data-loss flags)
npm run db:seed       # Run prisma/seed.ts
npm run db:studio     # Open Prisma Studio
```

## Schema change workflow

1. Edit `prisma/schema.prisma`.
2. Create and apply a migration on local Postgres (`npm run db:migrate`).
3. Regenerate the client (`npm run db:generate`).
4. Bump `PRISMA_CLIENT_REV` in `src/lib/db.ts` if `next dev` needs to pick up the new generated client.
5. Never edit files under `src/generated/prisma/` manually.

## Seed behavior

- **Development** (default): creates `admin`, `qa`, `dev`, `pm`, and `mgmt` with password `P@ssw0rd` (override via `SEED_DEV_PASSWORD`), default workspace/project (`ws_default` / `prj_default`), and home store test cases.
- **Production** (`SEED_ENV=production`, `NODE_ENV=production`, or `VERCEL_ENV=production`): creates only the admin account (configured via `SEED_ADMIN_USERNAME`, `SEED_ADMIN_NAME`, `SEED_ADMIN_PASSWORD`, minimum 8 chars), default workspace/project, and home store test cases.

## Safety rules

- Default to local Docker Postgres on `localhost:5433` unless explicitly targeting UAT or production.
- Never run destructive commands (`prisma migrate reset`, `db push --force-reset`, or `--accept-data-loss`) without explicit approval.
- Production deployments apply migrations automatically via `npm run vercel-build` (`prisma migrate deploy`).
