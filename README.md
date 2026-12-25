# Relay

Internal issue tracker evolved into a **Scrum-shaped project management system (PMS)** with a full ticket-to-release workflow: management intake → acknowledgement & triage → master backlog (`PBI` / `BUG`) → sprint planning → developer pull-to-task → QA → release, with effort tracking at each stage.

Relay also includes legacy QA issue tracking, structured test cases, functional requirements, per-item chat, in-app notifications, work logs, dashboards, English/Thai (`en` / `th`) localization, an admin panel, API keys, and an MCP server endpoint.

## Documentation

| Document | Purpose |
| --- | --- |
| [docs/README.md](docs/README.md) | Index of product and engineering documentation |
| [docs/pms/PRODUCT.md](docs/pms/PRODUCT.md) | Vision, ticket-to-release workflow, roles, scope |
| [docs/pms/REQUIREMENTS.md](docs/pms/REQUIREMENTS.md) | Functional requirements (`PMS-*`) |
| [docs/pms/IMPLEMENTATION_PLAN.md](docs/pms/IMPLEMENTATION_PLAN.md) | Phased build plan |
| [docs/pms/BUILD_LOG.md](docs/pms/BUILD_LOG.md) | Phase completion log |
| [DESIGN.md](DESIGN.md) | UI tokens, layout, and typography conventions |
| [AGENTS.md](AGENTS.md) | Repo rules and developer safety notes |
| [src/README.md](src/README.md) | Application architecture and directory map |
| [prisma/README.md](prisma/README.md) | Database schema, migrations, and seeding |

## Stack

- **Next.js 16** (App Router, React 19, TypeScript 5, Tailwind CSS 4)
- **UI**: Radix primitives + `lucide-react` icons + `sonner` toasts
- **Auth**: Auth.js (`next-auth` v5 beta) credentials auth with roles `MANAGEMENT`, `PM`, `DEVELOPER`, `QA`, `ADMIN`, `MEMBER`
- **Database**: **Prisma 7** + PostgreSQL (`@prisma/adapter-pg`)
- **MCP**: `@modelcontextprotocol/server` + `mcp-handler` at `/api/mcp`
- **Testing**: Node test runner (`src/lib/**/*.test.ts`) + Vitest (`*.test.tsx`)
- **i18n**: Bilingual `en` / `th` message catalogs in `src/i18n/messages/`
- **Deploy target**: Vercel (`vercel.json` runs `npm run vercel-build`)

## Workflow

```text
Ticket (OPEN / NEEDS_INFO / ACKNOWLEDGING / ACKNOWLEDGED / TRIAGED)
  → BacklogItem (PBI for requests, BUG for incidents)
    → Sprint (PLANNED → ACTIVE → CLOSED)
      → Task (TODO → IN_PROGRESS → IN_QA / FAILED_QA → DONE)
        → Release (PLANNED → SHIPPED)
```

## Roles

| Role | Primary capabilities |
| --- | --- |
| `MANAGEMENT` | Open intake tickets, respond to info requests, view delivery status |
| `PM` | Functional requirements, backlog ordering, epics, sprint planning, releases, progress reports |
| `DEVELOPER` | Pull sprint items into tasks, implement, log dev effort, hand off to QA, handle issues |
| `QA` | Test cases, execute QA loops, pass/fail tasks with QA effort, create/track bugs, QA reports |
| `ADMIN` | User management, workspace/app settings, activity log, overrides, full access |
| `MEMBER` | General project member with configurable section visibility |

Per-project access and visible sections are managed via `ProjectMember`.

## Local setup

### 1. Start PostgreSQL

```bash
docker compose up -d
```

Local Postgres runs on **`localhost:5433`** (database `qa_issue_opener`, user/password `qa`/`qa`) to avoid conflicting with a local Postgres on `5432`.

### 2. Configure environment

Copy `.env.example` to `.env` (or set values directly):

```env
DATABASE_URL="postgresql://qa:qa@localhost:5433/qa_issue_opener?schema=public"
AUTH_SECRET="replace-me"
AUTH_URL="http://localhost:3000"
AUTH_TRUST_HOST="true"
```

Generate `AUTH_SECRET` with:

```bash
openssl rand -base64 32
```

### 3. Install, migrate, and seed

```bash
npm install
npx prisma migrate dev
npm run db:seed
```

### 4. Run the dev server

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

### Seeded accounts

In development (`npm run db:seed`), the default password is `P@ssw0rd` (override with `SEED_DEV_PASSWORD`):

| Username | Role |
| --- | --- |
| `admin` | `ADMIN` |
| `qa` | `QA` |
| `dev` | `DEVELOPER` |
| `pm` | `PM` |
| `mgmt` | `MANAGEMENT` |

In production (`SEED_ENV=production`, `NODE_ENV=production`, or `VERCEL_ENV=production`), `prisma/seed.ts` seeds only the admin user (`SEED_ADMIN_USERNAME`, `SEED_ADMIN_NAME`, `SEED_ADMIN_PASSWORD`) plus default workspace/project and home store test cases.

## Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Start Next.js dev server |
| `npm run build` | `prisma generate && next build --webpack` |
| `npm run vercel-build` | `prisma generate && prisma migrate deploy && next build --webpack` |
| `npm run start` | Start production server |
| `npm test` | Run unit tests and component tests |
| `npm run test:unit` | Run `src/lib/**/*.test.ts` with Node test runner + `tsx` |
| `npm run test:components` | Run component tests with Vitest |
| `npm run typecheck` | Run `tsc --noEmit` |
| `npm run lint` | Run ESLint |
| `npm run db:generate` | Regenerate Prisma client into `src/generated/prisma` |
| `npm run db:migrate` | Run `prisma migrate dev` |
| `npm run db:push` | Run `prisma db push` |
| `npm run db:seed` | Run `prisma/seed.ts` |
| `npm run db:studio` | Open Prisma Studio |

## Project structure

```text
prisma/            # Schema, migrations, seed script, seed data
docs/              # Product brief, requirements, build plans & logs
src/
  app/             # Next.js App Router pages and REST/MCP API routes
  components/      # Shared UI primitives and layout components
  features/        # Domain-specific client modules (tickets, backlog, sprints, etc.)
  i18n/            # Locale provider and en/th message catalogs
  lib/             # Business logic, permissions, validators, services, unit tests
  generated/       # Generated Prisma client (do not edit manually)
  middleware.ts    # Auth and route gating
```

## API & MCP overview

All REST endpoints live under `src/app/api/`:

- **Auth**: `/api/auth/[...nextauth]`
- **Tickets**: `/api/tickets`, `/api/tickets/:id`, `/begin-acknowledging`, `/release-acknowledging`, `/request-info`, `/acknowledge`, `/triage`
- **Projects**: `/api/projects`, `/api/projects/:id`, `/members`, `/epics`, `/backlog`, `/functional-requirements`, `/sprints`, `/sprint-cadence`, `/releases`
- **Backlog**: `/api/backlog-items`, `/api/backlog-items/:id`, `/pull`, `/tasks`, `/messages`
- **Sprints**: `/api/sprints/:id`, `/items`, `/start`, `/close`
- **Tasks**: `/api/tasks`, `/api/tasks/:id`, `/claim`, `/status`, `/send-to-qa`, `/qa-handoff`, `/qa-result`, `/resend-to-dev`, `/complete`, `/messages`
- **Releases**: `/api/releases/:id`, `/assign`
- **Legacy Issues**: `/api/issues`, `/api/issues/:id`, `/status`, `/messages`
- **Test Cases**: `/api/test-cases`, `/api/test-cases/:id`, `/code-parts`
- **Requirements / Epics**: `/api/functional-requirements/:id`, `/api/epics/:id`
- **User & Notifications**: `/api/me`, `/api/me/password`, `/api/me/api-keys`, `/api/notifications`, `/api/developers`, `/api/stats`
- **Admin**: `/api/admin/users`, `/api/admin/settings`, `/api/admin/activity`, `/api/admin/wipe`
- **MCP Server**: `/api/mcp` (authenticated via API key token; OAuth discovery metadata under `/.well-known/*`)

## Deployment (Vercel)

1. Provision a PostgreSQL database (Vercel Postgres, Neon, or Prisma Postgres).
2. Connect the repository (`SOPet-Co-Ltd/relay`) to Vercel.
3. Configure environment variables:
   - `DATABASE_URL`
   - `AUTH_SECRET` (`openssl rand -base64 32`)
   - `AUTH_URL` (your production URL)
   - `AUTH_TRUST_HOST=true`
4. Vercel runs `npm run vercel-build` (`prisma generate && prisma migrate deploy && next build --webpack`) from `vercel.json`.
5. Run `npm run db:seed` once with `SEED_ENV=production` if bootstrapping the initial admin account and default workspace/project.

## Notes

- Use **npm** and `package-lock.json` only (do not add Yarn or pnpm lockfiles).
- Media attachments are **URL-only** (no file uploads).
- Notifications are **in-app only** (bell + polling).
- Always update both `src/i18n/messages/en.ts` and `src/i18n/messages/th.ts` when adding or changing user-facing copy.
