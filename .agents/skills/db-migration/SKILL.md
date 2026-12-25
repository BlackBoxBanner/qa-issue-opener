---
name: db-migration
description: >-
  Safely apply a Prisma schema change on the local Docker Postgres database,
  regenerate the Prisma client, and bump PRISMA_CLIENT_REV for next dev.
  Use when modifying prisma/schema.prisma.
---

# Safe Local Prisma Migration

1. **Verify target database is local**:
   Check `DATABASE_URL` in `.env` / `.env.local` (without printing secret values) to confirm it targets `localhost:5433` or `127.0.0.1:5433`. If remote, stop and ask the developer.
2. **Edit schema**:
   Update `prisma/schema.prisma`. Never hand-edit `src/generated/prisma/`.
3. **Create and apply migration**:
   Run `npm run db:migrate` with a descriptive migration name. Never use `migrate reset` or `--force-reset` / `--accept-data-loss` without explicit developer consent.
4. **Regenerate client & reload in `next dev`**:
   Run `npm run db:generate` and bump `PRISMA_CLIENT_REV` in `src/lib/db.ts` if the client must reload in a running `next dev` server.
5. **Verify**:
   Run `npm test` and `npm run typecheck`.
