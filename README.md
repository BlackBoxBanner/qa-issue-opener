# QA Issue Opener

Production-ready issue tracking for QA testers and developers: create issues with media URLs, role-based workflows, per-issue chat, in-app notification bells, status dashboards, and an admin user-management panel.

The product is evolving into **full project management software** centered on a **ticket-to-release** workflow (management intake → acknowledgement & triage → master backlog PBI/BUG → sprint planning → developer pull-to-task → QA → release), including **effort tracking** at each stage, while keeping test cases and existing delivery views. Product definition and engineering phases live under **[`docs/pms/`](docs/pms/)**:

| Document                                                                 | Purpose                                                        |
| ------------------------------------------------------------------------ | -------------------------------------------------------------- |
| [docs/pms/PRODUCT.md](docs/pms/PRODUCT.md)                               | Vision, ticket workflow, roles (incl. `MANAGEMENT`), scope     |
| [docs/pms/REQUIREMENTS.md](docs/pms/REQUIREMENTS.md)                     | Functional requirements (`PMS-TKT`, `PMS-BL`, `PMS-TSK`, etc.) |
| [docs/pms/IMPLEMENTATION_PLAN.md](docs/pms/IMPLEMENTATION_PLAN.md)       | Nine-phase build plan (schema → tickets → sprint/tasks → QA)   |
| [docs/pms/MULTITASK_BUILD_PROMPT.md](docs/pms/MULTITASK_BUILD_PROMPT.md) | Copy-paste Multitask orchestration prompt (strict phases)      |
| [docs/pms/BUILD_LOG.md](docs/pms/BUILD_LOG.md)                           | Append-only log per completed phase (agents update)            |

The original QA-focused implementation notes remain in [docs/IMPLEMENTATION_PLAN.md](docs/IMPLEMENTATION_PLAN.md).

## Stack

- **Next.js 16** (App Router) + TypeScript + Tailwind CSS 4
- **shadcn-style UI** (Radix primitives + `lucide-react` icons)
- **Auth.js (NextAuth v5)** credentials auth with roles: `QA`, `DEVELOPER`, `PM`, `ADMIN`
- **Prisma 7** + PostgreSQL (`@prisma/adapter-pg`)
- Deploy target: **Vercel**

## Features

| Role      | Capabilities                                                                                                       |
| --------- | ------------------------------------------------------------------------------------------------------------------ |
| QA        | Create issues, view own + full list, edit until ack, reopen resolved/closed, chat, notifications, status dashboard |
| Developer | Accept/assign, update status, chat, notifications, status dashboard                                                |
| Admin     | All of the above + add/remove QA & developers + backend settings                                                   |

- Media is **URL-only** (no file uploads)
- Notifications are **in-app only** (bell + polling)
- QA **cannot edit** an issue after developer acknowledgment

## Local setup

### 1. Database

```bash
docker compose up -d
```

Postgres listens on **localhost:5433** (avoids conflict with other local Postgres on 5432).

### 2. Env

Copy `.env.example` → `.env` (already wired for local Docker):

```env
DATABASE_URL="postgresql://qa:qa@localhost:5433/qa_issue_opener?schema=public"
AUTH_SECRET="replace-me"
AUTH_URL="http://localhost:3000"
```

### 3. Migrate + seed

```bash
npm install
npx prisma migrate dev --name init
npm run db:seed
```

### 4. Run

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

### Demo accounts

| Username | Password   | Role      |
| -------- | ---------- | --------- |
| `qa`     | `P@ssw0rd` | QA        |
| `dev`    | `P@ssw0rd` | Developer |
| `admin`  | `P@ssw0rd` | Admin     |

Production seed creates only `admin` with password `P@ssw0rd` (override via `SEED_ADMIN_PASSWORD`).

## Project structure

```
src/
  app/
    (app)/            # authenticated shell
      dashboard/      # status report
      issues/         # list, create, detail + chat
      admin/          # users + settings
    api/              # REST handlers
    login/
  components/         # UI + notification bell + chat
  lib/                # prisma, permissions, validators
  auth.ts             # Auth.js config
  middleware.ts       # auth + admin gate
prisma/
  schema.prisma
  seed.ts
```

## Vercel deployment

1. Create a Postgres database (Vercel Postgres, Neon, or Prisma Postgres).
2. Import the GitHub repo into Vercel.
3. Set environment variables:
   - `DATABASE_URL`
   - `AUTH_SECRET` (`openssl rand -base64 32`)
   - `AUTH_URL` (your production URL)
   - `AUTH_TRUST_HOST=true`
4. Build command: `prisma generate && prisma migrate deploy && next build` (or use `vercel.json` + a migrate step in CI).
5. Run seed once against production if you need demo/admin bootstrap users.

Recommended production build script override in Vercel:

```bash
prisma generate && prisma migrate deploy && next build
```

## API map (critical)

- `POST /api/issues` — create (QA/Admin)
- `PATCH /api/issues/:id` — edit (locked after ack)
- `POST /api/issues/:id/status` — accept / status / reopen
- `GET|POST /api/issues/:id/messages` — per-issue chat
- `GET|PATCH /api/notifications` — bell feed + mark read
- `GET|POST /api/admin/users` — user management
- `PUT /api/admin/settings` — backend settings

## Notes

- Accessibility extras and email notifications are intentionally out of scope per product requirements.
- Notification bell polls every 15s; chat polls every 8s (swap for SSE/WebSockets later if needed).
