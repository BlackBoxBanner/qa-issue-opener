# Implementation plan — PMS (Scrum)

Engineering plan to evolve the existing **Next.js 16 + Auth.js + Prisma 7 + PostgreSQL** app from QA Issue Opener into Scrum-shaped PMS. Requirements: [REQUIREMENTS.md](./REQUIREMENTS.md). Product context: [PRODUCT.md](./PRODUCT.md).

**Convention:** Implement tests for pure logic first (`src/lib/**/*.test.ts`), then API/route handlers, then UI (Vitest + Testing Library where valuable). Do not rename the npm package or the Prisma `Issue` model until a dedicated cleanup phase.

---

## Architecture (target)

```mermaid
flowchart TB
  browser[Browser]
  next[Next.js App Router]
  auth[Auth.js JWT]
  api[Route handlers]
  svc[lib/services]
  prisma[Prisma 7]
  pg[(PostgreSQL)]
  browser --> next
  next --> auth
  next --> api
  next --> svc
  api --> svc
  svc --> prisma
  prisma --> pg
```

**Workspace resolution (v1):** `getCurrentWorkspace()` in `src/lib/workspace.ts` (new) returns the single seeded workspace; all project queries include `workspaceId`.

---

## Phase 0 — Documentation and alignment

**Goal:** Locked requirements (this folder).

**Deliverables:** `PRODUCT.md`, `REQUIREMENTS.md`, `IMPLEMENTATION_PLAN.md`, README pointer.

**Exit:** Stakeholder sign-off on `PMS-*` scope for v1.

---

## Phase 1 — Schema and migration

**Requirements:** PMS-WS-\*, PMS-PRJ-005, PMS-WI-001–003

### Prisma changes (`prisma/schema.prisma`)

Add enums:

```prisma
enum WorkItemType {
  STORY
  TASK
  BUG
}

enum ProjectStatus {
  ACTIVE
  ARCHIVED
}

enum EpicStatus {
  OPEN
  IN_PROGRESS
  DONE
}

enum SprintState {
  PLANNED
  ACTIVE
  CLOSED
}
```

Add models:

| Model       | Fields (essential)                                                             |
| ----------- | ------------------------------------------------------------------------------ |
| `Workspace` | `id`, `name`, `createdAt`, `updatedAt`                                         |
| `Project`   | `id`, `workspaceId`, `key`, `name`, `description`, `status`, timestamps        |
| `Epic`      | `id`, `projectId`, `title`, `description`, `status`, timestamps                |
| `Sprint`    | `id`, `projectId`, `name`, `goal`, `startDate`, `endDate`, `state`, timestamps |

Extend `Issue`:

| Field         | Type           | Notes                                   |
| ------------- | -------------- | --------------------------------------- |
| `type`        | `WorkItemType` | Default `BUG` for migration             |
| `projectId`   | `String`       | FK → `Project`, required after backfill |
| `epicId`      | `String?`      | FK → `Epic`                             |
| `sprintId`    | `String?`      | FK → `Sprint`                           |
| `parentId`    | `String?`      | Self-FK; task→story same project        |
| `storyPoints` | `Int?`         | Validate in app layer                   |
| `rank`        | `Float`        | Backlog order per project               |

Indexes: `[projectId, sprintId]`, `[projectId, rank]`, `[projectId, type]`, `[epicId]`, unique `[workspaceId, key]` on `Project` via relation.

### Migration script

1. Create workspace `{ name: from org_name or "Default Workspace" }`.
2. Create project `{ key: "DEF", name: "Default", status: ACTIVE }`.
3. `UPDATE Issue SET type = 'BUG', projectId = <default>, rank = seq` (or ordered `createdAt`).

### Seed (`prisma/seed.ts`)

- Ensure workspace + at least one sample project for dev (optional second project for multi-project UI testing).

### New lib modules

| File                        | Responsibility                                  |
| --------------------------- | ----------------------------------------------- |
| `src/lib/workspace.ts`      | `getCurrentWorkspace()`, cache per request      |
| `src/lib/story-points.ts`   | `STORY_POINT_VALUES`, `isValidStoryPoints()`    |
| `src/lib/sprint-rules.ts`   | one active sprint per project; close validation |
| `src/lib/work-item-type.ts` | type guards; which fields apply per type        |

### Tests (write first)

| File                             | Covers                          |
| -------------------------------- | ------------------------------- |
| `src/lib/story-points.test.ts`   | PMS-WI-003                      |
| `src/lib/sprint-rules.test.ts`   | PMS-SPR-003, PMS-SPR-005        |
| `src/lib/work-item-type.test.ts` | bug vs story field requirements |

### Exit criteria

- `npm run db:migrate` clean on empty and existing DBs.
- All existing issues have `projectId` + `type = BUG`.
- Unit tests green.

---

## Phase 2 — Projects and epics

**Requirements:** PMS-PRJ-_, PMS-EPC-_

### API routes (new)

| Method | Path                       | Roles               |
| ------ | -------------------------- | ------------------- |
| GET    | `/api/projects`            | authenticated       |
| POST   | `/api/projects`            | PM, ADMIN           |
| GET    | `/api/projects/[id]`       | authenticated       |
| PATCH  | `/api/projects/[id]`       | PM, ADMIN (archive) |
| GET    | `/api/projects/[id]/epics` | authenticated       |
| POST   | `/api/projects/[id]/epics` | PM, ADMIN           |
| PATCH  | `/api/epics/[id]`          | PM, ADMIN           |

### Services

- `src/lib/services/projects.ts`
- `src/lib/services/epics.ts`

### UI routes

| Path                   | Component area                                     |
| ---------------------- | -------------------------------------------------- |
| `/projects`            | `src/features/projects/projects-list-client.tsx`   |
| `/projects/[id]`       | Project hub (tabs: overview, epics, links to work) |
| `/projects/[id]/epics` | Epic list                                          |

### Navigation

Update [`src/components/layout/app-shell.tsx`](../../src/components/layout/app-shell.tsx): add **Projects** under Work section (all roles), above Issues.

### Permissions

- `src/lib/permissions.ts`: add `canManageProjects(role)`, `canManageEpics(role)`.

### Tests

- `src/lib/permissions.test.ts` (extend) for project/epic gates.
- Optional API integration via node test hitting validators only.

### Exit criteria

- PM can create project and epic; archived project blocks POST/PATCH on issues (enforced in phase 3).

---

## Phase 3 — Backlog, sprints, story points

**Requirements:** PMS-SPR-\*, PMS-WI-004–007, PMS-BRD-001–002

### API routes

| Method   | Path                                 | Notes                    |
| -------- | ------------------------------------ | ------------------------ |
| GET/POST | `/api/projects/[id]/sprints`         | create PLANNED           |
| PATCH    | `/api/sprints/[id]`                  | start, close, edit dates |
| POST     | `/api/sprints/[id]/items`            | add/remove work item ids |
| PATCH    | `/api/projects/[id]/backlog/reorder` | body: ordered issue ids  |

### Issue API changes

- [`src/app/api/issues/route.ts`](../../src/app/api/issues/route.ts): accept `type`, `projectId`, `storyPoints`, `epicId`; default type `BUG` for QA, `STORY`/`TASK` for PM/DEV/ADMIN per PMS-WI-007.
- [`src/lib/create-issue-validation.ts`](../../src/lib/create-issue-validation.ts): branch on `type` (bug fields required only for BUG).

### UI

| Path                                | Purpose                           |
| ----------------------------------- | --------------------------------- |
| `/projects/[id]/backlog`            | Ranked list, drag reorder         |
| `/projects/[id]/sprints`            | Sprint list + create              |
| `/projects/[id]/sprints/[sprintId]` | Sprint contents, add from backlog |

### Filters

- Extend [`src/lib/issue-list-where.ts`](../../src/lib/issue-list-where.ts) with `projectId`, `sprintId`, `type`, `epicId`.
- Extend [`src/lib/issues-list-href.ts`](../../src/lib/issues-list-href.ts) query params.

### Tests

- `src/lib/issue-list-where.test.ts` — new filters.
- `src/lib/create-issue-validation.test.ts` — type-specific validation.
- `src/lib/sprint-rules.test.ts` — close sprint moves (unit with mocked ids).

### Exit criteria

- PM runs sprint plan: reorder backlog, assign items to sprint, start sprint.
- Closing sprint implements PMS-SPR-007 (modal + API).

---

## Phase 4 — Board view and type-aware workflow

**Requirements:** PMS-BRD-003–005, PMS-WI-010–011, PMS-ADM-005

### Permissions

Extend [`src/lib/permissions.ts`](../../src/lib/permissions.ts):

- `statusOptionsFor(role, current, …, workItemType)` — for `STORY`/`TASK`, merge only `DEV_STATUS_TRANSITIONS`; exclude QA-only statuses.
- Grant `PM` same DEV transition map as `DEVELOPER` for non-bug types (and optionally for bugs if already intended).

Extend [`src/app/api/issues/[id]/status/route.ts`](../../src/app/api/issues/[id]/status/route.ts) to pass `issue.type`.

### UI

- `src/features/issues/issues-board-view.tsx` — columns from visible statuses; cards show code, title, assignee, points.
- Update [`src/features/issues/issues-view-switcher.tsx`](../../src/features/issues/issues-view-switcher.tsx): add `board` to `IssueViewMode` in [`src/lib/issue-timeline.ts`](../../src/lib/issue-timeline.ts).
- Wire in [`src/features/issues/issues-list-client.tsx`](../../src/features/issues/issues-list-client.tsx) (lazy load board).

### Interaction

- Drag card → `POST`/`PATCH` status endpoint; toast on permission failure (Thai message).

### Tests

- `src/lib/permissions.test.ts` — PM/story transitions; QA cannot resolve story.
- Component smoke: board renders columns for filtered statuses.

### Exit criteria

- Board usable for active sprint; illegal drags rejected server-side.

---

## Phase 5 — Hierarchy and project-scoped work surfaces

**Requirements:** PMS-WI-004–005, PMS-BRD-006–007, PMS-EPC-005

### API / validation

- On create/update: validate `parentId` is same project; task parent must be `STORY`.
- Optional: validate epic `projectId` matches issue `projectId`.

### UI

- Issue detail [`src/features/issues/issue-detail-client.tsx`](../../src/features/issues/issue-detail-client.tsx): type badge, project link, epic/sprint/parent selectors (PM/DEV/ADMIN).
- New issue form [`src/features/issues/new-issue-form.tsx`](../../src/features/issues/new-issue-form.tsx): type selector when role allows; project picker.
- Gantt/calendar/people: pass `projectId` from project hub or issues URL.

### Tests

- Parent validation unit tests in `src/lib/create-issue-validation.test.ts`.

### Exit criteria

- Task under story visible on story detail; epic filter works on list.

---

## Phase 6 — Sprint report and burndown

**Requirements:** PMS-RPT-003–004 (PMS-RPT-005 deferred)

### Lib

- `src/lib/sprint-report-stats.ts` — committed/done points, daily remaining series from `IssueStatusHistory` + sprint window.
- Reuse date helpers from [`src/lib/bangkok-calendar.ts`](../../src/lib/bangkok-calendar.ts).

### UI

- `/projects/[id]/sprints/[sprintId]/report` — tiles + simple line chart or table (no new chart library unless already present; prefer table + sparkline CSS).

### Progress page

- Extend [`src/app/(app)/progress/page.tsx`](<../../src/app/(app)/progress/page.tsx>) with optional `projectId` / `sprintId` (keep week view for backward compatibility).

### Tests

- `src/lib/sprint-report-stats.test.ts` with fixture history rows.

### Exit criteria

- PM sees burndown for closed and active sprints.

---

## Phase 7 — Workspace seam and QA module polish

**Requirements:** PMS-WS-003, PMS-QA-003, PMS-ADM-004

### Workspace

- Replace ad-hoc “workspace” naming in stats with `workspaceId` filter:
  - [`src/lib/qa-report-stats.ts`](../../src/lib/qa-report-stats.ts)
  - [`src/lib/dashboard-stats.ts`](../../src/lib/dashboard-stats.ts)

### Test cases

- Filter by project via joined bug in [`src/lib/services/test-cases.ts`](../../src/lib/services/test-cases.ts).

### MCP / API

- Document new query params in README API map.
- Update [`src/app/api/mcp/route.ts`](../../src/app/api/mcp/route.ts) tools to list/create with `projectId` when agents are used for planning.

### Admin settings

- Optional: sync `org_name` to `Workspace.name` on save in [`src/features/admin/settings-client.tsx`](../../src/features/admin/settings-client.tsx).

### Exit criteria

- No unscoped project queries in services (lint or grep checklist in PR).

---

## Phase 8 — Hardening and rename (optional, post-v1)

- Product rename in UI copy and `org_name` default.
- Project-prefixed issue codes (`HS-42`) using per-project counters.
- Velocity report (PMS-RPT-005).
- `Issue` → `WorkItem` rename (large refactor; only if worth the churn).

---

## File touch map (by layer)

| Layer    | Existing                               | New / extended                                      |
| -------- | -------------------------------------- | --------------------------------------------------- |
| Schema   | `Issue`, `TestCase`, `User`            | `Workspace`, `Project`, `Epic`, `Sprint`, issue FKs |
| Services | `issues.ts`, `test-cases.ts`           | `projects.ts`, `epics.ts`, `sprints.ts`             |
| API      | `issues/*`, `test-cases/*`             | `projects/*`, `epics/*`, `sprints/*`                |
| Features | `issues/*`, `report/*`, `test-cases/*` | `projects/*`, board view                            |
| i18n     | `en.ts`, `th.ts`, `labels.ts`          | projects, sprints, epics, board, types              |
| Nav      | `app-shell.tsx`                        | Projects link                                       |

---

## Testing matrix

| Phase | Unit                                                    | Component                | Manual                   |
| ----- | ------------------------------------------------------- | ------------------------ | ------------------------ |
| 1     | story-points, sprint-rules, work-item-type              | —                        | migrate staging DB       |
| 2     | permissions                                             | project list empty state | create project           |
| 3     | issue-list-where, create-issue-validation, sprint-rules | —                        | sprint close flows       |
| 4     | permissions                                             | board smoke              | drag status              |
| 5     | parent validation                                       | —                        | task under story         |
| 6     | sprint-report-stats                                     | —                        | burndown shape           |
| 7     | —                                                       | —                        | test case project filter |

Run before each PR merge: `npm test`, `npm run lint`. After schema changes: `npm run db:migrate` locally.

---

## Deployment

Unchanged from [README.md](../../README.md):

- Build: `npm run vercel-build` (`prisma migrate deploy` + `next build`).
- Run migration before traffic; verify backfill on production snapshot in staging first.

---

## Risk register

| Risk                                   | Mitigation                                                                                                             |
| -------------------------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| Status enum overload (bugs vs stories) | Type-aware `statusOptionsFor`; UI labels per type                                                                      |
| Rank collisions                        | Use fractional rank or reorder API that rewrites contiguous ranks                                                      |
| Large issue list perf                  | Keep existing indexes; add project scope early                                                                         |
| MCP clients break                      | Keep POST `/api/issues` defaults for bugs without `projectId` only during deprecation window; then require `projectId` |

---

## Traceability

| Phase | Primary requirement IDs                      |
| ----- | -------------------------------------------- |
| 1     | PMS-WS, PMS-PRJ-005, PMS-WI-001–003          |
| 2     | PMS-PRJ, PMS-EPC                             |
| 3     | PMS-SPR, PMS-BRD-001–002, PMS-WI             |
| 4     | PMS-BRD-003–005, PMS-WI-010–011, PMS-ADM-005 |
| 5     | PMS-WI-004–005, PMS-BRD-006                  |
| 6     | PMS-RPT-003–004                              |
| 7     | PMS-WS-003, PMS-QA-003, PMS-ADM-004          |
