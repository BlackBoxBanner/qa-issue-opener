# Implementation plan — QA Issue Opener

## Chosen UI library

**shadcn/ui-style** (Radix + Tailwind + `lucide-react`), as the “Chat CN” option in the brief.

> Placeholder: swap to Base UI / Chassis by replacing `src/components/ui/*` primitives; domain components (`IssueChat`, `NotificationBell`, `AppShell`) stay the same.

## Architecture

```
Browser → Next.js App Router
        → Auth.js (JWT credentials)
        → Route handlers / Server Components
        → Prisma 7 + PostgreSQL
```

## Database (Prisma)

Models: `User`, `Issue`, `IssueStatusHistory`, `Message`, `Notification`, `AppSetting`  
Enums: `Role`, `IssueStatus`, `NotificationType`  
See `prisma/schema.prisma`.

## Auth flow

1. Credentials login (`/login`) → Auth.js JWT session with `id` + `role`
2. Middleware (`auth.config.ts` edge-safe) gates pages; `/admin*` requires `ADMIN`
3. API handlers call `requireSession()` / `requireRole()`

## UI hierarchy

```
RootLayout (Providers)
├─ /login
└─ (app)/AppShell
   ├─ NotificationBell
   ├─ /dashboard          Status tiles + recent issues
   ├─ /issues             Filterable list
   ├─ /issues/new         Create form (QA)
   ├─ /issues/[id]        Detail + workflow + IssueChat
   ├─ /admin              User management
   └─ /admin/settings     Key/value backend settings
```

## Notification bell

- `GET /api/notifications` returns last 50 + unread count
- Client polls every 15s; badge on Lucide `Bell`
- `PATCH /api/notifications` marks read
- Events: create, ack, status change, reopen, assign, chat

## Per-issue chat

- `Message` rows scoped by `issueId`
- `IssueChat` polls every 8s; posts via `POST /api/issues/:id/messages`
- Notifies the other party (creator / assignee)

## QA edit lock

`canEditIssue()` allows QA edits only while status is `OPEN` or `REOPENED`. Acknowledgment sets `acknowledgedAt` and moves status to `ACKNOWLEDGED` / `IN_PROGRESS`.

## Vercel

1. Provision Postgres → set `DATABASE_URL`
2. Set `AUTH_SECRET`, `AUTH_URL`, `AUTH_TRUST_HOST=true`
3. Build: `npm run vercel-build` (`prisma migrate deploy` + `next build`)
4. Seed admin once if needed

## Critical snippets

Auth authorize: `src/auth.ts`  
Issue CRUD: `src/app/api/issues/route.ts`, `[id]/route.ts`  
Status/ack: `src/app/api/issues/[id]/status/route.ts`  
Chat: `src/app/api/issues/[id]/messages/route.ts`  
Notifications: `src/lib/notifications.ts`, `src/components/notification-bell.tsx`

## Further detail placeholders

- [ ] Exact media host allowlist (currently any http/https URL)
- [ ] Real-time transport (SSE/WebSocket) instead of polling
- [ ] Password reset / invite emails (explicitly out of scope today)
- [ ] SSO / OAuth providers alongside credentials
