# Source Layout (`src/`)

Relay uses the Next.js App Router with feature modules and a shared service layer.

## Directories

| Path | Responsibility |
| --- | --- |
| `app/` | Route groups, layouts, pages, and API route handlers |
| `app/(app)/` | Authenticated application shell (`tickets`, `backlog`, `sprints`, `board`, `tasks`, `releases`, `requirements`, `test-cases`, `issues`, `projects`, `work-log`, `dashboard`, `report`, `progress`, `settings`, `admin`) |
| `app/login/` | Public credentials login page |
| `app/api/` | REST API handlers and `/api/mcp` MCP server endpoint |
| `app/.well-known/` | OAuth / OpenID discovery routes for MCP clients |
| `components/` | Shared UI primitives (Radix wrappers) and cross-feature components |
| `features/` | Feature-scoped client components and types (`tickets`, `sprints`, `tasks`, `test-cases`, `requirements`, `report`, `work-log`, `settings`, etc.) |
| `i18n/` | Locale provider, sync helpers, notification localization, and `messages/en.ts` + `messages/th.ts` |
| `lib/` | Core utilities, auth/session helpers, RBAC (`permissions.ts`), validators, domain rules, and unit tests (`*.test.ts`) |
| `lib/services/` | Server-side domain services called by API routes, Server Components, and the MCP server |
| `generated/prisma/` | Auto-generated Prisma 7 client — **never edit manually** |
| `middleware.ts` | Auth and admin route gating |

## Conventions

- **Auth & RBAC**: Keep session and role checks intact in `src/lib/permissions.ts`, `src/lib/project-access.ts`, and `src/lib/session.ts`.
- **Services**: Put reusable business logic in `src/lib/services/` so REST routes and `/api/mcp` share the same rules and `ServiceError` handling.
- **Prisma client reload**: After regenerating Prisma during development, bump `PRISMA_CLIENT_REV` in `src/lib/db.ts` if `next dev` needs to reload the cached client.
- **i18n**: Update **both** `src/i18n/messages/en.ts` and `src/i18n/messages/th.ts` for any user-facing text.
- **Tests**: Co-locate unit tests as `src/lib/**/*.test.ts` (Node test runner) and component tests as `*.test.tsx` (Vitest). Run `npm test` before finishing changes.
