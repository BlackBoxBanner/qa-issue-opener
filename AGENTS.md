# QA Issue Opener

Internal issue tracker evolving into Scrum-shaped PMS (Next.js 16, Auth.js, Prisma 7, PostgreSQL).

## Repo conventions

- Package: `qa-issue-opener`. Use **npm** and `package-lock.json`. Do not add Yarn or pnpm lockfiles.
- Product direction: [`docs/pms/`](docs/pms/). UI tokens: [`DESIGN.md`](DESIGN.md).
- Do not edit `src/generated/prisma`. Change `prisma/schema.prisma`, run `npm run db:generate`, and bump `PRISMA_CLIENT_REV` in `src/lib/db.ts` when the client must reload in `next dev`.
- User-facing UI strings: update both `src/i18n/messages/en.ts` and `src/i18n/messages/th.ts`. Communicate with the developer in English.
- Tests before finishing: `npm test` (Node test runner for `src/lib/**/*.test.ts`, Vitest for components). Run `npm run lint` when touching many files.

## Solo developer safety

Cursor rules in `.cursor/rules/` (especially `developer-safe`, `database-safety`, `git-solo`):

- **Local DB default** — Prisma/seed only against Docker Postgres on `localhost:5433` unless you explicitly say production or UAT.
- **No git writes** — no commit, push, or force operations unless you ask.
- **No destructive Prisma** — no `migrate reset` or `db push` data-loss flags without your explicit message.
- **No auth bypass** — keep `src/lib/permissions.ts` and session/role checks intact.
- **Verify behavior changes** — run `npm test` before calling work done; mention what ran.

<!-- BEGIN:nextjs-agent-rules -->

# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
