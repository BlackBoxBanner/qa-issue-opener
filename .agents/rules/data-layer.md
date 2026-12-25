---
description: Prisma 7, lib services, permissions, and API route conventions
---

# Data Layer & API

- Follow `database-safety` for migrations, seeding, and local-only `DATABASE_URL` defaults.
- Import Prisma types/client from `@/generated/prisma/client` (or `@/generated/prisma/enums` for enums).
- Use the shared `prisma` proxy from `src/lib/db.ts` in app code — never ad-hoc `new PrismaClient()`.
- Enforce roles and state transitions in `src/lib/permissions.ts` and existing validators/services; API routes must preserve `requireSession()` / `requireRole()` checks.
- No string-concatenated SQL; use Prisma APIs or parameterized raw queries.
